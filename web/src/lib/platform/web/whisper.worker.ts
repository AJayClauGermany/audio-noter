import { type AutomaticSpeechRecognitionPipeline, env, pipeline } from "@huggingface/transformers";
import runtime from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

import type { Transcript } from "../backend.ts";
import { SHELF, type Source } from "./models.ts";

/** Sound of at most half a minute, which is as much as the model hears at once. */
export interface Question {
  readonly source: Pick<Source, "repository" | "revision">;
  /** Such as `de`. */
  readonly language: string;
  readonly samples: Float32Array<ArrayBuffer>;
}

/** The parts of words that it heard, or why it could not. */
export type Answer =
  | { readonly _tag: "Heard"; readonly parts: Transcript }
  | { readonly _tag: "Failed"; readonly message: string };

const load = async ({ repository, revision }: Question["source"]) => {
  env.allowLocalModels = false;
  env.useBrowserCache = false;
  env.useWasmCache = false;
  // Everything was downloaded before, and nothing may come from anywhere else.
  const shelf = await caches.open(SHELF);
  env.fetch = async (address) => {
    const file = await shelf.match(address);
    if (file === undefined) {
      throw new Error("A part of the model is missing.");
    }
    return file;
  };
  const { wasm } = env.backends.onnx;
  if (wasm) {
    wasm.wasmPaths = { wasm: runtime };
    // More need headers that a simple web server does not send.
    wasm.numThreads = 1;
  }
  return pipeline("automatic-speech-recognition", repository, {
    revision,
    device: "wasm",
    dtype: "q8",
  });
};

let model: Promise<AutomaticSpeechRecognitionPipeline> | undefined;

const transcribe = async ({ source, language, samples }: Question): Promise<Transcript> => {
  model ??= load(source);
  const transcriber = await model;
  const result = await transcriber(samples, { return_timestamps: "word", language });
  const { chunks = [] } = Array.isArray(result) ? {} : result;
  return {
    words: chunks.map(({ text, timestamp: [start, end] }) => ({
      text,
      startMs: Math.round(start * 1000),
      endMs: Math.round(end * 1000),
    })),
  };
};

addEventListener("message", ({ data }: MessageEvent<Question>) => {
  const answer = transcribe(data).then(
    (parts): Answer => ({ _tag: "Heard", parts }),
    (error: unknown): Answer => ({ _tag: "Failed", message: String(error) }),
  );
  void answer.then((it) => {
    // oxlint-disable-next-line require-post-message-target-origin -- workers have no origin, only windows do
    postMessage(it);
    return undefined;
  });
});
