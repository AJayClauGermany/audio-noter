# Design

## Approach

- **`crates/core`** knows the line in the Markdown that stands for a recording. `place` gives recordings of older notes such a line, and `write_out` puts text in place of the lines, for the export and for language models. `correct` is gone, because the words are no longer in the text.
- **`crates/voice`** writes exported files to the downloads. **`crates/desktop`** names the menu on a Mac.
- **The platform** gets a service, `Exporter`. The browser downloads each file.
- **The frontend** shows each line as a card, in the editor. The line is written when a recording starts, so that it stays where it was made while the person goes on writing. The words, the name and the summary are in the note, next to its text.
- **Folding** only hides. The text stays whole, and the note keeps which headings are folded.

A card that is removed from the text is shown below it, and can be put back. Its sound and words are only deleted by the actions that say so.

## Tried

- **Can a card with buttons, a slider and a text field live in the editor?** Yes. A script clicked through the app in Chromium: naming, playing from the slider, menus, dialogs, picking a reading and selecting words all work within the text. The editor must be told to leave clicks and keys in the card alone.
- **Does undo still work?** Yes. After deleting everything and undoing it, the exported note was the same, letter by letter.
- **Is a card easily deleted by accident?** It was: one Backspace at the start of the paragraph below removed it. The first one now selects it, and only the second removes it.
- **Writing while it records?** Words typed above the card stayed when the recording was discarded, and the card went.
- **Do old notes survive?** Yes. A recording whose words were untouched took their place. Where they were edited, both stay.
- **The menu of a Mac** could not be tried, because there was none. The name in it comes from the program that runs, which is `app-desktop` during development. The code that renames it is compiled and tested on Linux.

## Decisions

- **A line of Markdown stands for a recording.** See [DATA-002](../../../../docs/decisions/DATA-002-recordings-are-lines-in-the-markdown-of-a-note.md).
- **Cards are only between paragraphs**, not in lists or quotes. A card inside a list would need a form of Markdown that others read differently.
- **What was said is not also in the text.** Two copies can contradict each other. "Add as text below" makes one on purpose.
- **"What new recordings show" fills the summary**, instead of changing the text. It cannot overwrite what someone wrote.
- **Record uses the open note unless someone chose otherwise.** The specification always said so, and the button did not.
- **Folders stay until someone deletes them.** A folder that was just made would otherwise vanish at once.
- **Exports go to the downloads, and never replace a file.** A dialog to choose the place would be another plugin, for one more click each time.

## Risks

- **macOS**: the menu, and the export, were only run on Linux.
- **Small language models** can leave out what matters in a summary, or add to it. Every word stays one click away.
- **Going back to an older version of the app** shows broken pictures in place of the cards. Nothing is lost.

## Open questions

None
