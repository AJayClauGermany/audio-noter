## MODIFIED Requirements

### Requirement: Organise in folders

The app SHALL let people make folders, move a note to one, and list only the notes of a folder. A folder SHALL exist until someone deletes it, which SHALL NOT delete its notes. The list of folders can be hidden.

#### Scenario: A new folder

- **WHEN** someone moves a note to the new folder "Ideas"
- **THEN** "Ideas" is listed with one note

#### Scenario: The last note leaves

- **WHEN** someone moves the only note in "Ideas" elsewhere
- **THEN** "Ideas" is still listed, without notes

#### Scenario: An empty folder

- **WHEN** someone makes the folder "Garden" next to the notes, and opens the app again
- **THEN** "Garden" is listed without notes

#### Scenario: Deleted

- **WHEN** someone deletes the folder "Garden", which has a note
- **THEN** "Garden" is no longer listed, and the note is among all notes

#### Scenario: More room

- **WHEN** someone hides the folders
- **THEN** the list of notes takes their place, and has a button that shows them again

## ADDED Requirements

### Requirement: Fold away sections

The app SHALL let people hide what is below a heading, up to the next one of the same or a higher level, and remember it. It SHALL show a section again when someone writes in it.

#### Scenario: Folded

- **WHEN** someone folds "Pack", which is followed by "Book" at the same level, and opens the app again
- **THEN** what is below "Pack" is hidden, and what is below "Book" is not
