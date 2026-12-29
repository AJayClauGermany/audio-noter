---
id: DATA-002
title: Recordings are lines in the Markdown of a note
domain: data
rules: false
---

## Context

A recording belongs somewhere in a note: below a heading, between two paragraphs. The body of a note is Markdown, because the core works with it, language models speak it, and notes outlive the editor. Markdown has nothing for a recording.

## Decision

A recording is a paragraph of its own, `![](recording:<id>)`. Everything else about it, such as its name, its words and its summary, is next to the body and not in it. The core reads and writes this line in `markdown.rs`, and the editor in `marker.ts`.

Only `place` and `write_out` in `contents.rs` turn recordings into lines, and lines into text. Whatever takes a note out of the app, or hands it to a language model, uses `write_out`.

## Instead of

- **Positions next to the text, such as "after the third paragraph".** Every change to the text, by a person or a language model, would have to move them.
- **The words themselves in the body, as before.** The place of a recording was then a guess, and lost once someone edited the words. Two copies of the words also had to be kept the same.
- **The format of the editor.** It has places for anything, but only that editor can read it.

## Consequences

- Moving, cutting and undoing a recording is what the editor does with any paragraph.
- A line without a recording can be left behind, when the app is closed while it records. It is removed when the note is loaded.
- Another program that opens a stored body shows a broken picture. People get notes through the export, which has none of these lines.

## Enforced by

- `web/src/lib/platform/contract.ts` checks on every platform that a line that TypeScript writes is found by the core.
