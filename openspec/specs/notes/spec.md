# notes Specification

## Purpose

Keeps what was said and written as notes, in an order that people know from other apps, and finds them again by any word in them.

## Requirements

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

The app SHALL let people make folders, move a note to one, and list only the notes of a folder. A folder SHALL exist until someone deletes it, which SHALL NOT delete its notes. The list of folders can be hidden.

#### Scenario: A new folder

- **WHEN** someone moves a note to the new folder "Ideas"
- **THEN** "Ideas" is listed with one note

#### Scenario: The last note leaves

- **WHEN** someone moves the only note in "Ideas" elsewhere
- **THEN** "Ideas" is still listed, without notes

#### Scenario: An empty folder

- **WHEN** someone makes the folder "Garden" next to the notes, and opens the app again
- **THEN** "Garden" is listed without notes

#### Scenario: Deleted

- **WHEN** someone deletes the folder "Garden", which has a note
- **THEN** "Garden" is no longer listed, and the note is among all notes

#### Scenario: More room

- **WHEN** someone hides the folders
- **THEN** the list of notes takes their place, and has a button that shows them again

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

### Requirement: Fold away sections

The app SHALL let people hide what is below a heading, up to the next one of the same or a higher level, and remember it. It SHALL show a section again when someone writes in it.

#### Scenario: Folded

- **WHEN** someone folds "Pack", which is followed by "Book" at the same level, and opens the app again
- **THEN** what is below "Pack" is hidden, and what is below "Book" is not

### Requirement: Say where everything is

The desktop app SHALL show where notes, recordings and speech models are on this computer, and open these folders. The web app SHALL say that they are in the browser.

#### Scenario: Looking for a recording

- **WHEN** someone opens the settings and presses the button next to "Recordings"
- **THEN** the folder with the sound files opens

#### Scenario: In the browser

- **WHEN** someone opens the settings of the web app
- **THEN** it says that deleting the data of the website also deletes notes and recordings

### Requirement: Write down the date and time

The app SHALL write today's date or the current time where someone is writing, with a button or with the keys of spreadsheets: Ctrl or ⌘ with `;` for the date, and with Shift as well for the time. Both SHALL look as is usual in the person's language, and SHALL stay as they were written.

#### Scenario: The date

- **WHEN** someone in the United States writes "Date: " on 1 January 2027 and presses Ctrl or ⌘ with `;`
- **THEN** the note says "Date: Jan 1, 2027"

#### Scenario: The time

- **WHEN** someone in Germany writes "Start: " at five past two in the afternoon and presses the button "Time"
- **THEN** the note says "Start: 14:05"

#### Scenario: A language that writes the day first, with a full stop

- **WHEN** someone in Denmark starts a line with the date, and opens the app again
- **THEN** the line is still a date, and not a numbered list

#### Scenario: Nobody has clicked into the note

- **WHEN** someone opens a note and presses the button "Date"
- **THEN** the date is at the end of the note
