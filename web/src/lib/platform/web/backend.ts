import { Effect, Layer } from "effect";

import { Backend } from "../backend.ts";
import { call, compute } from "../command.ts";
import { loadCore } from "./wasm.ts";
import { browse, compare, correct, prompt, readAnswer, tidy } from "./wasm/app_wasm.js";

/** Runs `app-core` in the browser, as WebAssembly. */
export const WebBackend = Layer.effect(
  Backend,
  loadCore.pipe(
    Effect.as({
      browse: (request) => compute("browse", () => browse(request)),
      compare: (checked, draft) => compute("compare", () => compare(checked, draft)),
      correct: (body, before, after) => compute("correct", () => correct(body, before, after)),
      tidy: (markdown) => compute("tidy", () => tidy(markdown)),
      prompt: (style, markdown) => call("prompt", () => prompt(style, markdown)),
      readAnswer: (answer) => call("readAnswer", () => readAnswer(answer)),
    }),
  ),
);
