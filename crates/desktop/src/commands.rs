//! Commands callable from the frontend. Keep them to one line that delegates to `app-core`.

use app_core::{
    Browse, Comparison, Contents, Detail, Document, Listing, Prompt, RewriteError, SoundFile,
    Style, Transcript,
};

#[tauri::command]
pub(crate) fn browse(request: Browse) -> Listing {
    app_core::browse(request)
}

#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn compare(checked: Transcript, draft: Transcript) -> Comparison {
    checked.compare(&draft)
}

#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn place(contents: Contents) -> String {
    app_core::place(&contents)
}

#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn write_out(contents: Contents, detail: Detail, with_sound: bool) -> Document {
    app_core::write_out(&contents, detail, with_sound)
}

#[tauri::command]
#[expect(clippy::needless_pass_by_value, reason = "Tauri passes values")]
pub(crate) fn read_in(markdown: &str, sounds: Vec<SoundFile>) -> String {
    app_core::read_in(markdown, &sounds)
}

#[tauri::command]
pub(crate) fn tidy(markdown: &str) -> String {
    app_core::tidy(markdown)
}

#[tauri::command]
pub(crate) fn prompt(style: Style, markdown: &str) -> Result<Prompt, RewriteError> {
    app_core::prompt(style, markdown)
}

#[tauri::command]
pub(crate) fn read_answer(answer: &str) -> Result<String, RewriteError> {
    app_core::read_answer(answer)
}
