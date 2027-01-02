//! Turning sound into text with [transcribe.cpp](https://github.com/handy-computer/transcribe.cpp).

use std::{
    collections::HashMap,
    num::NonZero,
    path::Path,
    sync::{
        Arc, Mutex, PoisonError,
        atomic::{AtomicBool, Ordering},
        mpsc::Receiver,
    },
    thread,
};

use app_core::{Transcript, Word};
use serde::Serialize;
use transcribe_cpp::{RunOptions, SessionOptions, StreamOptions};

use crate::{Model, Purpose, RecordingError};

/// If this many samples are still waiting when a recording ends, its live transcript is given up
/// instead of letting someone wait for it. The other model transcribes the recording anyway.
const MOST_SAMPLES_LEFT: usize = 160_000;

/// Leaves a processor to the rest of the app. The threads wait for each other, so that one that has
/// to share its processor slows down all of them: by a third, when tried on four. Four keep up with
/// speech, and more would only take from other apps.
fn live_threads() -> i32 {
    let available = thread::available_parallelism().map_or(1, NonZero::get);
    i32::try_from(available.saturating_sub(1).clamp(1, 4)).unwrap_or(1)
}

/// Why a recording could not be transcribed.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub enum TranscribeError {
    /// The model has to be downloaded first.
    #[error("the model is not on this computer")]
    ModelMissing,
    /// The recording does not exist.
    #[error("the recording does not exist")]
    RecordingMissing,
    /// The recording could not be read.
    #[error("the recording could not be read or written: {message}")]
    RecordingUnusable {
        /// What the system said.
        message: String,
    },
    /// The model could not be used.
    #[error("the model failed: {message}")]
    ModelFailed {
        /// What it said.
        message: String,
    },
}

impl From<RecordingError> for TranscribeError {
    fn from(error: RecordingError) -> Self {
        match error {
            RecordingError::RecordingMissing => Self::RecordingMissing,
            RecordingError::RecordingUnusable { message } => Self::RecordingUnusable { message },
        }
    }
}

impl From<transcribe_cpp::Error> for TranscribeError {
    fn from(error: transcribe_cpp::Error) -> Self {
        Self::ModelFailed {
            message: error.to_string(),
        }
    }
}

/// The text so far. `committed` only grows, and `tentative` may still change.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct LiveText {
    pub(crate) committed: String,
    pub(crate) tentative: String,
}

/// Keeps models loaded, because that takes a moment. Clones share them.
///
/// A model that is used for both purposes is loaded for each, because one that follows speech
/// refuses to transcribe a recording at the same time.
#[derive(Debug, Clone, Default)]
pub(crate) struct Engine {
    loaded: Arc<Mutex<HashMap<(Model, Purpose), LoadedModel>>>,
}

impl Engine {
    /// Loads the model in this file, unless that has happened already.
    pub(crate) fn load(
        &self,
        model: Model,
        purpose: Purpose,
        path: &Path,
    ) -> Result<LoadedModel, TranscribeError> {
        // Held while loading, so that nothing is loaded twice.
        let mut loaded = self.loaded.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some(model) = loaded.get(&(model, purpose)) {
            return Ok(model.clone());
        }
        let new = LoadedModel(transcribe_cpp::Model::load(path)?);
        loaded.insert((model, purpose), new.clone());
        drop(loaded);
        Ok(new)
    }

    pub(crate) fn unload(&self, model: Model) {
        self.loaded
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .retain(|(loaded, _), _| *loaded != model);
    }
}

/// A model that is ready to be used.
#[derive(Debug, Clone)]
pub(crate) struct LoadedModel(transcribe_cpp::Model);

impl LoadedModel {
    /// Transcribes everything at once.
    #[tracing::instrument(skip_all)]
    pub(crate) fn transcribe(&self, samples: &[f32]) -> Result<Transcript, TranscribeError> {
        let result = self.0.session()?.run(samples, &RunOptions::default())?;
        Ok(read(&result))
    }

    /// Transcribes sound while it arrives, until the sender is gone.
    ///
    /// Returns nothing if `is_ending` while too much is left.
    #[tracing::instrument(skip_all)]
    pub(crate) fn follow(
        &self,
        sound: &Receiver<Vec<f32>>,
        is_ending: &AtomicBool,
        on_text: impl Fn(LiveText),
    ) -> Result<Option<Transcript>, TranscribeError> {
        let mut session = self.0.session_with(&SessionOptions {
            n_threads: live_threads(),
            ..SessionOptions::default()
        })?;
        let mut stream = session.stream(&RunOptions::default(), &StreamOptions::default())?;
        while let Ok(mut samples) = sound.recv() {
            samples.extend(sound.try_iter().flatten());
            if is_ending.load(Ordering::Acquire) && samples.len() > MOST_SAMPLES_LEFT {
                return Ok(None);
            }
            let update = stream.feed(&samples)?;
            if update.committed_changed || update.tentative_changed {
                let text = stream.text();
                on_text(LiveText {
                    committed: text.committed,
                    tentative: text.tentative,
                });
            }
        }
        stream.finalize()?;
        Ok(Some(read(&stream.snapshot())))
    }
}

fn read(result: &transcribe_cpp::Transcript) -> Transcript {
    let time = |ms: i64| u32::try_from(ms.max(0)).unwrap_or(u32::MAX);
    let words: Vec<_> = result
        .words
        .iter()
        .map(|word| Word {
            text: word.text.trim().to_owned(),
            start_ms: time(word.t0_ms),
            end_ms: time(word.t1_ms),
        })
        .filter(|word| !word.text.is_empty())
        .collect();
    if !words.is_empty() {
        return Transcript { words };
    }
    // Parakeet only gives times for parts of words while it streams.
    let transcript = Transcript::from_parts(result.tokens.iter().map(|token| Word {
        text: token.text.clone(),
        start_ms: time(token.t0_ms),
        end_ms: time(token.t1_ms),
    }));
    if transcript.words.is_empty() {
        return Transcript::untimed(&result.text);
    }
    transcript
}
