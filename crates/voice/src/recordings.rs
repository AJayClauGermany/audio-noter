//! Recordings on disk.

use std::{
    fs::{self, File},
    io::{self, BufWriter, Seek as _, Write as _},
    path::PathBuf,
    str::FromStr,
};

use app_core::audio;
use serde::{Deserialize, Serialize};

/// Samples in each step of a waveform, before it is made to fit.
const WAVEFORM_STEP: usize = 480;

/// Identifies a recording: letters, digits and hyphens, so that it is safe as the name of a file.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, specta::Type)]
#[serde(try_from = "String")]
#[specta(type = String)]
pub struct RecordingId(String);

/// It has other characters, or not between 1 and 64 of them.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[error("a recording is identified by 1 to 64 letters, digits and hyphens")]
pub struct InvalidId;

impl FromStr for RecordingId {
    type Err = InvalidId;

    fn from_str(id: &str) -> Result<Self, Self::Err> {
        let is_valid = (1..=64).contains(&id.len())
            && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-');
        is_valid.then(|| Self(id.to_owned())).ok_or(InvalidId)
    }
}

impl TryFrom<String> for RecordingId {
    type Error = InvalidId;

    fn try_from(id: String) -> Result<Self, Self::Error> {
        id.parse()
    }
}

/// What to show of a recording.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Recording {
    /// How long it is.
    pub duration_ms: u32,
    /// How loud each part is, from 0 to 100.
    pub waveform: Vec<u8>,
}

/// Why a recording could not be used.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub enum RecordingError {
    /// It does not exist.
    #[error("the recording does not exist")]
    RecordingMissing,
    /// The file could not be read or written.
    #[error("the recording could not be read or written: {message}")]
    RecordingUnusable {
        /// What the system said.
        message: String,
    },
}

impl From<io::Error> for RecordingError {
    fn from(error: io::Error) -> Self {
        if error.kind() == io::ErrorKind::NotFound {
            Self::RecordingMissing
        } else {
            Self::RecordingUnusable {
                message: error.to_string(),
            }
        }
    }
}

/// The folder with all recordings.
#[derive(Debug)]
pub(crate) struct Recordings {
    directory: PathBuf,
}

impl Recordings {
    pub(crate) const fn new(directory: PathBuf) -> Self {
        Self { directory }
    }

    pub(crate) fn path(&self, id: &RecordingId) -> PathBuf {
        self.directory.join(&id.0).with_extension("wav")
    }

    /// Starts a new file.
    pub(crate) fn create(&self, id: &RecordingId) -> Result<OpenRecording, RecordingError> {
        fs::create_dir_all(&self.directory)?;
        let mut file = BufWriter::new(File::create(self.path(id))?);
        // Says that it is empty until the end is known.
        file.write_all(&audio::wav_header(0))?;
        Ok(OpenRecording {
            file,
            samples: 0,
            levels: Vec::new(),
        })
    }

    pub(crate) fn save(
        &self,
        id: &RecordingId,
        samples: &[f32],
    ) -> Result<Recording, RecordingError> {
        let mut file = self.create(id)?;
        for step in samples.chunks(WAVEFORM_STEP) {
            file.write(step)?;
        }
        Ok(file.close()?)
    }

    pub(crate) fn load(&self, id: &RecordingId) -> Result<Vec<u8>, RecordingError> {
        Ok(fs::read(self.path(id))?)
    }

    pub(crate) fn samples(&self, id: &RecordingId) -> Result<Vec<f32>, RecordingError> {
        audio::decode_wav(&self.load(id)?).map_err(|error| RecordingError::RecordingUnusable {
            message: error.to_string(),
        })
    }

    pub(crate) fn remove(&self, id: &RecordingId) -> Result<(), RecordingError> {
        match fs::remove_file(self.path(id)) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error.into()),
            Ok(()) | Err(_) => Ok(()),
        }
    }
}

/// A recording that is still being written. Goes to the disk as it grows, to need little memory.
#[derive(Debug)]
pub(crate) struct OpenRecording {
    file: BufWriter<File>,
    samples: usize,
    levels: Vec<u8>,
}

impl OpenRecording {
    /// Adds samples, and returns how loud they are.
    pub(crate) fn write(&mut self, samples: &[f32]) -> io::Result<u8> {
        self.file.write_all(&audio::encode_pcm(samples))?;
        self.samples = self.samples.saturating_add(samples.len());
        let level = audio::loudness(samples);
        self.levels.push(level);
        Ok(level)
    }

    /// Completes the file.
    pub(crate) fn close(mut self) -> io::Result<Recording> {
        let samples = u32::try_from(self.samples).map_err(io::Error::other)?;
        self.file.rewind()?;
        self.file.write_all(&audio::wav_header(samples))?;
        self.file.into_inner()?.sync_all()?;
        Ok(Recording {
            duration_ms: audio::duration_ms(self.samples),
            waveform: audio::waveform(&self.levels),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_id_cannot_leave_the_folder() {
        for id in ["", "../storage", "a/b", "a.wav", "ä", &"a".repeat(65)] {
            assert_eq!(id.parse::<RecordingId>(), Err(InvalidId), "{id:?}");
        }
        assert!("0b7e-A1".parse::<RecordingId>().is_ok());
    }

    #[test]
    fn keeps_a_recording_until_it_is_removed() {
        let directory = tempfile::tempdir().unwrap();
        let recordings = Recordings::new(directory.path().join("nested"));
        let id: RecordingId = "a".parse().unwrap();
        assert_eq!(recordings.load(&id), Err(RecordingError::RecordingMissing));

        let mut samples = vec![0.0; 16_000];
        samples.resize(24_000, 1.0);
        let recording = recordings.save(&id, &samples).unwrap();
        assert_eq!(recording.duration_ms, 1_500);
        assert_eq!(recording.waveform.first(), Some(&0));
        assert_eq!(recording.waveform.last(), Some(&100));
        assert_eq!(recordings.samples(&id), Ok(samples));

        recordings.remove(&id).unwrap();
        recordings.remove(&id).unwrap();
        assert_eq!(recordings.load(&id), Err(RecordingError::RecordingMissing));
    }
}
