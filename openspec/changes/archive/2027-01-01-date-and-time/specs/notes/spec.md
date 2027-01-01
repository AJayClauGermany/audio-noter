## ADDED Requirements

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
