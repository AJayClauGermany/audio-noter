import { Layer } from "effect";

import { call } from "../command.ts";
import { Exporter } from "../exporter.ts";
import { commands } from "./bindings.ts";

/** Writes files through `app-voice`, which has the sound. */
export const TauriExporter = Layer.succeed(Exporter, {
  save: (document) => call("exporter.save", () => commands.export(document)),
  // `app-voice` writes to the downloads instead, from where any program can take it.
  share: null,
});
