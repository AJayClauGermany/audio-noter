## ADDED Requirements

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
