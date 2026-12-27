import { Effect, Layer } from "effect";

import { Transcriber } from "../transcriber.ts";

/** Browsers cannot run the speech models, so there are none to choose from. */
export const WebTranscriber = Layer.succeed(Transcriber, {
  models: Effect.succeed([]),
  download: () =>
    Effect.fail({ _tag: "DownloadFailed", message: "Browsers cannot run speech models." }),
  remove: () => Effect.void,
  transcribe: () => Effect.fail({ _tag: "ModelMissing" }),
});
