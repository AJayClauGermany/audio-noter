# Proposal

## Why

The web app only records. On a phone, someone may want to read or search what they said before they are back at the computer. The models of the desktop app are far too large for that, but there are small ones.

## What Changes

- The web app can transcribe recordings with Whisper, in the browser, after the recording has ended.
- Two sizes to choose from, 80 or 44 MB. Neither is suggested, and nothing is downloaded until someone asks for it.
- The desktop app keeps its own models. It transcribes again what comes from a phone.

## Left out

- Words while someone speaks. Phones are too slow for that.
- Using the graphics card of a phone. The library for that is twice as large.
- Choosing a language. The model uses that of the device.

## Question

Are models that a phone can hold fast and accurate enough to be useful, without sending sound anywhere?

## Capabilities

- Changed: `transcription`, also in the browser.
