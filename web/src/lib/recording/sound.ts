import { Effect, Schema } from "effect";

import { newRecording, now } from "../notes/note.ts";
import { Recordings, SAMPLE_RATE } from "../platform/recordings.ts";

/** The file is not sound, or of a kind that is not supported here. */
export class UnknownSound extends Schema.TaggedError<
  UnknownSound,
  { readonly brand: unique symbol }
>()("UnknownSound", { file: Schema.String }) {}

/** Reads any sound file the web view understands, as one channel at `SAMPLE_RATE`. */
const decode = Effect.fn("decode")(function* (file: File) {
  const sound = yield* Effect.tryPromise({
    // A context converts what it decodes to its own sample rate.
    try: async () =>
      new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await file.arrayBuffer()),
    catch: () => new UnknownSound({ file: file.name }),
  });
  const samples = new Float32Array(sound.length);
  for (let channel = 0; channel < sound.numberOfChannels; channel += 1) {
    for (const [index, sample] of sound.getChannelData(channel).entries()) {
      samples[index] = (samples[index] ?? 0) + sample / sound.numberOfChannels;
    }
  }
  return samples;
});

/** Keeps the sound in a file as a recording with the name of that file. */
export const readSound = Effect.fn("readSound")(function* (file: File) {
  const id = crypto.randomUUID();
  const samples = yield* decode(file);
  const recording = yield* Recordings.use((recordings) => recordings.save(id, samples));
  // Some systems take apart letters like "ë" in names of files.
  const name = file.name.replace(/\.[^.]+$/u, "").normalize("NFC");
  return newRecording(id, recording, { name, addedAt: now() });
});
