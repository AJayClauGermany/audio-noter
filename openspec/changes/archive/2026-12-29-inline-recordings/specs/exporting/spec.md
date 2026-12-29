# exporting Specification

## Purpose

Takes a note out of the app as a file that any other program can read.

## ADDED Requirements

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
