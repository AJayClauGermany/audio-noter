# Audio Noter

Say it, find it later. Press one button and speak: the words appear while you say them, a second speech model checks them once you stop, and everything you said can be searched. All of it happens on your computer.

- **Two opinions.** A fast model writes along. A more careful one of another family listens to the whole recording, corrects the text, and marks the words on which the two disagree. Listen to them, and pick what you meant.
- **Notes as you know them.** Folders, pinned notes, a list by date, headings that fold, bold, italics and checklists.
- **Date and time at a key.** Ctrl or ⌘ with `;` writes today's date, and with Shift as well, the time, as in spreadsheets.
- **Recordings where you made them.** Each one is a card in the text, with a name, and a summary or what was said.
- **The original stays.** Every recording keeps its sound and its words. Click a word to hear it.
- **Yours to take along.** Export a note as Markdown, with summaries or every word, and with the sound files if you want them.
- **Rewriting, if you want it.** Tidy up without any model, or let a language model on your computer summarise a note, or make it more formal, more casual, structured, or a list of tasks. This needs [Ollama](https://ollama.com) or another server that speaks OpenAI's protocol, set up in the settings.

The first start offers to download the speech models, 1.3 GB. The web app records, plays, edits and searches, but cannot transcribe: browsers cannot run these models.

```text
crates/core      application logic: comparing, searching, tidying, exporting
crates/cli       command-line interface to the core
crates/storage   key-value storage, as a JSON file or SQLite
crates/voice     microphone, recordings and speech models
crates/desktop   Tauri shell around the core
crates/env       environment variables, generated from .env.schema
crates/wasm      the core as WebAssembly, for the browser
web              SvelteKit single-page app, installable as a PWA
openspec         what the app does, and the changes in progress
docs             how documentation works, and why things are built this way
skill-library    skills for agents, to pick from. Inactive until copied
```

## Setup

[mise](https://mise.jdx.dev) installs everything, in the versions this project uses. [Install it and activate it in your shell](https://mise.jdx.dev/getting-started.html), then run this in the repository:

```bash
mise trust && mise bootstrap
```

On Debian and Ubuntu, that includes [Tauri's system libraries](https://v2.tauri.app/start/prerequisites/), and asks before installing them. Elsewhere, install those yourself first. If you only need the web app, leave them out with `mise bootstrap --skip packages`. If your own mise configuration has a `[bootstrap]` section, this applies it too.

From then on, [Mask](https://github.com/jacobdeichert/mask) runs everything, so there is no need to remember what uses pnpm and what uses Cargo:

```bash
mask dev desktop
```

`mask dev` runs the app in a browser, without Tauri. `mask --help` lists all commands, and [maskfile.md](maskfile.md) shows what each one runs. [AGENTS.md](AGENTS.md) explains how to add a feature.

## Working with agents

```bash
mask agent claude
```

This runs an agent in a sandbox, on macOS and Linux. It can edit the project, run its tests, install packages and read documentation. It cannot reach other websites, read your SSH keys, use the logins that Git, `gh` and npm saved, or see secrets that [.env.schema](.env.schema) describes. So it has nothing to push or publish with. Any agent works: `mask agent codex`, `mask agent opencode`, `mask agent pi`. Install the agent yourself first.

- [fence.jsonc](fence.jsonc) holds the limits. Add websites there.
- `mask sandbox` checks that it works on your computer. On Ubuntu 24.04 and later, AppArmor may first need [permission for it](https://github.com/fencesandbox/fence/blob/main/docs/troubleshooting.md).
- `mask env` says which environment variables are missing or wrong. Put your values in `.env.local`.

What it does not cover: an agent can read most other files in your home folder, and environment variables that `.env.schema` does not mention. A token there, or in the address of a Git remote, still works. The code it writes also runs without limits once you run it yourself, so look at the changes first.

## Built with

- [transcribe.cpp](https://github.com/handy-computer/transcribe.cpp) and [handy-recorder](https://crates.io/crates/handy-recorder), by the makers of [Handy](https://github.com/cjpais/Handy), run the speech models and the microphone.
- [Tiptap](https://tiptap.dev), through [svelte-tiptap](https://github.com/sibiraj-s/svelte-tiptap), is the editor.
- The waveforms come from [svelte-audio-visualizations](https://github.com/flo-bit/svelte-audio-visualizations), and ideas for the player from [svelte-transcription-player](https://github.com/gstefanic/svelte-transcription-player).
- The rest is the [Rust, Tauri and Svelte template](https://github.com/AJayClauGermany/rust-tauri-svelte-template). [AGENTS.md](AGENTS.md) describes it.

`tauri-specta` and `specta` are release candidates, so their versions are pinned exactly.

Releases are prepared but switched off: see [the draft workflow](.github/drafts/release.yml).
