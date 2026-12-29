//! `app-core` for the browser. Keep functions to one line that delegates to `app-core`.

#![expect(
    clippy::missing_errors_doc,
    reason = "the error of every function here only means that converting a value failed"
)]

pub mod outcome;

use app_core::{
    Browse, Comparison, Contents, Detail, Document, Listing, Prompt, RewriteError, Style,
    Transcript, audio,
};
use tsify::{Ts, Tsify as _};
use wasm_bindgen::{JsError, prelude::wasm_bindgen};

use crate::outcome::outcomes;

outcomes! {
    /// What `prompt` returns.
    PromptOutcome = Result<Prompt, RewriteError>;
    /// What `readAnswer` returns.
    AnswerOutcome = Result<String, RewriteError>;
}

/// See `app_core::browse`.
#[wasm_bindgen]
pub fn browse(request: &Ts<Browse>) -> Result<Ts<Listing>, JsError> {
    Ok(app_core::browse(request.to_rust()?).into_ts()?)
}

/// See `app_core::Transcript::compare`.
#[wasm_bindgen]
pub fn compare(
    checked: &Ts<Transcript>,
    draft: &Ts<Transcript>,
) -> Result<Ts<Comparison>, JsError> {
    Ok(checked.to_rust()?.compare(&draft.to_rust()?).into_ts()?)
}

/// See `app_core::place`.
#[wasm_bindgen]
pub fn place(contents: &Ts<Contents>) -> Result<String, JsError> {
    Ok(app_core::place(&contents.to_rust()?))
}

/// See `app_core::write_out`.
#[wasm_bindgen(js_name = writeOut)]
pub fn write_out(
    contents: &Ts<Contents>,
    detail: &Ts<Detail>,
    with_sound: bool,
) -> Result<Ts<Document>, JsError> {
    Ok(app_core::write_out(&contents.to_rust()?, detail.to_rust()?, with_sound).into_ts()?)
}

/// See `app_core::tidy`.
#[wasm_bindgen]
#[must_use]
pub fn tidy(markdown: &str) -> String {
    app_core::tidy(markdown)
}

/// See `app_core::prompt`.
#[wasm_bindgen]
pub fn prompt(style: &Ts<Style>, markdown: &str) -> Result<Ts<PromptOutcome>, JsError> {
    Ok(PromptOutcome::from(app_core::prompt(style.to_rust()?, markdown)).into_ts()?)
}

/// See `app_core::read_answer`.
#[wasm_bindgen(js_name = readAnswer)]
pub fn read_answer(answer: &str) -> Result<Ts<AnswerOutcome>, JsError> {
    Ok(AnswerOutcome::from(app_core::read_answer(answer)).into_ts()?)
}

/// See `app_core::audio::encode_wav`. The desktop app writes recordings in Rust.
#[wasm_bindgen(js_name = encodeWav)]
#[must_use]
pub fn encode_wav(samples: &[f32]) -> Vec<u8> {
    audio::encode_wav(samples)
}

/// See `app_core::audio::loudness`.
#[wasm_bindgen]
#[must_use]
pub fn loudness(samples: &[f32]) -> u8 {
    audio::loudness(samples)
}

/// See `app_core::audio::waveform`.
#[wasm_bindgen]
#[must_use]
pub fn waveform(levels: &[u8]) -> Vec<u8> {
    audio::waveform(levels)
}

/// Runs once, when the module loads. Panics and logs go to the browser's console.
#[wasm_bindgen(start)]
fn start() {
    console_error_panic_hook::set_once();
    wasm_tracing::set_as_global_default();
}
