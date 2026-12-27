//! Recording from the microphone, with live text.

use std::{
    io,
    sync::{
        Arc, Mutex, PoisonError,
        atomic::{AtomicBool, Ordering},
        mpsc::{Sender, channel},
    },
    thread::{self, JoinHandle},
};

use app_core::Transcript;
use handy_recorder::{AudioChunk, ErrorKind, Recorder, RecorderConfig, Sink};
use serde::Serialize;

use crate::{
    Recording, RecordingError, TranscribeError,
    recordings::OpenRecording,
    speech::{LiveText, LoadedModel},
};

/// Something that happened while recording.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub enum Heard {
    /// How loud it is now, from 0 to 100.
    Level {
        /// The loudness.
        level: u8,
    },
    /// The text so far.
    Text {
        /// What will not change any more.
        committed: String,
        /// What follows, and still may.
        tentative: String,
    },
    /// There will be no live text. The recording continues.
    TextFailed {
        /// What went wrong.
        message: String,
    },
    /// The microphone is gone. What was recorded until then is kept, once the recording is stopped.
    Interrupted {
        /// What went wrong.
        message: String,
    },
}

/// Why something could not be recorded.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub enum MicrophoneError {
    /// There is none, or it does not work.
    #[error("the microphone cannot be used: {message}")]
    MicrophoneUnavailable {
        /// What the system said.
        message: String,
    },
    /// The system does not let this app use it.
    #[error("this app may not use the microphone")]
    MicrophoneBlocked,
    /// The recording could not be written.
    #[error("the recording could not be saved: {message}")]
    RecordingNotSaved {
        /// What the system said.
        message: String,
    },
    /// Recording has already started.
    #[error("this app is already recording")]
    AlreadyRecording,
    /// Recording has not started.
    #[error("this app is not recording")]
    NotRecording,
}

impl From<handy_recorder::Error> for MicrophoneError {
    fn from(error: handy_recorder::Error) -> Self {
        if error.kind() == ErrorKind::PermissionDenied {
            Self::MicrophoneBlocked
        } else {
            Self::MicrophoneUnavailable {
                message: error.to_string(),
            }
        }
    }
}

impl From<io::Error> for MicrophoneError {
    fn from(error: io::Error) -> Self {
        Self::RecordingNotSaved {
            message: error.to_string(),
        }
    }
}

impl From<RecordingError> for MicrophoneError {
    fn from(error: RecordingError) -> Self {
        Self::RecordingNotSaved {
            message: error.to_string(),
        }
    }
}

/// A recording that has ended.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
pub struct Finished {
    /// The recording.
    pub recording: Recording,
    /// What the live model heard, if there was one and it kept up.
    pub draft: Option<Transcript>,
}

/// The default microphone of this computer.
#[derive(Debug, Default)]
pub(crate) struct Microphone {
    active: Mutex<Option<Active>>,
}

/// A recording in progress.
struct Active {
    recorder: Recorder<Tape>,
    live: Option<Live>,
}

impl std::fmt::Debug for Active {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.debug_struct("Active").finish_non_exhaustive()
    }
}

/// The thread that transcribes.
struct Live {
    thread: JoinHandle<Option<Transcript>>,
    is_ending: Arc<AtomicBool>,
}

impl Microphone {
    /// Loading the model happens in the background, so that not a word is missed.
    pub(crate) fn start(
        &self,
        file: OpenRecording,
        load: Option<impl FnOnce() -> Result<LoadedModel, TranscribeError> + Send + 'static>,
        on_heard: impl Fn(Heard) + Clone + Send + 'static,
    ) -> Result<(), MicrophoneError> {
        let mut active = self.active.lock().unwrap_or_else(PoisonError::into_inner);
        if active.is_some() {
            return Err(MicrophoneError::AlreadyRecording);
        }

        let on_failure = on_heard.clone();
        let recorder =
            Recorder::open_with_failure_handler(RecorderConfig::speech(), move |error| {
                on_failure(Heard::Interrupted {
                    message: error.to_string(),
                });
            })?;
        let (live, sound) = load
            .map(|load| Live::start(load, on_heard.clone()))
            .transpose()?
            .unzip();
        recorder
            .start(Tape {
                file,
                failure: None,
                sound,
                on_heard: Box::new(on_heard),
            })
            .map_err(handy_recorder::Error::from)?;
        *active = Some(Active { recorder, live });
        drop(active);
        Ok(())
    }

    pub(crate) fn stop(&self) -> Result<Finished, MicrophoneError> {
        let active = self
            .active
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .take();
        let Active { recorder, live } = active.ok_or(MicrophoneError::NotRecording)?;

        if let Some(live) = &live {
            live.is_ending.store(true, Ordering::Release);
        }
        let Tape {
            file,
            failure,
            sound,
            ..
        } = recorder.stop()?.sink;
        // Tells the other thread that nothing follows.
        drop(sound);
        let recording = file.close()?;
        if let Some(error) = failure {
            return Err(error.into());
        }
        Ok(Finished {
            recording,
            draft: live.and_then(|live| live.thread.join().ok().flatten()),
        })
    }
}

impl Live {
    fn start(
        load: impl FnOnce() -> Result<LoadedModel, TranscribeError> + Send + 'static,
        on_heard: impl Fn(Heard) + Send + 'static,
    ) -> io::Result<(Self, Sender<Vec<f32>>)> {
        let (sender, receiver) = channel();
        let is_ending = Arc::new(AtomicBool::new(false));
        let is_ending_here = Arc::clone(&is_ending);
        let thread = thread::Builder::new()
            .name("live transcript".to_owned())
            .spawn(move || {
                let transcript = load().and_then(|model| {
                    model.follow(&receiver, &is_ending_here, |text| {
                        let LiveText {
                            committed,
                            tentative,
                        } = text;
                        on_heard(Heard::Text {
                            committed,
                            tentative,
                        });
                    })
                });
                transcript.unwrap_or_else(|error| {
                    tracing::warn!(%error, "no live transcript");
                    on_heard(Heard::TextFailed {
                        message: error.to_string(),
                    });
                    None
                })
            })?;
        Ok((Self { thread, is_ending }, sender))
    }
}

/// Receives the sound, on a thread of the recorder.
struct Tape {
    file: OpenRecording,
    /// Why nothing more is written.
    failure: Option<io::Error>,
    sound: Option<Sender<Vec<f32>>>,
    on_heard: Box<dyn Fn(Heard) + Send>,
}

impl Sink for Tape {
    fn process_chunk(&mut self, chunk: AudioChunk<'_>) {
        // The last chunk is filled up with silence. There is one channel, so a frame is a sample.
        let samples = chunk
            .samples
            .get(..chunk.valid_frames)
            .unwrap_or(chunk.samples);
        if self.failure.is_none() {
            match self.file.write(samples) {
                Ok(level) => (self.on_heard)(Heard::Level { level }),
                Err(error) => {
                    (self.on_heard)(Heard::Interrupted {
                        message: error.to_string(),
                    });
                    self.failure = Some(error);
                }
            }
        }
        if let Some(sound) = &self.sound {
            // Fails once the model has. That was reported already, and the recording goes on.
            drop(sound.send(samples.to_vec()));
        }
    }
}
