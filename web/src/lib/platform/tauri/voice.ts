import { Channel } from "@tauri-apps/api/core";
import { Effect, Layer } from "effect";

import { call, compute } from "../command.ts";
import { Recorder } from "../recorder.ts";
import { Recordings } from "../recordings.ts";
import { Transcriber } from "../transcriber.ts";
import { commands } from "./bindings.ts";

/** Records through `app-voice`, which also writes down what it hears. */
const TauriRecorder = Layer.succeed(Recorder, {
  start: ({ id, liveModel, onHeard }) =>
    call("recorder.start", () => commands.recordingStart(id, liveModel, new Channel(onHeard))).pipe(
      Effect.asVoid,
    ),
  stop: call("recorder.stop", () => commands.recordingStop()),
});

/** Keeps recordings as files, in the app's data directory. */
const TauriRecordings = Layer.succeed(Recordings, {
  save: (id, samples) =>
    call("recordings.save", () =>
      commands.recordingSave(
        new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength),
        {
          headers: { recording: id },
        },
      ),
    ),
  load: (id) =>
    call("recordings.load", () => commands.recordingLoad(id)).pipe(
      Effect.flatMap((file) =>
        // The generated type is `unknown`, because Tauri does not say what a binary response is.
        file instanceof ArrayBuffer
          ? Effect.succeed(new Blob([file], { type: "audio/wav" }))
          : Effect.die(file),
      ),
    ),
  remove: (id) => call("recordings.remove", () => commands.recordingRemove(id)).pipe(Effect.asVoid),
});

/** Runs speech models through `app-voice`. */
const TauriTranscriber = Layer.succeed(Transcriber, {
  models: compute("transcriber.models", () => commands.models()),
  download: (model, onProgress) =>
    call("transcriber.download", () => commands.modelDownload(model, new Channel(onProgress))).pipe(
      Effect.asVoid,
    ),
  remove: (model) =>
    call("transcriber.remove", () => commands.modelRemove(model)).pipe(Effect.asVoid),
  transcribe: (id, model) => call("transcriber.transcribe", () => commands.transcribe(id, model)),
});

export const TauriVoice = Layer.mergeAll(TauriRecorder, TauriRecordings, TauriTranscriber);
