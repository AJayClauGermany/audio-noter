# recording Specification

## Purpose

Takes down sound with one action, keeps it with a note, and plays it back so that someone can check what was really said.

## ADDED Requirements

### Requirement: Record with one action

The app SHALL start to record as soon as someone asks for it, with a button or with Ctrl+Shift+Space (⌘+Shift+Space on a Mac). It SHALL use the open note, or a new one if none is open.

#### Scenario: No note is open

- **WHEN** someone presses Record in the list of notes
- **THEN** a new note opens, and shows how long it has been recording and how loud it is

#### Scenario: A note is open

- **WHEN** someone presses the microphone in a note that has one recording
- **THEN** the new recording is added to that note

### Requirement: Keep the sound

The app SHALL keep every recording that was not discarded, on this computer, until someone removes it or its note.

#### Scenario: After a restart

- **WHEN** someone stops a recording and opens the app again
- **THEN** the recording can be played

#### Scenario: Discarded

- **WHEN** someone presses Discard while recording
- **THEN** nothing of it is kept

### Requirement: Say why nothing can be recorded

The app SHALL say what is wrong if the microphone is missing or may not be used.

#### Scenario: Not allowed

- **WHEN** the system does not let the app use the microphone, and someone presses Record
- **THEN** the app says that it may not use the microphone, and nothing is recorded

### Requirement: Play what was said

The app SHALL play a recording, show its loudness over time, and start from any word or place that someone picks.

#### Scenario: From a word

- **WHEN** someone clicks a word in what was said
- **THEN** the recording plays from that word

### Requirement: Add existing sound

The app SHALL add a sound file to a note as if it had been recorded there.

#### Scenario: A voice message

- **WHEN** someone adds an audio file to a note, and a model for checking is installed
- **THEN** it can be played, and is transcribed
