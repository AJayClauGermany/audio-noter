import { Layer } from "effect";

import { Backend } from "../backend.ts";
import { call, compute } from "../command.ts";
import { commands } from "./bindings.ts";

/** Calls the Rust commands. Does not compile if `Backend` and the generated bindings disagree. */
export const TauriBackend = Layer.succeed(Backend, {
  browse: (request) => compute("browse", () => commands.browse(request)),
  compare: (checked, draft) => compute("compare", () => commands.compare(checked, draft)),
  place: (contents) => compute("place", () => commands.place(contents)),
  writeOut: (contents, detail, withSound) =>
    compute("writeOut", () => commands.writeOut(contents, detail, withSound)),
  readIn: (markdown, sounds) => compute("readIn", () => commands.readIn(markdown, sounds)),
  tidy: (markdown) => compute("tidy", () => commands.tidy(markdown)),
  prompt: (style, markdown) => call("prompt", () => commands.prompt(style, markdown)),
  readAnswer: (answer) => call("readAnswer", () => commands.readAnswer(answer)),
});
