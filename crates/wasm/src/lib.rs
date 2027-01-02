//! `app-core` for the browser. Keep functions to one line that delegates to `app-core`.

#![expect(
    clippy::missing_errors_doc,
    reason = "the error of every function here only means that converting a value failed"
)]

pub mod outcome;

use app_core::{
    Browse, Comparison, Contents, Detail, Document, Listing, Prompt, RewriteError, SoundFile,
    Style, Transcript, audio,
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

/// See `app_core::read_in`.
#[wasm_bindgen(js_name = readIn)]
#[expect(
    clippy::needless_pass_by_value,
    reason = "`wasm-bindgen` passes values"
)]
pub fn read_in(markdown: &str, sounds: Vec<Ts<SoundFile>>) -> Result<String, JsError> {
    let sounds: Result<Vec<_>, _> = sounds.iter().map(Ts::to_rust).collect();
    Ok(app_core::read_in(markdown, &sounds?))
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

/// See `app_core::audio::decode_pcm`.
#[wasm_bindgen(js_name = decodePcm)]
#[must_use]
pub fn decode_pcm(data: &[u8]) -> Vec<f32> {
    audio::decode_pcm(data)
}

/// See `app_core::audio::cut`.
#[wasm_bindgen]
#[must_use]
pub fn cut(samples: &[f32], most: usize) -> usize {
    audio::cut(samples, most)
}

/// See `app_core::audio::is_silent`.
#[wasm_bindgen(js_name = isSilent)]
#[must_use]
pub fn is_silent(samples: &[f32]) -> bool {
    audio::is_silent(samples)
}

/// See `app_core::Transcript::from_parts`.
#[wasm_bindgen(js_name = joinParts)]
pub fn join_parts(parts: &Ts<Transcript>) -> Result<Ts<Transcript>, JsError> {
    Ok(Transcript::from_parts(parts.to_rust()?.words).into_ts()?)
}

/// See `app_core::Tape`. The desktop app uses it in Rust.
#[wasm_bindgen]
#[derive(Debug)]
pub struct Tape(app_core::Tape);

#[wasm_bindgen]
impl Tape {
    /// See `app_core::Tape::new`.
    #[wasm_bindgen(constructor)]
    pub fn new(rate: u32) -> Result<Self, JsError> {
        Ok(Self(app_core::Tape::new(rate)?))
    }

    /// See `app_core::Tape::push`.
    #[must_use]
    pub fn push(&mut self, heard: &[f32]) -> Vec<u8> {
        self.0.push(heard)
    }

    /// See `app_core::Tape::level`.
    #[must_use]
    pub fn level(&self) -> u8 {
        self.0.level()
    }

    /// See `app_core::Tape::header`.
    #[must_use]
    pub fn header(&self) -> Vec<u8> {
        self.0.header()
    }

    /// See `app_core::Tape::duration_ms`.
    #[wasm_bindgen(js_name = durationMs)]
    #[must_use]
    pub fn duration_ms(&self) -> u32 {
        self.0.duration_ms()
    }

    /// See `app_core::Tape::waveform`.
    #[must_use]
    pub fn waveform(&self) -> Vec<u8> {
        self.0.waveform()
    }
}

/// Runs once, when the module loads. Panics and logs go to the browser's console.
#[wasm_bindgen(start)]
fn start() {
    console_error_panic_hook::set_once();
    wasm_tracing::set_as_global_default();
}
