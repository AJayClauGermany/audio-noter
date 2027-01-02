# recording Specification

## Purpose

Takes down sound with one action, keeps it with a note, and plays it back so that someone can check what was really said.

## Requirements

### Requirement: Record with one action

The app SHALL start to record as soon as someone asks for it, with a button or with Ctrl+Shift+Space (⌘+Shift+Space on a Mac). It SHALL use the open note, or a new one if none is open or if someone chose that. The button SHALL say which.

#### Scenario: No note is open

- **WHEN** someone presses Record in the list of notes
- **THEN** a new note opens, and shows how long it has been recording and how loud it is

#### Scenario: A note is open

- **WHEN** someone presses Record while a note is open that has one recording
- **THEN** the new recording is added to that note

#### Scenario: Always a new note

- **WHEN** someone chose "New note" next to the button, and presses Record while a note is open
- **THEN** a new note opens, and the recording is in there

### Requirement: Keep the sound

The app SHALL keep every recording that was not discarded, on this computer, until someone deletes it, its sound or its note.

#### Scenario: After a restart

- **WHEN** someone stops a recording and opens the app again
- **THEN** the recording can be played

#### Scenario: Discarded

- **WHEN** someone presses Discard while recording
- **THEN** nothing of it is kept

#### Scenario: Only the words are needed

- **WHEN** someone deletes only the sound of a recording
- **THEN** what was said stays where it is, and can no longer be played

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

### Requirement: Keep recordings where they were made

The app SHALL show each recording in the text, where someone was writing when it began, or at the end if they were not. Removing it from the text SHALL NOT delete it.

#### Scenario: Below a heading

- **WHEN** someone records while the cursor is in the last line below "To do", and "Ideas" follows
- **THEN** the recording is below "To do" and above "Ideas"

#### Scenario: Removed from the text

- **WHEN** someone selects all of a note and presses Backspace
- **THEN** its recordings are listed below the text, and can be put back

#### Scenario: A note from an earlier version

- **WHEN** someone opens a note that was made when recordings were above the text
- **THEN** each recording is where its words were, or at the top if someone had edited them

### Requirement: Show what a recording says

The app SHALL show the summary of a recording, or what was said if it has none, and whether it was checked. It SHALL show every word in the same place when someone opens it.

#### Scenario: With a summary

- **WHEN** a recording has a summary, and someone opens it
- **THEN** the summary and every word are shown

### Requirement: Name recordings

The app SHALL let people name each recording.

#### Scenario: A name

- **WHEN** someone names a recording "Call with Ada"
- **THEN** its card and its exported file have that name

### Requirement: Keep what was recorded if the app is closed

The app SHALL write a recording to disk while it is being made. If the app ends before the recording does, what was recorded until then SHALL be in the note the next time.

#### Scenario: The phone ends the app

- **WHEN** the app is ended after a minute of recording, and someone opens it again
- **THEN** the note has a recording of about a minute, which can be played

#### Scenario: Nothing was recorded yet

- **WHEN** the app is ended before the microphone began, and someone opens it again
- **THEN** the note has no recording

### Requirement: Say when the microphone paused

The app SHALL keep the screen on while it records, where the device allows that. If the device pauses the microphone, the app SHALL continue when it can, and say for how long nothing was recorded.

#### Scenario: Another app was in front

- **WHEN** someone uses another app on a phone for 30 seconds while recording, and comes back
- **THEN** the recording continues, and the app says that 30 seconds are missing
