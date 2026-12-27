import { Effect, Layer } from "effect";

import { type Recording, type RecordingError, Recordings, SAMPLE_RATE } from "../recordings.ts";
import { loadCore } from "./wasm.ts";
import { encodeWav, loudness, waveform } from "./wasm/app_wasm.js";

/** How many samples share one measurement of loudness: 30 milliseconds. */
const MOMENT = (SAMPLE_RATE * 30) / 1000;

const explain = (error: unknown): RecordingError =>
  error instanceof DOMException && error.name === "NotFoundError"
    ? { _tag: "RecordingMissing" }
    : { _tag: "RecordingUnusable", message: String(error) };

/** Works in the private file system that the browser gives this website. */
const inFolder = <A>(name: string, work: (folder: FileSystemDirectoryHandle) => Promise<A>) =>
  Effect.tryPromise({
    try: async () => {
      const root = await navigator.storage.getDirectory();
      const result = await work(await root.getDirectoryHandle("recordings", { create: true }));
      return result;
    },
    catch: explain,
  }).pipe(Effect.withSpan(`recordings.${name}`));

const describe = (samples: Float32Array): Recording => {
  const levels = new Uint8Array(Math.ceil(samples.length / MOMENT));
  for (let moment = 0; moment < levels.length; moment += 1) {
    levels[moment] = loudness(samples.subarray(moment * MOMENT, (moment + 1) * MOMENT));
  }
  return {
    durationMs: Math.floor((samples.length * 1000) / SAMPLE_RATE),
    waveform: [...waveform(levels)],
  };
};

const fileOf = (id: string) => `${id}.wav`;

const make = loadCore.pipe(
  Effect.as({
    save: (id: string, samples: Float32Array) =>
      inFolder("save", async (folder) => {
        const file = await folder.getFileHandle(fileOf(id), { create: true });
        const writable = await file.createWritable();
        await writable.write(new Uint8Array(encodeWav(samples)));
        await writable.close();
        return describe(samples);
      }),
    load: (id: string) =>
      inFolder("load", async (folder): Promise<Blob> => {
        const file = await folder.getFileHandle(fileOf(id));
        return file.getFile();
      }),
    remove: (id: string) =>
      inFolder("remove", (folder) => folder.removeEntry(fileOf(id))).pipe(
        Effect.catchTag("RecordingMissing", () => Effect.void),
      ),
  }),
);

/** Keeps recordings in the browser's private file system for this website. */
export const WebRecordings = Layer.effect(Recordings, make);
