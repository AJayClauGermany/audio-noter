## MODIFIED Requirements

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

## ADDED Requirements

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
