# Proposal

## Why

Typing interrupts a thought, and a plain recording cannot be searched. The app should take down what someone says while they say it, and let them find it again by its words.

## What Changes

- Press one button and speak. A note opens at once, and on the desktop the words appear while they are spoken.
- When the recording stops, a second model of another family transcribes it again. Its text replaces the live one, unless the person has already edited it.
- Words on which the two models disagree are marked, with the other reading one click away.
- Play a recording, see its waveform, and click a word to hear it. A note can hold several recordings, and existing audio files can be added.
- Notes work as in Apple Notes: folders, pinning, a list grouped by date, a search over everything said and written, and headings, bold, italics and lists.
- Rewrite a note: tidy it up without any model, or let a language model on the same computer make it more formal, more casual, structured, or a list of tasks. One of these can run after every recording.
- **BREAKING**: greeting by name, the example of the template, is gone from the app, the CLI and the terminal interface.

## Left out

- Transcribing in the browser. The web app records, plays, edits and searches, and says that transcribing needs the desktop app.
- Pictures, tables and other attachments than sound, and importing from Apple Notes.
- Synchronising between devices, and telling speakers apart.
- Shipping a language model. The app uses one that is already running, such as Ollama.

## Question

Can both models run on an ordinary computer without a graphics card, the first fast enough to keep up with speech, and does comparing them point at real mistakes instead of at punctuation?

## Capabilities

- New: `recording`, taking down sound and playing it back.
- New: `transcription`, turning it into text twice, and comparing the results.
- New: `notes`, keeping, organising and finding what was said and written.
- New: `rewriting`, changing how a note reads without losing what was said.
- Changed: `greeting`, removed.
