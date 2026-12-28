# Tasks

Each example in the specs names its proof here. Component tests are in `web/src/lib/notes/Notes.test.ts`, the contract is `web/src/lib/platform/contract.ts`.

## 1. Logic that needs no computer

- [x] 1.1 Compare transcripts, and correct a note with the better one. Tests that try every short transcript and edit prove that no word and no edit is lost.
- [x] 1.2 Search and group notes, make titles and previews. Unit tests in `notes.rs`, including what was only said and pinned notes.
- [x] 1.3 Tidy text, write prompts and read answers. Unit tests in `tidy.rs` and `rewriting.rs`.
- [x] 1.4 Read and write WAV files, and measure loudness. Unit tests in `audio.rs`.

## 2. Sound and speech

- [x] 2.1 Record, keep and remove recordings with `app-voice`. The contract, in the real desktop app and with a virtual microphone.
- [x] 2.2 The same in the browser. The contract, in Chromium with its test microphone. It failed once on a busy computer, because recording was reported before the microphone was ready. It now waits, and passed 11 times under load.
- [x] 2.3 Download models and refuse damaged ones. All four were downloaded and match their checksums. A unit test shows that an unfinished download does not count as installed.
- [x] 2.4 Transcribe live and afterwards. Tried with recordings of people, German, noise and silence, see the design.

## 3. The app

- [x] 3.1 Record into a new or open note, show the words, correct them, mark disagreements, discard, and play from a word. Component tests.
- [x] 3.2 Never undo what someone wrote. A component test types while the second model listens.
- [x] 3.3 Folders, saving, and saying when saving fails. Component tests, and an end-to-end test that restarts the desktop app.
- [x] 3.4 Format with headings and lists. The extensions of the editor; that Markdown survives saving is a component test.
- [x] 3.5 Rewrite, replace only when asked, and tidy after each recording. Component tests.
- [x] 3.6 Offer models, a multilingual one unless the system is in English, and explain what is missing: microphone, models, language model. Component tests, except for the language, which is one line.

## 4. The rest of the repository

- [x] 4.1 Remove the greeting, the terminal interface and `mask eject`. No reference is left, and Fallow and cargo-shear find nothing unused.
- [x] 4.2 Allow the new crates only where they belong, in `deny.toml`. `cargo deny check` passes.
- [x] 4.3 Install what the speech crates need, in `mise.toml` and CI. The workflows pass.
- [x] 4.4 Describe the app in README.md and AGENTS.md.
