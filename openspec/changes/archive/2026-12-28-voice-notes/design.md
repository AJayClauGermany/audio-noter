# Design

## Approach

- **`crates/core`** compares two transcripts (`Transcript::compare`), brings the better one into a note (`correct`), searches and groups notes, tidies text, and writes prompts for language models. It works on text alone, so the web app has all of it.
- **`crates/voice`** is new: microphone, recordings as WAV files, downloads and speech models. Only the desktop app uses it. A thread of its own transcribes while another records, so that a slow model never costs sound.
- **The platform** gets three services: `Recorder`, `Recordings` and `Transcriber`. In the browser, the first two use Web Audio and the private files of the website. The third has no models there, which is how the frontend knows that it cannot transcribe.
- **The frontend** keeps the notes, as Markdown with their recordings, and saves them through `KeyValueStore`. A recording is transcribed again in a queue, one after another. Language models are reached through `HttpClient`, with the protocol of OpenAI, which Ollama, LM Studio and llama.cpp all speak.

A note is changed by the second model like this: if the text of the first is still there, it is replaced. If someone edited it, the words are merged. Where both changed the same words, the person wins, and the app says how many corrections it left out.

## Tried

Measured on four processors without a graphics card.

- **Can both models run without a graphics card?** Yes. Parakeet needs 7.5 s of work for 16.4 s of speech, is at most 0.9 s behind, and shows the first words after 2.1 s. Cohere Nano then checks the 16.4 s in 1.1 s, and 16 minutes in 74 s with 0.9 GB of memory.
- **Do they still when the app itself is busy?** Barely: Parakeet needed 12.9 s, because its threads wait for the one that shares its processor. With one thread fewer it was 8.1 s. The live model now leaves a processor free. In the app, the text reached the note 2.7 s after the end instead of 6.7 s, and was checked after 5.5 s.
- **Does comparing point at real mistakes?** Yes. For "The quote from Kowalski", Parakeet heard "Kavalski", and Cohere got it right. In a minute about invented products, the only mark was "Cork" for "Quirk", where the second model was wrong. "4" and "four" were marked too, so small numbers now count as the same. "1450 euros" and "€1,450" still differ by a word.
- **Silence and noise?** Neither model invents text.
- **Other languages?** Parakeet only knows English, and writes nonsense for German. Nemotron wrote the same German recording without a mistake, but gets more English words wrong. The app now offers it first unless the system is in English.
- **Click a word to hear it, before the second model is done?** Parakeet gives no times for words while it streams, only for parts of words. These are now joined. The first attempt wrote "at8", because a space can be a part of its own.
- **Rewriting with a language model on the same computer?** Qwen 2.5 with 1.5 billion parameters took 4 to 10 s for a short note, without a graphics card, and did all six styles. When asked to be formal, it also invented a request for "alternative options". So a rewritten note is only a proposal.
- **The whole app, with speech played into its microphone.** Recording, live text, correction, marks and playback work on Linux with WebKit, and in Chromium without the models.

## Decisions

- **Two families of models.** Two models of one family make the same mistakes, so comparing them says little.
- **Marks in the recording, not in the note.** The note stays plain text that can be copied. The other reading is one click away, where it can also be heard.
- **Markdown, not the format of the editor.** The core can work with it, language models speak it, and notes outlive the editor.
- **No language model in the app.** It would add gigabytes for something optional. Tidying works without one.
- **A crate of its own for sound and speech**, because the core must work in browsers.
- **Component tests in a browser.** jsdom has no layout, which the editor needs.

None of these binds later changes in a way that the code does not show, so none is recorded in `docs/decisions`.

## Risks

- **macOS and Windows** were never tried, not even compiled, as CI only runs Linux. The libraries for sound and speech support both, as Handy uses them there.
- **Very long recordings** are transcribed at once. The longest one tried was 16 minutes. The recording is saved first, so nothing would be lost.
- **All notes are sent to the core for each search.** Thousands of long notes would make it slow, which `mask slow` would show.
- **Small language models** add things that nobody said, or leave some out. Nothing is replaced without asking, except after recordings if someone chose that, and what was said stays with the recording.

## Open questions

None
