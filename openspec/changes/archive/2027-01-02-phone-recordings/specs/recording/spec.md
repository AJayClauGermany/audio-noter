## ADDED Requirements

### Requirement: Keep what was recorded if the app is closed

The app SHALL write a recording to disk while it is being made. If the app ends before the recording does, what was recorded until then SHALL be in the note the next time.

#### Scenario: The phone ends the app

- **WHEN** the app is ended after a minute of recording, and someone opens it again
- **THEN** the note has a recording of about a minute, which can be played

#### Scenario: Nothing was recorded yet

- **WHEN** the app is ended before the microphone began, and someone opens it again
- **THEN** the note has no recording

### Requirement: Say when the microphone paused

The app SHALL keep the screen on while it records, where the device allows that. If the device pauses the microphone, the app SHALL continue when it can, and say for how long nothing was recorded.

#### Scenario: Another app was in front

- **WHEN** someone uses another app on a phone for 30 seconds while recording, and comes back
- **THEN** the recording continues, and the app says that 30 seconds are missing
