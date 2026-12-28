# transcription Specification

## Purpose

Turns speech into text twice, on this computer: at once, so that people see that they are heard, and again with another model, so that the text is right.

## ADDED Requirements

### Requirement: Show words while they are spoken

The desktop app SHALL show the words of a recording while it is being made, if a live model is installed. Recording SHALL go on if that model fails or cannot keep up.

#### Scenario: Speaking

- **WHEN** someone says "Remind me to call the dentist" while recording
- **THEN** these words appear before the recording is stopped

#### Scenario: No live model

- **WHEN** no live model is installed, and someone records
- **THEN** the app says that the text follows after the recording

### Requirement: Check with a second model

The app SHALL transcribe each recording again with the checking model once it has ended. The text of that model SHALL replace the live text in the note.

#### Scenario: A misheard number

- **WHEN** the live model heard "tomorrow at ate" and the checking model "tomorrow at 8"
- **THEN** the note says "tomorrow at 8"

#### Scenario: No checking model

- **WHEN** no checking model is installed, and the live model heard something
- **THEN** the note keeps the live text

### Requirement: Never undo what someone wrote

The app SHALL leave words alone that someone changed or added after they were transcribed, and say how many corrections it left out because of that.

#### Scenario: Edited while the second model listens

- **WHEN** someone types "Thanks!" into the note before the check has ended
- **THEN** the corrections appear in the rest of the note, and "Thanks!" stays

### Requirement: Mark disagreements

The app SHALL mark the words on which both models disagree, and let someone pick either reading. Differences in capitals, punctuation, filler words, or numbers up to twelve as words or digits are not disagreements.

#### Scenario: Two readings

- **WHEN** one model heard "for lemons" and the other "four lemons"
- **THEN** "four" is marked, and picking "for" changes it in the note

#### Scenario: Written differently

- **WHEN** one model heard "Four lemons" and the other "um, 4 lemons."
- **THEN** nothing is marked

### Requirement: Transcribe on this computer

The app SHALL NOT send sound or text to another computer to transcribe it. It SHALL ask before downloading a model, say how large it is, and refuse one that arrived damaged.

#### Scenario: First start

- **WHEN** someone opens the desktop app and has no models
- **THEN** the app offers to download them and says how large they are, and recording works without them

#### Scenario: Another language

- **WHEN** the system of the person is in German
- **THEN** the app offers a live model that understands German

#### Scenario: In the browser

- **WHEN** someone uses the web app
- **THEN** it records, and says that transcribing needs the desktop app
