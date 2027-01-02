import { Effect, Layer } from "effect";

import type { Transcript } from "../backend.ts";
import { Recordings, SAMPLE_RATE } from "../recordings.ts";
import {
  type DownloadError,
  type Model,
  type TranscribeError,
  Transcriber,
} from "../transcriber.ts";
import { hasEnded, mayBegin } from "./attempts.ts";
import { download, find, isInstalled, models, remove } from "./model-shelf.ts";
import type { Source } from "./models.ts";
import { loadCore } from "./wasm.ts";
import { cut, decodePcm, isSilent, joinParts, Tape } from "./wasm/app_wasm.js";
import type { Answer, Question } from "./whisper.worker.ts";

/** How much the model hears at once: half a minute. */
const MOST_SAMPLES = 30 * SAMPLE_RATE;

const language = () => navigator.language.split("-")[0] ?? "en";

const ask = (worker: Worker, question: Question) =>
  Effect.callback<Transcript, TranscribeError>((resume) => {
    const fail = (message: string) => {
      resume(Effect.fail({ _tag: "ModelFailed", message }));
    };
    worker.addEventListener(
      "message",
      ({ data }: MessageEvent<Answer>) => {
        if (data._tag === "Heard") {
          resume(Effect.succeed(data.parts));
        } else {
          fail(data.message);
        }
      },
      { once: true },
    );
    worker.addEventListener("error", ({ message }) => {
      fail(message || "This browser cannot run it.");
    });
    // oxlint-disable-next-line require-post-message-target-origin -- workers have no origin, only windows do
    worker.postMessage(question, [question.samples.buffer]);
  });

/** One for each recording, because only ending it gives its memory back. */
const startWorker = Effect.acquireRelease(
  Effect.sync(() => new Worker(new URL("whisper.worker.ts", import.meta.url), { type: "module" })),
  (worker) =>
    Effect.sync(() => {
      worker.terminate();
    }),
);

const transcribe = Effect.fn("transcriber.transcribe")(function* (file: Blob, source: Source) {
  const worker = yield* startWorker;
  const words: Transcript["words"] = [];
  const beginning = new Tape(SAMPLE_RATE).header().length;
  let position = beginning;
  while (position < file.size) {
    // One more than the model hears shows whether this is the end.
    const piece = file.slice(position, position + 2 * (MOST_SAMPLES + 1));
    const samples = decodePcm(new Uint8Array(yield* Effect.promise(() => piece.arrayBuffer())));
    const part = new Float32Array(samples.subarray(0, cut(samples, MOST_SAMPLES)));
    const { length } = part;
    if (length === 0) {
      break;
    }
    if (!isSilent(part)) {
      const startMs = ((position - beginning) / 2 / SAMPLE_RATE) * 1000;
      const lengthMs = (length / SAMPLE_RATE) * 1000;
      const parts = yield* ask(worker, { source, language: language(), samples: part });
      for (const word of joinParts(parts).words) {
        // It is sometimes sure to hear a "Thank you" after the end.
        if (word.startMs < lengthMs) {
          words.push({
            text: word.text,
            startMs: Math.round(startMs + word.startMs),
            endMs: Math.round(startMs + Math.min(word.endMs, lengthMs)),
          });
        }
      }
    }
    position += 2 * length;
  }
  return { words };
}, Effect.scoped);

/**
 * Lets the model hear a second of nothing. This shows whether the device can run it, and makes the
 * browser keep the program that runs it, which would otherwise be missing without a connection.
 */
const tryOut = Effect.fn("transcriber.tryOut")(function* (source: Source) {
  const worker = yield* startWorker;
  yield* ask(worker, { source, language: language(), samples: new Float32Array(SAMPLE_RATE) });
}, Effect.scoped);

const downloadAndTry = Effect.fnUntraced(function* (
  model: Model,
  onProgress: (percent: number) => void,
) {
  const source = yield* download(model, onProgress);
  yield* tryOut(source).pipe(
    Effect.tapError(() => remove(model)),
    Effect.mapError((error): DownloadError => ({
      _tag: "DownloadFailed",
      message: "message" in error ? error.message : error._tag,
    })),
  );
});

/** Runs small speech models in the browser. */
export const WebTranscriber = Layer.effect(
  Transcriber,
  Effect.gen(function* () {
    yield* loadCore;
    const recordings = yield* Recordings;
    return {
      models,
      download: downloadAndTry,
      remove,
      transcribe: Effect.fnUntraced(function* (id: string, model: Model) {
        const source = find(model);
        if (source === undefined || !(yield* Effect.promise(() => isInstalled(source)))) {
          return yield* Effect.fail<TranscribeError>({ _tag: "ModelMissing" });
        }
        const sound = yield* recordings.load(id);
        if (!mayBegin(id)) {
          const message = "The app closed twice while it ran. A smaller one may work.";
          return yield* Effect.fail<TranscribeError>({ _tag: "ModelFailed", message });
        }
        return yield* transcribe(sound, source).pipe(Effect.ensuring(Effect.sync(hasEnded)));
      }),
    };
  }),
);
