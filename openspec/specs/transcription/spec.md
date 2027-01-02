# transcription Specification

## Purpose

Turns speech into text twice, on this computer: at once, so that people see that they are heard, and again with another model, so that the text is right.

## Requirements

### Requirement: Show words while they are spoken

The desktop app SHALL show the words of a recording while it is being made, if a live model is installed. Recording SHALL go on if that model fails or cannot keep up.

#### Scenario: Speaking

- **WHEN** someone says "Remind me to call the dentist" while recording
- **THEN** these words appear before the recording is stopped

#### Scenario: No live model

- **WHEN** no live model is installed, and someone records
- **THEN** the app says that the text follows after the recording

### Requirement: Check with a second model

The app SHALL transcribe each recording again with the checking model once it has ended. The text of that model SHALL replace the live text of the recording.

#### Scenario: A misheard number

- **WHEN** the live model heard "tomorrow at ate" and the checking model "tomorrow at 8"
- **THEN** the recording says "tomorrow at 8"

#### Scenario: No checking model

- **WHEN** no checking model is installed, and the live model heard something
- **THEN** the recording keeps the live text

### Requirement: Never undo what someone wrote

The app SHALL NOT change the text of a note when it transcribes or checks a recording.

#### Scenario: Edited while the second model listens

- **WHEN** someone types "Thanks!" into the note before the check has ended
- **THEN** the recording is corrected, and "Thanks!" stays

### Requirement: Mark disagreements

The app SHALL mark the words on which both models disagree, and let someone pick either reading. Differences in capitals, punctuation, filler words, or numbers up to twelve as words or digits are not disagreements.

#### Scenario: Two readings

- **WHEN** one model heard "for lemons" and the other "four lemons"
- **THEN** "four" is marked, and picking "for" changes it in the recording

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

- **WHEN** someone uses the web app for the first time
- **THEN** it records without suggesting a model, and says that only the sound is kept

### Requirement: Choose speech models

The app SHALL use two recommended models unless someone chooses others, and say in a sentence what each does. It SHALL let people choose any model that can do it for writing along, and any model for checking, or none. It SHALL say so if both come from the same maker.

#### Scenario: Nothing to choose

- **WHEN** someone opens the settings for the first time
- **THEN** the app names the model that writes along and the one that checks, without asking for a choice

#### Scenario: The same maker

- **WHEN** someone chooses Parakeet for while they speak and Nemotron for when they stop
- **THEN** the app uses them, and says that they tend to make the same mistakes

#### Scenario: One model for both

- **WHEN** someone chose Parakeet for both, and records again while the last recording is being checked
- **THEN** the words appear, and the last recording is checked

#### Scenario: Back to the recommended ones

- **WHEN** someone chose other models and presses "Use the recommended models"
- **THEN** the recommended models are used again

### Requirement: Small models in the browser

The web app SHALL let people download a small model in the settings, and transcribe each recording with it once it has ended, also without a connection. It SHALL use the language of the device.

#### Scenario: On the train

- **WHEN** someone downloaded a model, and records without a connection
- **THEN** the text appears after the recording has ended

#### Scenario: Recorded before

- **WHEN** someone downloads their first model, and opens the app again
- **THEN** the recordings from before are transcribed as well

#### Scenario: Nobody spoke

- **WHEN** a recording is silent
- **THEN** it has no text
