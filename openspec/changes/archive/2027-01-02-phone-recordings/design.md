# Design

## Approach

- **Core.** `Tape` takes sound of any rate in pieces. It returns the bytes to append to a WAV file, and knows the header, the length and the waveform so far. `app-voice` and the browser both record with it. `read_in` is the way back from `write_out`: comments that name sound files become lines for recordings again.
- **Recorder in the browser.** The audio thread hands on pieces of 50 ms. `SoundFile` passes them through the tape and to a worker, which appends them to the file every half second. The header says that the file is empty until the recording ends. Nothing of the sound stays in memory.
- **Recovery.** The note is saved as soon as its recording begins, with the line for it. When the app opens and finds a line without a recording, it asks `Recordings.recover`, which reads the file, corrects its header and returns length and waveform. The line goes only if there is no file, or nothing in it. This works on the desktop too.
- **While recording.** The browser is asked to keep the screen on, and the microphone continues when the app is visible again. If two pieces are more than two seconds apart, the app says for how long nothing was heard.
- **Send.** `Exporter.share` hands over files with the menu of the system. It is null on the desktop, where `save` is enough. What is sent is the note as Markdown, without what was said, because the computer transcribes it better.
- **Bring in files.** Each text becomes a note, with the sounds that it names. Each other sound becomes a note of its own. Both then go through the same steps as a new recording.

## Tried

- **Can a browser write while it records?** Built the worker, and recorded with the microphone that Chromium simulates. Then crashed the page after seven seconds. The next start showed a recording of 7048 ms, which could be played.
- **Does the sound depend on how it is cut into pieces?** Converted tones in one piece and in many. The results were the same, because the tape keeps what it still needs of the previous piece. This is now a test.
- **Does a note survive the trip?** Recorded with the real recorder in one browser, caught what it shared, emptied the storage and brought the files in. Text, place and sound were the same. This is now a test.
- **Not tried:** an iPhone. Safari has had everything this needs since iOS 16.4, according to its documentation.

## Decisions

- **A worker writes, not `createWritable`.** That came to Safari only in version 26, and keeps nothing if the page ends before it is closed.
- **WAV, not a compressed format.** A WAV file that breaks off can be completed, and the models read it directly. An hour takes 115 MB, which a phone has.
- **Files, not a format of our own.** Each part can be used without this app, and the same button takes voice memos.
- **Recordings without a name get the date and time when they are sent.** Otherwise each would be `Recording.wav`, and replace or confuse the others where downloads go.
- **No words are sent.** Otherwise the computer would compare its text with a worse one.

## Risks

- iPhones may refuse to share many or long files. The app then says why, and "Export" still downloads them.
- Someone can close the app or lock the phone while recording. The app says so, but cannot prevent it.
- The browser may delete what a website keeps if the phone runs out of space. The app asks it not to. Apps on the home screen are safe from Safari's limit of seven days.

## Open questions

None
