//! Commands that say and show where the app keeps things.

use std::{fs, io, path::PathBuf};

use app_voice::Voice;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager as _};

use crate::storage;

/// What the app keeps.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
pub(crate) enum Kept {
    /// Notes, folders and settings, in one file.
    Notes,
    /// The sound of recordings.
    Recordings,
    /// Speech models.
    Models,
}

/// Where something is.
#[derive(Debug, Serialize, specta::Type)]
pub(crate) struct Place {
    kept: Kept,
    path: String,
}

/// Why a folder could not be shown.
#[derive(Debug, Serialize, specta::Type)]
#[serde(tag = "_tag")]
pub(crate) enum PlaceError {
    PlaceNotShown { message: String },
}

impl From<tauri::Error> for PlaceError {
    fn from(error: tauri::Error) -> Self {
        Self::PlaceNotShown {
            message: error.to_string(),
        }
    }
}

impl From<io::Error> for PlaceError {
    fn from(error: io::Error) -> Self {
        Self::PlaceNotShown {
            message: error.to_string(),
        }
    }
}

fn find(app: &AppHandle, kept: Kept) -> tauri::Result<PathBuf> {
    let directory = app.path().app_data_dir()?;
    Ok(match kept {
        Kept::Notes => storage::path(app)?,
        Kept::Recordings => Voice::recordings_in(&directory),
        Kept::Models => Voice::models_in(&directory),
    })
}

#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn places(app: AppHandle) -> Result<Vec<Place>, PlaceError> {
    [Kept::Notes, Kept::Recordings, Kept::Models]
        .into_iter()
        .map(|kept| {
            let path = find(&app, kept)?.display().to_string();
            Ok(Place { kept, path })
        })
        .collect()
}

/// Opens the folder in the system's file manager.
#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn place_open(app: AppHandle, kept: Kept) -> Result<(), PlaceError> {
    let path = find(&app, kept)?;
    let folder = match kept {
        Kept::Notes => path.parent().unwrap_or(&path),
        Kept::Recordings | Kept::Models => &path,
    };
    // It only exists once there is something in it.
    fs::create_dir_all(folder)?;
    Ok(open::that_detached(folder)?)
}
