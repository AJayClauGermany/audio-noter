# Audio Noter

Say it, find it later. Press one button and speak: the words appear while you say them, a second speech model checks them once you stop, and everything you said can be searched. All of it happens on your computer.

- **Two opinions.** A fast model writes along. A more careful one of another family listens to the whole recording, corrects the text, and marks the words on which the two disagree. Listen to them, and pick what you meant.
- **Notes as you know them.** Folders, pinned notes, a list by date, headings that fold, bold, italics and checklists.
- **Date and time at a key.** Ctrl or ⌘ with `;` writes today's date, and with Shift as well, the time, as in spreadsheets.
- **Recordings where you made them.** Each one is a card in the text, with a name, and a summary or what was said.
- **The original stays.** Every recording keeps its sound and its words. Click a word to hear it.
- **Yours to take along.** Export a note as Markdown, with summaries or every word, and with the sound files if you want them.
- **Rewriting, if you want it.** Tidy up without any model, or let a language model on your computer summarise a note, or make it more formal, more casual, structured, or a list of tasks. This needs [Ollama](https://ollama.com) or another server that speaks OpenAI's protocol, set up in the settings.

- **With you on the phone.** Record in the web app, also without a connection, and send the note to your computer to have it transcribed.

## Install

Every change to this app is released at once. These links always lead to the latest version, and [Releases](https://github.com/AJayClauGermany/audio-noter/releases) has the earlier ones.

| For                     | Download                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Mac with Apple silicon  | [Disk image](https://github.com/AJayClauGermany/audio-noter/releases/latest/download/Audio-Noter-macOS-Apple-Silicon.dmg)                      |
| Linux, any distribution | [AppImage](https://github.com/AJayClauGermany/audio-noter/releases/latest/download/Audio-Noter-Linux-x86_64.AppImage)                          |
| Debian and Ubuntu       | [.deb](https://github.com/AJayClauGermany/audio-noter/releases/latest/download/Audio-Noter-Linux-x86_64.deb)                                   |
| Fedora                  | [.rpm](https://github.com/AJayClauGermany/audio-noter/releases/latest/download/Audio-Noter-Linux-x86_64.rpm)                                   |
| iPhone and browsers     | [Web app](https://ajayclaugermany.github.io/audio-noter/)                                                                                      |
| Android 8 and later     | [.apk](https://github.com/AJayClauGermany/audio-noter/releases/latest/download/Audio-Noter-Android.apk), to try out. The web app works as well |

The first start of the desktop app offers to download the speech models, 1.3 GB.

- **Mac.** Drag the app to Applications. Apple does not know who made it, so the first time, macOS refuses to open it. Then go to System Settings → Privacy & Security, and press "Open Anyway". After an update, it may ask for the microphone again.
- **Linux.** Make the AppImage executable, with `chmod +x`. The speech models need a processor from about 2013 or later.
- **Android.** Open the file on the phone, and allow your browser to install apps.

### Record on an iPhone

1. Open the [web app](https://ajayclaugermany.github.io/audio-noter/) in Safari, press Share, and then "Add to Home Screen". Open it from there: notes are kept apart from those in Safari, and Safari deletes those of websites that you do not visit for a week.
2. Press the red button and speak. Keep the app open, because an iPhone stops the microphone when it is locked or another app is in front. If that happens, everything until then is kept.
3. Press Send in the note, and choose AirDrop and your Mac.
4. On the Mac, press "Bring in files" above the list, and choose the text and the sound in Downloads. The app transcribes them. This also works with voice memos and any other sound file.

If you want to read your words on the phone as well, download a small speech model in the settings. Whisper Base (80 MB) makes more mistakes than the desktop app, and Whisper Tiny (44 MB) many more.

## The repository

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

## Releases

Every merge into `main` is a release, see [release.yml](.github/workflows/release.yml). The last number of the version goes up by itself. To raise another one, change `version` in [Cargo.toml](Cargo.toml).

Some things need settings of the repository:

- **The web app** needs Settings → Pages → Source: "GitHub Actions".
- **Android** only updates an app that was signed with the same key. Without one, each release has to be installed anew, which deletes the notes. [`scripts/android.sh`](scripts/android.sh) says which secrets hold it.
