import { Effect, Layer } from "effect";

import { type Recording, type RecordingError, Recordings, SAMPLE_RATE } from "../recordings.ts";
import { change } from "./files.ts";
import { loadCore } from "./wasm.ts";
import { decodePcm, Tape } from "./wasm/app_wasm.js";

/** How much of a file is read at once: a minute, because a phone has little memory. */
const READ_SIZE = SAMPLE_RATE * 2 * 60;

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

/** What a tape says about everything that it heard. */
export const describe = (tape: Tape): Recording => ({
  durationMs: tape.durationMs(),
  waveform: [...tape.waveform()],
});

export const fileOf = (id: string) => `${id}.wav`;

const save = async (id: string, samples: Float32Array) => {
  const name = fileOf(id);
  const tape = new Tape(SAMPLE_RATE);
  const sound = new Uint8Array(tape.push(samples));
  const header = new Uint8Array(tape.header());
  await change({ _tag: "Write", name, at: 0, bytes: header });
  await change({ _tag: "Write", name, at: header.length, bytes: sound });
  await change({ _tag: "Close", name, length: header.length + sound.length });
  return describe(tape);
};

const recover = async (folder: FileSystemDirectoryHandle, id: string) => {
  const name = fileOf(id);
  const handle = await folder.getFileHandle(name);
  const file = await handle.getFile();
  const tape = new Tape(SAMPLE_RATE);
  const { length } = tape.header();
  let end = length;
  for (let from = length; from < file.size; from += READ_SIZE) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other, to need little memory
    const piece = await file.slice(from, from + READ_SIZE).arrayBuffer();
    end += tape.push(decodePcm(new Uint8Array(piece))).length;
  }
  // Only the header was wrong. Writing nothing else cannot lose anything.
  await change({ _tag: "Write", name, at: 0, bytes: new Uint8Array(tape.header()) });
  await change({ _tag: "Close", name, length: end });
  return describe(tape);
};

const make = loadCore.pipe(
  Effect.as({
    save: (id: string, samples: Float32Array) => inFolder("save", () => save(id, samples)),
    load: (id: string) =>
      inFolder("load", async (folder): Promise<Blob> => {
        const file = await folder.getFileHandle(fileOf(id));
        return file.getFile();
      }),
    recover: (id: string) => inFolder("recover", (folder) => recover(folder, id)),
    remove: (id: string) =>
      inFolder("remove", (folder) => folder.removeEntry(fileOf(id))).pipe(
        Effect.catchTag("RecordingMissing", () => Effect.void),
      ),
  }),
);

/** Keeps recordings in the browser's private file system for this website. */
export const WebRecordings = Layer.effect(Recordings, make);
