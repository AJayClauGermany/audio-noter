# exporting Specification

## Purpose

Takes a note out of the app as a file that any other program can read.

## Requirements

### Requirement: Export as Markdown

The app SHALL write a note as Markdown, with text in place of its recordings: their summaries, or everything that was said. It SHALL show the result first, and let people copy it or save it. It SHALL NOT replace a file.

#### Scenario: Summaries

- **WHEN** someone exports a note with "Summaries", and one of its two recordings has a summary
- **THEN** the text has that summary, and everything that was said in the other, each where the recording was

#### Scenario: The same name again

- **WHEN** someone saves the note "Trip" twice
- **THEN** there are two files

### Requirement: Export the sound

The app SHALL save the sound files next to the text if someone wants that, and say in a comment in the text which file belongs where.

#### Scenario: With sound

- **WHEN** someone exports a note with the recording "Call with Ada" and its sound
- **THEN** a comment before its text names "Call with Ada.wav", which is next to the text

#### Scenario: The sound is gone

- **WHEN** the sound file of a recording was removed from the computer
- **THEN** the app says which one is missing, and saves nothing

### Requirement: Send to another device

The app SHALL hand a note and its sound files to the menu for sharing that the system has, where browsers offer one. Every sound file SHALL have a name that tells it apart from those of other notes.

#### Scenario: From an iPhone to a Mac

- **WHEN** someone presses Send in a note with one recording, and chooses AirDrop
- **THEN** the computer receives the text and the sound file

#### Scenario: Changed their mind

- **WHEN** someone closes that menu
- **THEN** nothing is sent, and nothing is reported as a problem

### Requirement: Bring in files

The app SHALL make a note of each Markdown or text file that someone brings in, with the sounds that it names where they were, and a note of each other sound file. It SHALL treat those sounds like new recordings.

#### Scenario: A note that was sent

- **WHEN** someone brings in the text and the sound file of a note, and a model for checking is installed
- **THEN** there is a note with that text, the recording is where it was, and it is transcribed

#### Scenario: A voice memo

- **WHEN** someone brings in a sound file that no text names
- **THEN** there is a new note with that recording

#### Scenario: Not a sound

- **WHEN** one of several files cannot be read
- **THEN** the app names it, and brings in the others
