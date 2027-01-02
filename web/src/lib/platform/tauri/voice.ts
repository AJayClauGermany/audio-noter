import { Channel } from "@tauri-apps/api/core";
import { Effect, Layer } from "effect";

import { call, compute } from "../command.ts";
import { type MicrophoneError, Recorder } from "../recorder.ts";
import { Recordings } from "../recordings.ts";
import { Transcriber } from "../transcriber.ts";
import { commands } from "./bindings.ts";

/** Android asks the person only if the web view wants the microphone, and then lets Rust use it too. */
const askOnAndroid = Effect.tryPromise({
  try: async () => {
    if (navigator.userAgent.includes("Android")) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
  },
  catch: (): MicrophoneError => ({ _tag: "MicrophoneBlocked" }),
});

/** Records through `app-voice`, which also writes down what it hears. */
const TauriRecorder = Layer.succeed(Recorder, {
  start: ({ id, liveModel, onHeard }) =>
    askOnAndroid.pipe(
      Effect.andThen(
        call("recorder.start", () => commands.recordingStart(id, liveModel, new Channel(onHeard))),
      ),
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
  recover: (id) => call("recordings.recover", () => commands.recordingRecover(id)),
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
