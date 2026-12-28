//! Application logic, independent of how it is delivered.
//!
//! Put behaviour here and keep the crates that expose it (`app-cli`, `app-desktop`) thin.

pub mod audio;
mod correction;
mod markdown;
mod notes;
mod rewriting;
mod tidy;
mod transcript;

pub use correction::{Correction, correct};
pub use notes::{Browse, Entry, Fragment, Listing, NoteSummary, Period, Section, browse};
pub use rewriting::{Prompt, RewriteError, Style, prompt, read_answer};
pub use tidy::tidy;
pub use transcript::{Comparison, Passage, Transcript, Word};
