//! Which speech models there are, and which of them are on this computer.

use std::{
    error::Error as _,
    fs, io,
    path::{Path, PathBuf},
};

use futures_util::StreamExt as _;
use serde::{Deserialize, Serialize};
use sha2::{Digest as _, Sha256};
use tokio::io::AsyncWriteExt as _;

/// A speech model that the app knows how to use.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, specta::Type)]
pub enum Model {
    /// NVIDIA Parakeet Unified. The best for live English.
    ParakeetUnified,
    /// NVIDIA Nemotron Streaming. Live, in many languages.
    NemotronStreaming,
    /// Cohere Transcribe 2 Nano. Of another family, so it makes other mistakes.
    CohereNano,
    /// Cohere Transcribe 2.
    Cohere,
}

/// Who made a model. Models of one family tend to make the same mistakes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, specta::Type)]
pub enum Family {
    /// Parakeet and Nemotron.
    Nvidia,
    /// Cohere Transcribe.
    Cohere,
}

/// When a model is used.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, specta::Type)]
pub enum Purpose {
    /// While someone speaks.
    Live,
    /// For the whole recording, once it is complete.
    Checking,
}

/// What someone needs to know to choose a model.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ModelInfo {
    /// The model.
    pub model: Model,
    /// What it is called.
    pub name: String,
    /// What it is good at.
    pub description: String,
    /// Who made it.
    pub family: Family,
    /// What it can be used for.
    pub purposes: Vec<Purpose>,
    /// How much there is to download, in millions of bytes.
    pub megabytes: u32,
    /// Whether it is on this computer.
    pub is_installed: bool,
}

/// Why a model could not be downloaded or removed.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub enum DownloadError {
    /// The server could not be reached, or refused.
    #[error("the model could not be downloaded: {message}")]
    DownloadFailed {
        /// What went wrong.
        message: String,
    },
    /// What arrived is not the model.
    #[error("the model arrived damaged")]
    DownloadDamaged,
    /// The file could not be written or removed, for example because the disk is full.
    #[error("the model could not be saved: {message}")]
    ModelNotSaved {
        /// What the system said.
        message: String,
    },
}

impl From<io::Error> for DownloadError {
    fn from(error: io::Error) -> Self {
        Self::ModelNotSaved {
            message: error.to_string(),
        }
    }
}

impl From<reqwest::Error> for DownloadError {
    fn from(error: reqwest::Error) -> Self {
        // It only says "error sending request" itself. What led to it says why.
        let error = error.without_url();
        let mut message = error.to_string();
        let mut cause = error.source();
        while let Some(error) = cause {
            message = error.to_string();
            cause = error.source();
        }
        Self::DownloadFailed { message }
    }
}

/// A file on Hugging Face, in the version that was tried.
struct Source {
    name: &'static str,
    description: &'static str,
    family: Family,
    purposes: &'static [Purpose],
    repository: &'static str,
    revision: &'static str,
    file: &'static str,
    bytes: u64,
    sha256: &'static str,
}

impl Model {
    const ALL: [Self; 4] = [
        Self::ParakeetUnified,
        Self::NemotronStreaming,
        Self::CohereNano,
        Self::Cohere,
    ];

    const fn source(self) -> Source {
        match self {
            Self::ParakeetUnified => Source {
                name: "Parakeet Unified",
                description: "English. The most accurate while you speak.",
                family: Family::Nvidia,
                purposes: &[Purpose::Live, Purpose::Checking],
                repository: "parakeet-unified-en-0.6b-gguf",
                revision: "7e948f21b7bdbac698d3318db9d350f1096f3b6c",
                file: "parakeet-unified-en-0.6b-Q8_0.gguf",
                bytes: 731_357_568,
                sha256: "4b50b6dd862bf6e346929aaf4f5eaacec003bfa3f56462d6c874b41ef2f38795",
            },
            Self::NemotronStreaming => Source {
                name: "Nemotron Streaming 3.5",
                description: "32 languages and regions.",
                family: Family::Nvidia,
                purposes: &[Purpose::Live, Purpose::Checking],
                repository: "nemotron-3.5-asr-streaming-0.6b-gguf",
                revision: "6d44e540bc31b0de1dbe174a3cea87f53a7f22fb",
                file: "nemotron-3.5-asr-streaming-0.6b-Q8_0.gguf",
                bytes: 751_094_240,
                sha256: "b94545b313b3223fda7b2857a52681da813935c2127643d1e9ff0c23d988089c",
            },
            Self::CohereNano => Source {
                name: "Cohere Transcribe 2 Nano",
                description: "14 languages. Fast on any computer.",
                family: Family::Cohere,
                purposes: &[Purpose::Checking],
                repository: "cohere-transcribe-2.0-nano-gguf",
                revision: "e964315c3683c5c767418452ccce0819f455ac11",
                file: "cohere-transcribe-2.0-nano-Q8_0.gguf",
                bytes: 527_797_280,
                sha256: "2afb16bce03e75f2c25aefc3dbc0eaba8734a98a6ddb3bba50147d6b6fcbcd89",
            },
            Self::Cohere => Source {
                name: "Cohere Transcribe 2",
                description: "14 languages. The most accurate, but slow without a graphics card.",
                family: Family::Cohere,
                purposes: &[Purpose::Checking],
                repository: "cohere-transcribe-2.0-gguf",
                revision: "c5ee570b152bafdede71a08da15a10526d889209",
                file: "cohere-transcribe-2.0-Q8_0.gguf",
                bytes: 2_352_361_856,
                sha256: "5541edf296d1c2eac72aa299d653ad750dc1161c8986e1a3df560c3f1507d9ca",
            },
        }
    }
}

/// The folder with all models.
#[derive(Debug)]
pub(crate) struct Shelf {
    directory: PathBuf,
}

impl Shelf {
    pub(crate) const fn new(directory: PathBuf) -> Self {
        Self { directory }
    }

    pub(crate) fn path(&self, model: Model) -> PathBuf {
        self.directory.join(model.source().file)
    }

    /// Whether a model is here. A file only gets its name once it is complete.
    pub(crate) fn has(&self, model: Model) -> bool {
        self.path(model).is_file()
    }

    pub(crate) fn list(&self) -> Vec<ModelInfo> {
        Model::ALL
            .iter()
            .map(|&model| {
                let source = model.source();
                ModelInfo {
                    model,
                    name: source.name.to_owned(),
                    description: source.description.to_owned(),
                    family: source.family,
                    purposes: source.purposes.to_vec(),
                    megabytes: u32::try_from(source.bytes / 1_000_000).unwrap_or(u32::MAX),
                    is_installed: self.has(model),
                }
            })
            .collect()
    }

    pub(crate) async fn download(
        &self,
        model: Model,
        on_progress: impl Fn(u8) + Send,
    ) -> Result<(), DownloadError> {
        let source = model.source();
        let url = format!(
            "https://huggingface.co/handy-computer/{}/resolve/{}/{}",
            source.repository, source.revision, source.file
        );
        let response = reqwest::get(url).await?.error_for_status()?;

        let unfinished = self.path(model).with_extension("part");
        fs::create_dir_all(&self.directory)?;
        let result = write_verified(response, &unfinished, &source, on_progress).await;
        if result.is_err() {
            // The error that matters is the one from downloading.
            drop(fs::remove_file(&unfinished));
            return result;
        }
        Ok(fs::rename(&unfinished, self.path(model))?)
    }

    pub(crate) fn remove(&self, model: Model) -> Result<(), DownloadError> {
        match fs::remove_file(self.path(model)) {
            Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error.into()),
            Ok(()) | Err(_) => Ok(()),
        }
    }
}

async fn write_verified(
    response: reqwest::Response,
    path: &Path,
    source: &Source,
    on_progress: impl Fn(u8) + Send,
) -> Result<(), DownloadError> {
    let mut file = tokio::fs::File::create(path).await?;
    let mut hash = Sha256::new();
    let mut arrived: u64 = 0;
    let mut percent = 0;
    let mut chunks = response.bytes_stream();
    while let Some(chunk) = chunks.next().await {
        let chunk = chunk?;
        hash.update(&chunk);
        file.write_all(&chunk).await?;

        arrived = arrived.saturating_add(u64::try_from(chunk.len()).unwrap_or(0));
        let now = arrived.saturating_mul(100).div_euclid(source.bytes);
        let now = u8::try_from(now).unwrap_or(100);
        if now != percent {
            percent = now;
            on_progress(percent);
        }
    }
    file.sync_all().await?;

    let expected = source.sha256.as_bytes().chunks(2);
    let is_intact = hash
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .eq(expected.map(String::from_utf8_lossy));
    is_intact
        .then_some(())
        .ok_or(DownloadError::DownloadDamaged)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_model_is_installed_once_its_file_is_complete() {
        let directory = tempfile::tempdir().unwrap();
        let shelf = Shelf::new(directory.path().to_owned());
        let path = shelf.path(Model::CohereNano);
        fs::write(path.with_extension("part"), "").unwrap();
        assert!(!shelf.has(Model::CohereNano));

        fs::rename(path.with_extension("part"), path).unwrap();
        let installed: Vec<_> = shelf
            .list()
            .into_iter()
            .filter(|info| info.is_installed)
            .map(|info| info.model)
            .collect();
        assert_eq!(installed, [Model::CohereNano]);

        shelf.remove(Model::CohereNano).unwrap();
        shelf.remove(Model::CohereNano).unwrap();
        assert!(!shelf.has(Model::CohereNano));
    }
}
