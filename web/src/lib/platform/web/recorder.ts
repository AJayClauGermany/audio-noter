import { Effect, Layer } from "effect";

import {
  type Finished,
  type MicrophoneError,
  Recorder,
  type RecordingRequest,
} from "../recorder.ts";
import processor from "./microphone.worklet.ts?worker&url";
import { SoundFile } from "./sound-file.ts";
import { loadCore } from "./wasm.ts";

/** What the microphone heard, and when it had heard that. */
interface Piece {
  readonly samples: Float32Array;
  readonly at: number;
}

/** What is being recorded now. */
interface Ongoing {
  readonly file: SoundFile;
  /** Ends when the microphone is no longer needed. */
  readonly ending: AbortController;
}

/** A Bluetooth microphone can take seconds to begin. */
const SLOWEST_START_MS = 10_000;

/** The microphone pauses for a moment now and then. Nobody misses less than this. */
const SHORTEST_GAP_MS = 2000;

const explain = (error: unknown): MicrophoneError =>
  error instanceof DOMException && error.name === "NotAllowedError"
    ? { _tag: "MicrophoneBlocked" }
    : { _tag: "MicrophoneUnavailable", message: String(error) };

const notSaved = (error: unknown): MicrophoneError => ({
  _tag: "RecordingNotSaved",
  message: String(error),
});

/** Keeps the screen on, since phones stop the microphone when they lock. Browsers may refuse. */
const keepAwake = async (signal: AbortSignal) => {
  const lock = await navigator.wakeLock.request("screen");
  const release = () => void lock.release();
  if (signal.aborted) {
    release();
  } else {
    signal.addEventListener("abort", release, { once: true });
  }
};

/** Asks for the microphone, which stops when the signal says so. */
const openMicrophone = async (signal: AbortSignal) => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
  const context = new AudioContext();
  signal.addEventListener("abort", () => {
    for (const track of stream.getTracks()) {
      track.stop();
    }
    void context.close();
  });
  await context.audioWorklet.addModule(processor);
  const microphone = new AudioWorkletNode(context, "microphone", { numberOfOutputs: 0 });
  context.createMediaStreamSource(stream).connect(microphone);
  return { stream, context, port: microphone.port };
};

/** Phones pause the microphone while another app is in front, or during a call. */
const continueWhenVisible = (context: AudioContext, signal: AbortSignal) => {
  const wake = () => {
    if (document.visibilityState === "visible") {
      void context.resume();
      keepAwake(signal).catch(() => undefined);
    }
  };
  document.addEventListener("visibilitychange", wake, { signal });
  wake();
};

/** Hands on what is heard, and for how long nothing was. */
const listen = (file: SoundFile, onHeard: RecordingRequest["onHeard"]) => {
  let last: number | undefined;
  return ({ data: { samples, at } }: MessageEvent<Piece>) => {
    onHeard({ _tag: "Level", level: file.add(samples) });
    if (last !== undefined && at - last > SHORTEST_GAP_MS) {
      onHeard({ _tag: "Gap", seconds: Math.round((at - last) / 1000) });
    }
    last = at;
  };
};

const open = async ({ id, onHeard }: RecordingRequest): Promise<Ongoing> => {
  const ending = new AbortController();
  const { signal } = ending;
  const interrupt = (message: string) => {
    onHeard({ _tag: "Interrupted", message });
  };
  try {
    const { stream, context, port } = await openMicrophone(signal);
    const file = new SoundFile(id, context.sampleRate, (error) => {
      interrupt(String(error));
    });
    port.addEventListener("message", listen(file, onHeard), { signal });
    // Otherwise someone sees that it records, and their first word is lost.
    const first = new Promise((resolve, reject) => {
      port.addEventListener("message", resolve, { once: true });
      setTimeout(() => {
        reject(new Error("The microphone is silent."));
      }, SLOWEST_START_MS);
    });
    port.start();
    await first;
    for (const track of stream.getTracks()) {
      const onEnd = () => {
        interrupt("The microphone was disconnected.");
      };
      track.addEventListener("ended", onEnd, { signal });
    }
    continueWhenVisible(context, signal);
    return { file, ending };
  } catch (error) {
    ending.abort();
    throw error;
  }
};

/** Records through the browser, which writes nothing along. */
export const WebRecorder = Layer.effect(
  Recorder,
  Effect.gen(function* () {
    yield* loadCore;
    let state: "Idle" | "Opening" | Ongoing = "Idle";

    const start = Effect.fn("recorder.start")(function* (request: RecordingRequest) {
      if (state !== "Idle") {
        return yield* Effect.fail<MicrophoneError>({ _tag: "AlreadyRecording" });
      }
      state = "Opening";
      state = yield* Effect.tryPromise({ try: () => open(request), catch: explain }).pipe(
        Effect.tapError(() =>
          Effect.sync(() => {
            state = "Idle";
          }),
        ),
      );
      // Otherwise the browser may delete recordings when the phone needs space.
      yield* Effect.promise(() => navigator.storage.persist()).pipe(Effect.forkDetach);
    });

    const stop = Effect.gen(function* () {
      if (typeof state === "string") {
        return yield* Effect.fail<MicrophoneError>({ _tag: "NotRecording" });
      }
      const { file, ending } = state;
      state = "Idle";
      ending.abort();
      const recording = yield* Effect.tryPromise({ try: () => file.close(), catch: notSaved });
      return { recording, draft: null } satisfies Finished;
    }).pipe(Effect.withSpan("recorder.stop"));

    return { start, stop };
  }),
);
