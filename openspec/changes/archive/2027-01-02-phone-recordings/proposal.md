# Proposal

## Why

An idea has to be noted within seconds, where it comes, which is rarely at the computer. The web app already records without a connection, but on a phone a recording is easily lost: it is only saved at the end, and a phone ends apps whenever it likes. There is also no way to get it to the computer that can transcribe it.

## What Changes

- The web app writes a recording down while it is being made. If the phone closes the app, what was said until then is in the note the next time.
- The screen stays on while recording, and the app says so if the phone stopped the microphone for a while.
- "Send" hands a note, with its text and sound, to the phone's own menu for sharing: AirDrop, messages, mail and others.
- "Bring in files" on the computer makes notes of them again, and of any other sound file, such as voice memos. They are transcribed like any recording.
- README.md says how to put the web app on a phone.

## Left out

- Synchronising by itself. That needs a server or an account.
- Recording while the phone is locked or another app is in front. Phones do not let web apps do that.
- Transcribing on the phone, which is a change of its own.

## Question

Can a browser write sound to disk as it arrives, in a way that also works on iPhones, and can it be used after the app was killed in the middle?

## Capabilities

- Changed: `recording`, keeping what was recorded until the app was closed.
- Changed: `exporting`, sending a note to another device and bringing it in there.
