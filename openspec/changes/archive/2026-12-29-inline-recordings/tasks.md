# Tasks

Component tests are in `web/src/lib/notes/Notes.test.ts` and `web/src/lib/recording/recording.test.ts`, the contract is `web/src/lib/platform/contract.ts`.

## 1. Logic

- [x] 1.1 Give recordings of older notes a line in the text, and write notes with text in place of the lines. Unit tests in `contents.rs`, and a component test that opens an older note.
- [x] 1.2 Names for files that every system accepts. Unit tests in `file_name.rs`.
- [x] 1.3 Search, previews and prompts with what recordings say. Unit tests in `notes.rs` and `rewriting.rs`.

## 2. Platforms

- [x] 2.1 Save exports, with or without sound, and never replace a file. Unit tests in `export.rs`, and the contract in the browser and in the desktop app.
- [x] 2.2 Name the menu of a Mac. A unit test in `menu.rs` for the names. Nobody has seen it on a Mac yet.

## 3. The app

- [x] 3.1 Recordings in the text: at the cursor, with their summary or words, corrected, named, without sound, removed and put back. Component tests.
- [x] 3.2 Fold headings, also after a restart. Component test.
- [x] 3.3 Export with summaries or everything, and comments for the sound. Component test.
- [x] 3.4 Record into this note or a new one. Component test.
- [x] 3.5 Make, keep and delete folders, and hide them. Component tests.
- [x] 3.6 Look at all of it, on desktop and phone, in light and dark. A script clicked through it, see the design.

## 4. The rest of the repository

- [x] 4.1 Describe it in README.md and AGENTS.md.
