import { Effect, Layer } from "effect";

import {
  type Finished,
  type MicrophoneError,
  Recorder,
  type RecordingRequest,
} from "../recorder.ts";
import { Recordings, SAMPLE_RATE } from "../recordings.ts";
import processor from "./microphone.worklet.ts?worker&url";
import { loadCore } from "./wasm.ts";
import { loudness } from "./wasm/app_wasm.js";

/** What is being recorded now. */
interface Ongoing {
  readonly id: string;
  readonly context: AudioContext;
  readonly stream: MediaStream;
  /** Everything heard so far, at the rate of the microphone. */
  readonly chunks: Float32Array[];
}

/** A Bluetooth microphone can take seconds to begin. */
const SLOWEST_START_MS = 10_000;

const explain = (error: unknown): MicrophoneError =>
  error instanceof DOMException && error.name === "NotAllowedError"
    ? { _tag: "MicrophoneBlocked" }
    : { _tag: "MicrophoneUnavailable", message: String(error) };

const release = async ({ context, stream }: Pick<Ongoing, "context" | "stream">) => {
  for (const track of stream.getTracks()) {
    track.stop();
  }
  await context.close();
};

const open = async ({ id, onHeard }: RecordingRequest): Promise<Ongoing> => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
  const context = new AudioContext();
  try {
    await context.audioWorklet.addModule(processor);
    const microphone = new AudioWorkletNode(context, "microphone", { numberOfOutputs: 0 });
    const chunks: Float32Array[] = [];
    // About twenty times a second.
    const chunksPerLevel = Math.ceil(context.sampleRate / 20 / 128);
    microphone.port.addEventListener("message", ({ data }: MessageEvent<Float32Array>) => {
      chunks.push(data);
      if (chunks.length % chunksPerLevel === 0) {
        onHeard({ _tag: "Level", level: loudness(merge(chunks.slice(-chunksPerLevel))) });
      }
    });
    // Otherwise someone sees that it records, and their first word is lost.
    const listens = new Promise((resolve, reject) => {
      microphone.port.addEventListener("message", resolve, { once: true });
      setTimeout(() => {
        reject(new Error("The microphone is silent."));
      }, SLOWEST_START_MS);
    });
    microphone.port.start();
    context.createMediaStreamSource(stream).connect(microphone);
    await listens;
    for (const track of stream.getTracks()) {
      track.addEventListener("ended", () => {
        onHeard({ _tag: "Interrupted", message: "The microphone was disconnected." });
      });
    }
    return { id, context, stream, chunks };
  } catch (error) {
    await release({ context, stream });
    throw error;
  }
};

const merge = (chunks: readonly Float32Array[]) => {
  const samples = new Float32Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let position = 0;
  for (const chunk of chunks) {
    samples.set(chunk, position);
    position += chunk.length;
  }
  return samples;
};

const resample = async (samples: Float32Array<ArrayBuffer>, rate: number) => {
  if (samples.length === 0) {
    return samples;
  }
  const length = Math.ceil((samples.length * SAMPLE_RATE) / rate);
  const offline = new OfflineAudioContext(1, length, SAMPLE_RATE);
  const buffer = offline.createBuffer(1, samples.length, rate);
  buffer.copyToChannel(samples, 0);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
};

/** Records through the browser. Browsers cannot run the speech models, so there is no live text. */
export const WebRecorder = Layer.effect(
  Recorder,
  Effect.gen(function* () {
    yield* loadCore;
    const recordings = yield* Recordings;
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
    });

    const stop = Effect.gen(function* () {
      if (typeof state === "string") {
        return yield* Effect.fail<MicrophoneError>({ _tag: "NotRecording" });
      }
      const { id, chunks, context, stream } = state;
      state = "Idle";
      yield* Effect.promise(() => release({ context, stream }));
      const samples = yield* Effect.promise(() => resample(merge(chunks), context.sampleRate));
      const recording = yield* recordings.save(id, samples).pipe(
        Effect.mapError((error): MicrophoneError => ({
          _tag: "RecordingNotSaved",
          message: "message" in error ? error.message : error._tag,
        })),
      );
      return { recording, draft: null } satisfies Finished;
    }).pipe(Effect.withSpan("recorder.stop"));

    return { start, stop };
  }),
);
