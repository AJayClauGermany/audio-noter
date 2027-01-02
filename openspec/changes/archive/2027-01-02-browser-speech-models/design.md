# Design

## Approach

- **Models.** `platform/web/models.ts` lists two sizes of Whisper as ONNX files on Hugging Face, each with its version, size and checksum. Downloading puts them into a cache of the browser, file by file, and refuses what does not match.
- **Running.** A worker runs them with Transformers.js on one processor. It lives as long as one recording takes, so that the phone gets the memory back. It reads the model from the cache only, and the program that runs it from the app itself.
- **Long recordings.** `app-core` cuts them into parts of at most half a minute, at the quietest moment, so that an hour needs no more memory than a minute. It leaves out parts where nobody can be heard, and joins parts of words.
- **Choice.** The settings list the models. Nothing suggests them, because the app is complete without. The first that someone downloads is used.
- **Offline.** The service worker does not fetch the program for the models (15 MB) with the rest of the app. Each download ends by running the model once. This shows whether the device can, and the service worker keeps the program from then on, also in later versions.

## Tried

- **Are they fast enough?** In Chromium, on one processor of a server, a minute of speech took Whisper Tiny 15 seconds and Base 26, both with loading. Phones were not tried.
- **Are they good enough?** Both wrote down a short, slow speech without a mistake. In a minute of a fast talk, Base got about 6 in 100 words wrong, and Tiny 23. Base is good enough to read, and Tiny only to find a note again. So Base comes first in the list.
- **Other languages.** Without being told, Whisper took French for English and translated it. It now gets the language of the device.
- **Silence.** Both heard "Thank you" in it. Such parts are now left out, and so are words after the end of the sound.
- **Nothing from elsewhere.** The library wanted to fetch its program from a public server for scripts. This appeared because requests from the worker are refused. Afterwards it worked without a connection, also after a restart.

## Decisions

- **Whisper, not Moonshine.** Moonshine is half the size, but only knows English and does not say when a word was spoken.
- **One processor, no graphics card.** Several need headers that GitHub Pages does not send. The graphics card needs a program of twice the size.
- **The desktop app does not offer them.** Its models are far better.

## Risks

- A phone with little memory may end the app while the model runs. The recording is on disk by then, and the app tries again when it opens. If it ended twice, it only tries when asked to, so that recording always works.
- Hugging Face may remove a version. The download then fails and says so. What is there already keeps working.

## Open questions

None
