//! Transcribes a recording with both models and compares them, without the desktop app.
//!
//! ```bash
//! cargo run --release -p app-voice --example transcribe -- <folder> <file.wav>
//! ```
//!
//! Downloads the models into the folder first, about 1.3 GB. The file needs one channel at
//! 16,000 Hz: `ffmpeg -i in.m4a -ac 1 -ar 16000 -bitexact out.wav`.

#![expect(clippy::print_stdout, reason = "it is a program to look at")]

use std::{env, fs, path::Path, time::Instant};

use anyhow::Context as _;
use app_core::{Passage, audio};
use app_voice::{Model, Voice};

#[tokio::main(flavor = "current_thread")]
async fn main() -> anyhow::Result<()> {
    let mut arguments = env::args().skip(1);
    let folder = arguments.next().context("name a folder for the models")?;
    let file = arguments.next().context("name a WAV file")?;

    let voice = Voice::new(Path::new(&folder));
    let id = "example".parse()?;
    let samples = audio::decode_wav(&fs::read(file)?)?;
    let recording = voice.save(&id, &samples)?;
    println!("{} ms of sound", recording.duration_ms);

    let mut transcripts = Vec::new();
    for model in [Model::ParakeetUnified, Model::CohereNano] {
        let is_installed = voice
            .models()
            .iter()
            .any(|info| info.model == model && info.is_installed);
        if !is_installed {
            println!("downloading {model:?}");
            voice.download(model, |_percent| {}).await?;
        }
        let start = Instant::now();
        let transcript = voice.transcribe(&id, model)?;
        println!(
            "\n{model:?}, {:?}:\n{}",
            start.elapsed(),
            transcript.to_markdown()
        );
        transcripts.push(transcript);
    }

    if let [draft, checked] = transcripts.as_slice() {
        println!("\nDisagreements:");
        for passage in checked.compare(draft).passages {
            if let Passage::Disputed { words, alternative } = passage {
                let words: Vec<_> = words.iter().map(|word| word.text.as_str()).collect();
                println!("- {:?}, or {alternative:?}", words.join(" "));
            }
        }
    }
    Ok(())
}
