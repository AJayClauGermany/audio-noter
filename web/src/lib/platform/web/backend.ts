import { Effect, Layer } from "effect";

import { Backend } from "../backend.ts";
import { call, compute } from "../command.ts";
import { loadCore } from "./wasm.ts";
import {
  browse,
  compare,
  place,
  prompt,
  readAnswer,
  readIn,
  tidy,
  writeOut,
} from "./wasm/app_wasm.js";

/** Runs `app-core` in the browser, as WebAssembly. */
export const WebBackend = Layer.effect(
  Backend,
  loadCore.pipe(
    Effect.as({
      browse: (request) => compute("browse", () => browse(request)),
      compare: (checked, draft) => compute("compare", () => compare(checked, draft)),
      place: (contents) => compute("place", () => place(contents)),
      writeOut: (contents, detail, withSound) =>
        compute("writeOut", () => writeOut(contents, detail, withSound)),
      readIn: (markdown, sounds) => compute("readIn", () => readIn(markdown, sounds)),
      tidy: (markdown) => compute("tidy", () => tidy(markdown)),
      prompt: (style, markdown) => call("prompt", () => prompt(style, markdown)),
      readAnswer: (answer) => call("readAnswer", () => readAnswer(answer)),
    }),
  ),
);
