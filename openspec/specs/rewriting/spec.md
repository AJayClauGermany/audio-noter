# rewriting Specification

## Purpose

Changes how a note reads, because people speak differently than they write, without losing what was said.

## Requirements

### Requirement: Tidy without a model

The app SHALL remove hesitations such as "um", and short words said twice by accident, from a note without a language model, and change nothing else.

#### Scenario: Hesitating

- **WHEN** someone tidies "Um, we need the the lemons"
- **THEN** the result is "We need the lemons"

### Requirement: Rewrite with a local model

The app SHALL let a language model at an address of the person's choice summarise a note, polish it, make it more formal or more casual, structure it, or list its tasks. What was said in its recordings SHALL count as part of the note.

#### Scenario: More formal

- **WHEN** someone asks to make "Hey, can you send me that thing" more formal
- **THEN** the app shows the answer of the model as a proposal

#### Scenario: No model answers

- **WHEN** nothing answers at the address
- **THEN** the app says so, and how to change the address

### Requirement: Replace only when asked

The app SHALL show a rewritten text before it changes the note, and let people replace the note, add to it, or do neither. What was said SHALL stay with the recording.

#### Scenario: Not convinced

- **WHEN** someone closes the proposal
- **THEN** the note is as before

### Requirement: Rewrite after each recording

The app SHALL fill the summary of each new recording in one of the ways to rewrite if someone chose that in the settings. It SHALL NOT do so by default.

#### Scenario: Tidied by itself

- **WHEN** someone chose "Tidy up", and says "Um, four lemons"
- **THEN** the recording shows "Four lemons" once it has been checked, and "Um, four lemons" when opened

### Requirement: Summarise a recording

The app SHALL let a language model summarise a single recording when someone asks for it, and remove that summary again.

#### Scenario: A long call

- **WHEN** someone asks for a summary of a recording
- **THEN** its card shows the summary, and every word when opened
