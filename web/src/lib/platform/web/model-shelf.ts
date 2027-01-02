import { Effect } from "effect";

import type { DownloadError, Model, ModelInfo } from "../transcriber.ts";
import { addressOf, SHELF, sizeOf, type Source, SOURCES } from "./models.ts";

export const find = (model: Model) => SOURCES.find((source) => source.model === model);

export const isInstalled = async (source: Source) => {
  const shelf = await caches.open(SHELF);
  const found = await Promise.all(source.files.map((file) => shelf.match(addressOf(source, file))));
  return found.every((file) => file !== undefined);
};

/** All models that browsers can run. */
export const models = Effect.promise(() =>
  Promise.all(
    SOURCES.map(async (source): Promise<ModelInfo> => ({
      model: source.model,
      name: source.name,
      description: source.description,
      family: "OpenAI",
      purposes: ["Checking"],
      megabytes: Math.round(sizeOf(source) / 1_000_000),
      isInstalled: await isInstalled(source),
    })),
  ),
);

const failed = (error: unknown): DownloadError => ({
  _tag: "DownloadFailed",
  message: String(error),
});

const notSaved = (error: unknown): DownloadError => ({
  _tag: "ModelNotSaved",
  message: String(error),
});

/** Reads a whole file, and says how much arrives. */
const fetchFile = async (address: string, onBytes: (bytes: number) => void) => {
  const response = await fetch(address);
  if (!response.ok || response.body === null) {
    throw new Error(`The server answered with ${response.status}.`);
  }
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  const count = new WritableStream<Uint8Array<ArrayBuffer>>({
    write: (piece) => {
      pieces.push(piece);
      onBytes(piece.length);
    },
  });
  await response.body.pipeTo(count);
  return new Blob(pieces);
};

const digest = async (file: Blob) => {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

/** Fetches the files one after the other, so that a download that broke off continues with the file it was at. */
export const download = Effect.fn("transcriber.download")(function* (
  model: Model,
  onProgress: (percent: number) => void,
) {
  const source = find(model);
  if (source === undefined) {
    return yield* Effect.fail(failed("Browsers cannot run this model."));
  }
  const shelf = yield* Effect.tryPromise({ try: () => caches.open(SHELF), catch: notSaved });
  const total = sizeOf(source);
  let arrived = 0;
  const count = (bytes: number) => {
    arrived += bytes;
    onProgress(Math.floor((arrived / total) * 100));
  };
  for (const file of source.files) {
    const address = addressOf(source, file);
    const content = yield* Effect.tryPromise({
      try: () => fetchFile(address, count),
      catch: failed,
    });
    if ((yield* Effect.promise(() => digest(content))) !== file.sha256) {
      return yield* Effect.fail<DownloadError>({ _tag: "DownloadDamaged" });
    }
    yield* Effect.tryPromise({
      try: () => shelf.put(address, new Response(content)),
      catch: notSaved,
    });
  }
  return source;
});

export const remove = Effect.fn("transcriber.remove")(function* (model: Model) {
  const source = find(model);
  yield* Effect.tryPromise({
    try: async () => {
      const shelf = await caches.open(SHELF);
      await Promise.all(
        source === undefined
          ? []
          : source.files.map((file) => shelf.delete(addressOf(source, file))),
      );
    },
    catch: notSaved,
  });
});
