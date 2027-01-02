//! Microphone, recordings and speech models, for the desktop app.
//!
//! [`Voice`] is everything together. What needs no computer to try it, such as comparing
//! transcripts, is in `app-core`.

mod export;
mod microphone;
mod models;
mod recordings;
mod speech;

use std::path::{Path, PathBuf};

use app_core::{Document, Transcript};

pub use export::ExportError;
pub use microphone::{Finished, Heard, MicrophoneError};
pub use models::{DownloadError, Family, Model, ModelInfo, Purpose};
pub use recordings::{Recording, RecordingError, RecordingId};
pub use speech::TranscribeError;

use crate::{microphone::Microphone, models::Shelf, recordings::Recordings, speech::Engine};

/// Records, keeps recordings, and turns them into text.
#[derive(Debug)]
pub struct Voice {
    microphone: Microphone,
    recordings: Recordings,
    models: Shelf,
    engine: Engine,
}

impl Voice {
    /// Keeps recordings and models in this folder. It is created once there is something to keep.
    #[must_use]
    pub fn new(directory: &Path) -> Self {
        Self {
            microphone: Microphone::default(),
            recordings: Recordings::new(Self::recordings_in(directory)),
            models: Shelf::new(Self::models_in(directory)),
            engine: Engine::default(),
        }
    }

    /// Where recordings are, if this folder was given to [`Voice::new`].
    #[must_use]
    pub fn recordings_in(directory: &Path) -> PathBuf {
        directory.join("recordings")
    }

    /// Where models are, if this folder was given to [`Voice::new`].
    #[must_use]
    pub fn models_in(directory: &Path) -> PathBuf {
        directory.join("models")
    }

    /// Starts to record, and to transcribe if there is a model for it.
    ///
    /// Calls `on_heard` from other threads until [`Voice::stop`].
    ///
    /// # Errors
    ///
    /// Returns an error if there is no microphone, it may not be used, or it already is.
    pub fn start(
        &self,
        id: &RecordingId,
        live: Option<Model>,
        on_heard: impl Fn(Heard) + Clone + Send + 'static,
    ) -> Result<(), MicrophoneError> {
        // Recording matters more, so without the model it goes on without text.
        let live = live.filter(|model| self.models.has(*model)).map(|model| {
            let path = self.models.path(model);
            let engine = self.engine.clone();
            move || engine.load(model, Purpose::Live, &path)
        });
        let file = self.recordings.create(id)?;
        self.microphone.start(file, live, on_heard)
    }

    /// Stops recording, and returns what was recorded and heard.
    ///
    /// # Errors
    ///
    /// Returns an error if nothing is being recorded, or if the recording could not be saved.
    pub fn stop(&self) -> Result<Finished, MicrophoneError> {
        self.microphone.stop()
    }

    /// Keeps sound from elsewhere, as 32-bit samples at 16,000 Hz.
    ///
    /// # Errors
    ///
    /// Returns an error if it could not be written.
    pub fn save(&self, id: &RecordingId, samples: &[f32]) -> Result<Recording, RecordingError> {
        self.recordings.save(id, samples)
    }

    /// A recording as a WAV file.
    ///
    /// # Errors
    ///
    /// Returns an error if it does not exist, or could not be read.
    pub fn load(&self, id: &RecordingId) -> Result<Vec<u8>, RecordingError> {
        self.recordings.load(id)
    }

    /// Completes a recording that was never stopped, because the app or the computer was. Changes
    /// nothing if it is complete.
    ///
    /// # Errors
    ///
    /// Returns an error if it does not exist, or could not be read or written.
    pub fn recover(&self, id: &RecordingId) -> Result<Recording, RecordingError> {
        self.recordings.recover(id)
    }

    /// Removes a recording. Does nothing if it does not exist.
    ///
    /// # Errors
    ///
    /// Returns an error if it could not be removed.
    pub fn remove(&self, id: &RecordingId) -> Result<(), RecordingError> {
        self.recordings.remove(id)
    }

    /// Writes a note into this folder, with the sound that belongs to it. Never replaces anything.
    /// Returns where it is.
    ///
    /// # Errors
    ///
    /// Returns an error if a sound file is missing, or if something could not be written.
    pub fn export(&self, folder: &Path, document: &Document) -> Result<String, ExportError> {
        let path = export::export(&self.recordings, folder, document)?;
        Ok(path.display().to_string())
    }

    /// Transcribes a whole recording. Takes a while, so call it where it may block.
    ///
    /// # Errors
    ///
    /// Returns an error if the model or the recording is missing, or the model fails.
    pub fn transcribe(
        &self,
        id: &RecordingId,
        model: Model,
    ) -> Result<Transcript, TranscribeError> {
        if !self.models.has(model) {
            return Err(TranscribeError::ModelMissing);
        }
        let samples = self.recordings.samples(id)?;
        self.engine
            .load(model, Purpose::Checking, &self.models.path(model))?
            .transcribe(&samples)
    }

    /// Every model there is, and whether it is on this computer.
    #[must_use]
    pub fn models(&self) -> Vec<ModelInfo> {
        self.models.list()
    }

    /// Downloads a model. Calls `on_progress` with the percentage whenever it changes.
    ///
    /// # Errors
    ///
    /// Returns an error if it could not be downloaded or saved, or arrived damaged.
    pub async fn download(
        &self,
        model: Model,
        on_progress: impl Fn(u8) + Send,
    ) -> Result<(), DownloadError> {
        self.models.download(model, on_progress).await
    }

    /// Removes a model from this computer. Does nothing if it is not there.
    ///
    /// # Errors
    ///
    /// Returns an error if it could not be removed.
    pub fn remove_model(&self, model: Model) -> Result<(), DownloadError> {
        self.engine.unload(model);
        self.models.remove(model)
    }
}
