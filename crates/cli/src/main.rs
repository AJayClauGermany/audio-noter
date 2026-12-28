//! Command-line interface to `app-core`.

use std::{
    fs,
    io::{self, Read as _, Write as _},
    path::{Path, PathBuf},
};

use anyhow::Context as _;
use app_core::{Passage, Transcript, Word};
use clap::{Parser, Subcommand};
use tracing_subscriber::{EnvFilter, filter::LevelFilter, fmt::format::FmtSpan};

/// Command-line arguments.
#[derive(Debug, Parser)]
#[command(version, about)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// Remove sounds like "um" and words said twice from the text on standard input.
    Tidy,
    /// Show where two transcripts of the same recording disagree.
    Compare {
        /// A text file with the more accurate transcript.
        checked: PathBuf,
        /// A text file with the other one.
        draft: PathBuf,
    },
}

fn main() -> anyhow::Result<()> {
    let Cli { command } = Cli::parse();

    // Logs go to stderr so stdout stays usable in pipes. `RUST_LOG=debug` shows more than warnings,
    // including how long each `#[tracing::instrument]` function took.
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::builder()
                .with_default_directive(LevelFilter::WARN.into())
                .from_env_lossy(),
        )
        .with_span_events(FmtSpan::CLOSE)
        .with_writer(io::stderr)
        .init();

    match command {
        Command::Tidy => {
            let mut text = String::new();
            io::stdin().read_to_string(&mut text)?;
            write!(io::stdout(), "{}", app_core::tidy(&text))?;
        }
        Command::Compare { checked, draft } => {
            for passage in read(&checked)?.compare(&read(&draft)?).passages {
                match passage {
                    Passage::Agreed { words } => writeln!(io::stdout(), "  {}", join(&words))?,
                    Passage::Disputed { words, alternative } => {
                        writeln!(io::stdout(), "+ {}\n- {alternative}", join(&words))?;
                    }
                }
            }
        }
    }
    Ok(())
}

fn read(path: &Path) -> anyhow::Result<Transcript> {
    let text =
        fs::read_to_string(path).with_context(|| format!("could not read {}", path.display()))?;
    Ok(Transcript::untimed(&text))
}

fn join(words: &[Word]) -> String {
    let texts: Vec<_> = words.iter().map(|word| word.text.as_str()).collect();
    texts.join(" ")
}
