//! Recordings on disk.

use std::{
    fs::{self, File, OpenOptions},
    io::{self, BufWriter, Seek as _, Write as _},
    path::PathBuf,
    str::FromStr,
};

use app_core::{
    Tape,
    audio::{self, SAMPLE_RATE, WAV_HEADER_LENGTH},
};
use serde::{Deserialize, Serialize};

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
        let tape = new_tape()?;
        // Says that it is empty until the end is known.
        file.write_all(&tape.header())?;
        Ok(OpenRecording { file, tape })
    }

    pub(crate) fn save(
        &self,
        id: &RecordingId,
        samples: &[f32],
    ) -> Result<Recording, RecordingError> {
        let mut file = self.create(id)?;
        file.write(samples)?;
        Ok(file.close()?)
    }

    pub(crate) fn load(&self, id: &RecordingId) -> Result<Vec<u8>, RecordingError> {
        Ok(fs::read(self.path(id))?)
    }

    pub(crate) fn recover(&self, id: &RecordingId) -> Result<Recording, RecordingError> {
        let length = usize::try_from(WAV_HEADER_LENGTH).map_err(io::Error::other)?;
        let file = self.load(id)?;
        let mut tape = new_tape()?;
        let same = tape.push(&audio::decode_pcm(file.get(length..).unwrap_or_default()));
        // Only the header was wrong. Writing nothing else cannot lose anything.
        let mut file = OpenOptions::new().write(true).open(self.path(id))?;
        file.write_all(&tape.header())?;
        let end = length.saturating_add(same.len());
        file.set_len(u64::try_from(end).map_err(io::Error::other)?)?;
        file.sync_all()?;
        Ok(describe(&tape))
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

/// For samples as the speech models want them.
fn new_tape() -> io::Result<Tape> {
    Tape::new(SAMPLE_RATE).map_err(io::Error::other)
}

fn describe(tape: &Tape) -> Recording {
    Recording {
        duration_ms: tape.duration_ms(),
        waveform: tape.waveform(),
    }
}

/// A recording that is still being written. Goes to the disk as it grows, to need little memory.
#[derive(Debug)]
pub(crate) struct OpenRecording {
    file: BufWriter<File>,
    tape: Tape,
}

impl OpenRecording {
    /// Adds samples, and returns how loud they are.
    pub(crate) fn write(&mut self, samples: &[f32]) -> io::Result<u8> {
        self.file.write_all(&self.tape.push(samples))?;
        Ok(self.tape.level())
    }

    /// Completes the file.
    pub(crate) fn close(mut self) -> io::Result<Recording> {
        self.file.rewind()?;
        self.file.write_all(&self.tape.header())?;
        self.file.into_inner()?.sync_all()?;
        Ok(describe(&self.tape))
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

    #[test]
    fn a_recording_that_broke_off_can_be_completed() {
        let directory = tempfile::tempdir().unwrap();
        let recordings = Recordings::new(directory.path().to_owned());
        let id: RecordingId = "a".parse().unwrap();
        let mut open = recordings.create(&id).unwrap();
        open.write(&vec![0.5; 16_000]).unwrap();
        // Like a power cut: what was written is there, and nobody completes it.
        drop(open);
        OpenOptions::new()
            .append(true)
            .open(recordings.path(&id))
            .unwrap()
            .write_all(&[1])
            .unwrap();
        assert!(recordings.samples(&id).is_err());

        let recovered = recordings.recover(&id).unwrap();
        assert_eq!(recovered.duration_ms, 1_000);
        assert_eq!(recordings.samples(&id).unwrap().len(), 16_000);
        assert_eq!(recordings.recover(&id), Ok(recovered));
        let missing = "b".parse().unwrap();
        assert_eq!(
            recordings.recover(&missing),
            Err(RecordingError::RecordingMissing)
        );
    }
}
