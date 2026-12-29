## MODIFIED Requirements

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
