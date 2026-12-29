# Proposal

## Why

A note with several recordings shows them all at the top, away from the headings they belong to, and their words end up loose in the text. Apple Notes keeps each recording where it was made. The first days of use showed that this matters more than expected.

## What Changes

- A recording is a card in the text, at the cursor, under the heading where someone was writing. It can be moved like any other paragraph.
- The card shows a summary if there is one, and otherwise what was said. Opened, it shows every word, as before. **BREAKING**: what was said is no longer also written into the text. "Add as text" does that when someone wants to edit it.
- Recordings can be named and summarised. Their sound can be deleted while the words stay.
- Everything below a heading can be folded away, and stays so.
- A note can be exported as Markdown, with the summaries or with everything that was said in place of the cards. The sound files can come along, named in comments.
- The Record button says where it records, and lets people choose: into this note, or into a new one.
- Folders can be made in the sidebar, and stay until someone deletes them. **BREAKING**: they no longer vanish with their last note.
- The sidebar can be hidden.
- The menu on a Mac says "Audio Noter" instead of "app-desktop".

Existing notes are converted when they are opened: a recording takes the place of its words, or stays at the top if those were edited.

## Left out

- Joining the two lists of speech models in the settings, showing where notes, recordings and models are stored, and adding other models. This is a change of its own.
- Editing the words within a card, and writing a summary by hand.
- Summaries without a language model. Without one, the card shows what was said.
- Renaming folders.

## Question

Can a card with buttons, a slider and a text field live inside the editor, in the middle of Markdown, without breaking undo, the cursor, or what is saved?

## Capabilities

- Changed: `recording`, where recordings are, what their cards show, their names, and deleting only the sound.
- Changed: `transcription`, which corrects the card instead of the text.
- Changed: `notes`, folding, folders that stay, and hiding the sidebar.
- Changed: `rewriting`, summaries, and what happens after each recording.
- New: `exporting`, taking a note out of the app as Markdown.
