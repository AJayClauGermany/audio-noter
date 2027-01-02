//! Commands for recording and transcribing, which delegate to `app-voice`.

#![expect(
    clippy::unreachable,
    reason = "`#[tauri::command]` generates it for async commands that borrow state"
)]

use std::{path::PathBuf, sync::Arc};

use app_core::{Document, Transcript};
use app_voice::{
    DownloadError, ExportError, Finished, Heard, MicrophoneError, Model, ModelInfo, Recording,
    RecordingError, RecordingId, TranscribeError, Voice,
};
use tauri::{
    AppHandle, Manager as _, State, async_runtime,
    ipc::{Channel, InvokeBody, Request, Response},
};

pub(crate) type AppVoice = Arc<Voice>;

pub(crate) fn open(app: &AppHandle) -> tauri::Result<AppVoice> {
    Ok(Arc::new(Voice::new(&app.path().app_data_dir()?)))
}

/// Runs what takes a while where it blocks nothing else.
async fn run<T: Send + 'static>(
    voice: &AppVoice,
    work: impl FnOnce(&Voice) -> T + Send + 'static,
) -> T {
    let voice = Arc::clone(voice);
    match async_runtime::spawn_blocking(move || work(&voice)).await {
        Ok(result) => result,
        Err(error) => std::panic::resume_unwind(Box::new(error)),
    }
}

#[tauri::command]
pub(crate) async fn recording_start(
    voice: State<'_, AppVoice>,
    id: RecordingId,
    live_model: Option<Model>,
    on_heard: Channel<Heard>,
) -> Result<(), MicrophoneError> {
    let send = move |heard| {
        // Fails once the page is gone, which then has nobody to tell.
        drop(on_heard.send(heard));
    };
    run(&voice, move |voice| voice.start(&id, live_model, send)).await
}

#[tauri::command]
pub(crate) async fn recording_stop(
    voice: State<'_, AppVoice>,
) -> Result<Finished, MicrophoneError> {
    run(&voice, Voice::stop).await
}

#[tauri::command]
pub(crate) async fn recording_save(
    voice: State<'_, AppVoice>,
    request: Request<'_>,
) -> Result<Recording, RecordingError> {
    let (id, samples) = read_upload(&request)?;
    run(&voice, move |voice| voice.save(&id, &samples)).await
}

/// Reads the id from the header `recording`, and samples from the body. An hour of them would take
/// a gigabyte as JSON.
fn read_upload(request: &Request<'_>) -> Result<(RecordingId, Vec<f32>), RecordingError> {
    let unusable = |message: &str| RecordingError::RecordingUnusable {
        message: message.to_owned(),
    };
    let id = request
        .headers()
        .get("recording")
        .and_then(|id| id.to_str().ok())
        .and_then(|id| RecordingId::try_from(id.to_owned()).ok())
        .ok_or_else(|| unusable("The recording has no id."))?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(unusable("The recording is not binary."));
    };
    let (samples, _) = bytes.as_chunks();
    Ok((
        id,
        samples.iter().copied().map(f32::from_le_bytes).collect(),
    ))
}

#[tauri::command]
pub(crate) async fn recording_load(
    voice: State<'_, AppVoice>,
    id: RecordingId,
) -> Result<Response, RecordingError> {
    let file = run(&voice, move |voice| voice.load(&id)).await?;
    Ok(Response::new(file))
}

#[tauri::command]
pub(crate) async fn recording_recover(
    voice: State<'_, AppVoice>,
    id: RecordingId,
) -> Result<Recording, RecordingError> {
    run(&voice, move |voice| voice.recover(&id)).await
}

#[tauri::command]
pub(crate) async fn recording_remove(
    voice: State<'_, AppVoice>,
    id: RecordingId,
) -> Result<(), RecordingError> {
    run(&voice, move |voice| voice.remove(&id)).await
}

/// Where people look for what they saved.
fn downloads(app: &AppHandle) -> tauri::Result<PathBuf> {
    // Tauri names a folder there that no other app can open.
    if cfg!(target_os = "android") {
        return Ok(PathBuf::from("/storage/emulated/0/Download"));
    }
    let folders = app.path();
    folders.download_dir().or_else(|_| folders.home_dir())
}

#[tauri::command]
pub(crate) async fn export(
    app: AppHandle,
    voice: State<'_, AppVoice>,
    document: Document,
) -> Result<String, ExportError> {
    let folder = downloads(&app).map_err(|error| ExportError::NotExported {
        message: error.to_string(),
    })?;
    run(&voice, move |voice| voice.export(&folder, &document)).await
}

#[tauri::command]
pub(crate) async fn transcribe(
    voice: State<'_, AppVoice>,
    id: RecordingId,
    model: Model,
) -> Result<Transcript, TranscribeError> {
    run(&voice, move |voice| voice.transcribe(&id, model)).await
}

#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn models(voice: State<'_, AppVoice>) -> Vec<ModelInfo> {
    voice.models()
}

#[tauri::command]
pub(crate) async fn model_download(
    voice: State<'_, AppVoice>,
    model: Model,
    on_progress: Channel<u8>,
) -> Result<(), DownloadError> {
    let send = move |percent| {
        // Fails once the page is gone, which then has nobody to tell.
        drop(on_progress.send(percent));
    };
    voice.download(model, send).await
}

#[tauri::command]
pub(crate) async fn model_remove(
    voice: State<'_, AppVoice>,
    model: Model,
) -> Result<(), DownloadError> {
    run(&voice, move |voice| voice.remove_model(model)).await
}
