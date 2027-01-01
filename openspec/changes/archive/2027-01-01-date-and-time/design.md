# Design

## Approach

Only the frontend changes. `stamps.ts` in `web/src/lib/notes` writes the date or the time into the editor as ordinary text, and is an extension of the editor for the keys. The buttons in `FormatBar` call the same functions. The browser knows the language, the time zone and the clock, on the desktop as well, so the core is not involved.

## Tried

- **Does a date survive being saved as Markdown?** Not in 13 of the languages that Chromium knows. "1. jan. 2027" came back as a numbered list with one item. A space that does not break, after the day, did not help: the editor reads any space as the start of a list. Digits without spaces, "1.1.2027", did. With that, the first and the 28th of every month came back unchanged in every language that the browser knows by a code of two letters.
- **Do the keys work on other keyboards?** On German ones, `;` itself needs Shift, and a Mac does not say which character was meant. So the full stop does the same there, as in the German Excel. Tried with the events of US and German keyboards, and with ⌘ in a browser that says it is a Mac.
- **What happens to a recording that is selected?** Typing replaces it. The date goes below it instead, since a button should not take anything away.
- **Is there room on a phone?** Yes, in screenshots at the width of a Pixel 7.

## Decisions

- **The medium format of the language**, "Jan 1, 2027". The short one, as in spreadsheets, leaves open whether 2/3/2027 is in February or March. 2027-01-01 would be the same everywhere, but is not how most people write.
- **Ordinary text, not a field.** It can be edited, searched and exported like anything else.
- **Without a cursor, the button writes at the end**, as recordings do. Otherwise, the date would be glued to the title.
- **No key for both at once.** Pressing one after the other does it.

None of these binds later changes, so none is recorded in `docs/decisions`.

## Risks

- **A browser or an operating system could keep these keys for itself.** This was not tried on a real Mac. The buttons would still work.

## Open questions

None
