## MODIFIED Requirements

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

## ADDED Requirements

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
