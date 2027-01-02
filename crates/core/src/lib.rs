//! Application logic, independent of how it is delivered.
//!
//! Put behaviour here and keep the crates that expose it (`app-cli`, `app-desktop`) thin.

pub mod audio;
mod contents;
mod file_name;
mod markdown;
mod notes;
mod rewriting;
mod tape;
mod tidy;
mod transcript;

pub use contents::{Contents, Detail, Document, Recorded, SoundFile, place, read_in, write_out};
pub use file_name::FileName;
pub use notes::{Browse, Entry, Fragment, Listing, NoteSummary, Period, Said, Section, browse};
pub use rewriting::{Prompt, RewriteError, Style, prompt, read_answer};
pub use tape::{ImpossibleRate, Tape};
pub use tidy::tidy;
pub use transcript::{Comparison, Passage, Transcript, Word};
