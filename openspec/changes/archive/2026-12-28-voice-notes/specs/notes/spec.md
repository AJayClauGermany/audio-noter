# notes Specification

## Purpose

Keeps what was said and written as notes, in an order that people know from other apps, and finds them again by any word in them.

## ADDED Requirements

### Requirement: Find by what was said

The app SHALL find the notes that contain every word of a search, in their text or in what was said in their recordings, whatever the capitals. It SHALL show where.

#### Scenario: Only said, not written

- **WHEN** someone said "Kowalski" in a recording, removed it from the text, and searches for "kowalski"
- **THEN** the note is found, and the words around "Kowalski" are shown

#### Scenario: Nothing found

- **WHEN** no note contains the words
- **THEN** the app says so

### Requirement: List the latest first

The app SHALL list notes by when they last changed, the latest first, in groups such as "Today" and "Previous 7 Days". Pinned notes SHALL come before all others.

#### Scenario: Pinned

- **WHEN** someone pins a note from last month
- **THEN** it is listed above the notes of today

### Requirement: Organise in folders

The app SHALL let people move a note to a folder, and list only the notes of a folder. A folder SHALL exist for as long as a note is in it.

#### Scenario: A new folder

- **WHEN** someone moves a note to the new folder "Ideas"
- **THEN** "Ideas" is listed with one note

#### Scenario: The last note leaves

- **WHEN** someone moves the only note in "Ideas" elsewhere
- **THEN** "Ideas" is no longer listed

### Requirement: Save without asking

The app SHALL save every change by itself, and say so if that failed.

#### Scenario: After a restart

- **WHEN** someone writes "Lemons" and opens the app again a moment later
- **THEN** the note says "Lemons"

#### Scenario: No space left

- **WHEN** a change cannot be saved
- **THEN** the app says that changes are not being saved, until they are

### Requirement: Format simply

The app SHALL offer headings, bold, italics, bulleted and numbered lists, and lists to check off.

#### Scenario: A heading

- **WHEN** someone types "# Shopping" at the start of a line
- **THEN** "Shopping" becomes a heading
