//! Notes as files, with their sound next to them.

use std::{
    fs::{self, File},
    io::{self, Write as _},
    path::{Path, PathBuf},
};

use app_core::{Document, FileName};
use serde::Serialize;

use crate::{RecordingId, recordings::Recordings};

/// How often to look for a name that is free before giving up.
const ATTEMPTS: usize = 1_000;

/// Why a note could not be written to a file.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub enum ExportError {
    /// The sound of a recording is gone. Nothing was written.
    #[error("the sound of {name:?} is gone")]
    SoundMissing {
        /// What its file would have been called.
        name: String,
    },
    /// The files could not be written.
    #[error("the note could not be written: {message}")]
    NotExported {
        /// What the system said.
        message: String,
    },
}

impl From<io::Error> for ExportError {
    fn from(error: io::Error) -> Self {
        Self::NotExported {
            message: error.to_string(),
        }
    }
}

/// Writes a document into `folder`, or into a new folder there if it comes with sound. Never
/// replaces anything. Returns what it created.
pub(crate) fn export(
    recordings: &Recordings,
    folder: &Path,
    document: &Document,
) -> Result<PathBuf, ExportError> {
    let mut sounds = Vec::new();
    for sound in &document.sounds {
        let path = RecordingId::try_from(sound.id.clone())
            .ok()
            .map(|id| recordings.path(&id))
            .filter(|path| path.is_file())
            .ok_or_else(|| ExportError::SoundMissing {
                name: sound.name.as_str().to_owned(),
            })?;
        sounds.push((path, sound.name.with_extension("wav")));
    }

    fs::create_dir_all(folder)?;
    let text = document.markdown.as_bytes();
    if sounds.is_empty() {
        let (path, mut file) = first_free(&document.name, |name| {
            let path = folder.join(name.with_extension("md"));
            Ok((path.clone(), File::create_new(path)?))
        })?;
        file.write_all(text)?;
        return Ok(path);
    }
    let created = first_free(&document.name, |name| {
        let path = folder.join(name.as_str());
        fs::create_dir(&path)?;
        Ok(path)
    })?;
    for (from, name) in sounds {
        fs::copy(from, created.join(name))?;
    }
    fs::write(created.join(document.name.with_extension("md")), text)?;
    Ok(created)
}

/// Creates something under this name, or under the first with a number that nothing has yet.
fn first_free<T>(name: &FileName, create: impl Fn(&FileName) -> io::Result<T>) -> io::Result<T> {
    let mut result = create(name);
    for number in 2..ATTEMPTS {
        match result {
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
                result = create(&name.numbered(number));
            }
            Ok(_) | Err(_) => break,
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use app_core::SoundFile;

    use super::*;

    fn document(sounds: Vec<SoundFile>) -> Document {
        Document {
            name: FileName::from("Plan".to_owned()),
            markdown: "Wait.\n".to_owned(),
            sounds,
        }
    }

    fn sound(id: &str) -> SoundFile {
        SoundFile {
            id: id.to_owned(),
            name: FileName::from("Idea".to_owned()),
        }
    }

    #[test]
    fn never_replaces_a_file() {
        let directory = tempfile::tempdir().unwrap();
        let recordings = Recordings::new(directory.path().join("recordings"));
        let folder = directory.path().join("Downloads");
        for name in ["Plan.md", "Plan 2.md", "Plan 3.md"] {
            let path = export(&recordings, &folder, &document(vec![])).unwrap();
            assert_eq!(path, folder.join(name));
            assert_eq!(fs::read_to_string(path).unwrap(), "Wait.\n");
        }
    }

    #[test]
    fn puts_the_sound_next_to_the_text() {
        let directory = tempfile::tempdir().unwrap();
        let recordings = Recordings::new(directory.path().join("recordings"));
        let id: RecordingId = "a".parse().unwrap();
        recordings.save(&id, &[0.0; 16]).unwrap();
        let folder = directory.path().join("Downloads");

        let created = export(&recordings, &folder, &document(vec![sound("a")])).unwrap();
        assert_eq!(created, folder.join("Plan"));
        assert!(created.join("Plan.md").is_file());
        let copy = fs::read(created.join("Idea.wav")).unwrap();
        assert_eq!(copy, recordings.load(&id).unwrap());

        for missing in ["b", "../a"] {
            let result = export(&recordings, &folder, &document(vec![sound(missing)]));
            let name = "Idea".to_owned();
            assert_eq!(result, Err(ExportError::SoundMissing { name }));
        }
        assert_eq!(fs::read_dir(&folder).unwrap().count(), 1);
    }
}
