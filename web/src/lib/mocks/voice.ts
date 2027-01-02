import { Effect, Layer } from "effect";

import type { Transcript } from "../platform/backend.ts";
import { type MicrophoneError, Recorder } from "../platform/recorder.ts";
import { type Recording, Recordings } from "../platform/recordings.ts";
import { type Model, type ModelInfo, Transcriber } from "../platform/transcriber.ts";

type Offer = Omit<ModelInfo, "isInstalled">;

const SMALL: Offer = {
  model: "WhisperTiny",
  name: "Whisper Tiny",
  description: "For phones.",
  family: "OpenAI",
  purposes: ["Checking"],
  megabytes: 44,
};

const MODELS: readonly Offer[] = [
  {
    model: "ParakeetUnified",
    name: "Parakeet Unified",
    description: "The best for live English.",
    family: "Nvidia",
    purposes: ["Live", "Checking"],
    megabytes: 731,
  },
  {
    model: "NemotronStreaming",
    name: "Nemotron Streaming 3.5",
    description: "32 languages and regions.",
    family: "Nvidia",
    purposes: ["Live", "Checking"],
    megabytes: 751,
  },
  {
    model: "CohereNano",
    name: "Cohere Transcribe 2 Nano",
    description: "Small, and in 14 languages.",
    family: "Cohere",
    purposes: ["Checking"],
    megabytes: 528,
  },
];

const speak = (text: string): Transcript => ({
  words: text.split(" ").map((word, index) => ({
    text: word,
    startMs: index * 300,
    endMs: index * 300 + 280,
  })),
});

/** What someone says, as two models hear it. */
const DRAFT = speak(
  "Um call the plumber tomorrow at ate. Ask whether the new boiler fits next to the see.",
);
export const CHECKED = speak(
  "Um, call the plumber tomorrow at 8. Ask whether the new boiler fits next to the sink.",
);

const textOf = ({ words }: Transcript) => words.map((word) => word.text).join(" ");

const SPOKEN: Recording = {
  durationMs: 5000,
  waveform: Array.from({ length: 160 }, (_, bar) =>
    Math.round(45 + 25 * Math.sin(bar / 3) + 20 * Math.sin(bar * 1.7)),
  ),
};

/** A microphone into which someone speaks, and that writes along if a live model is there. */
const spokenInto = Layer.sync(Recorder, () => {
  let isLive = false;
  return {
    start: ({ liveModel, onHeard }) =>
      Effect.sync(() => {
        isLive = liveModel !== null;
        for (const level of SPOKEN.waveform.slice(0, 96)) {
          onHeard({ _tag: "Level", level });
        }
        if (isLive) {
          const words = textOf(DRAFT).split(" ");
          onHeard({
            _tag: "Text",
            committed: words.slice(0, 9).join(" "),
            tentative: words.slice(9, 12).join(" "),
          });
        }
      }),
    stop: Effect.sync(() => ({ recording: SPOKEN, draft: isLive ? DRAFT : null })),
  };
});

/** Silence, as long as what someone says, so that it can be played. */
const silence = () => {
  const bytes = 2 * 8000 * 5;
  const header = new DataView(new ArrayBuffer(44));
  const write = (at: number, text: string) => {
    new Uint8Array(header.buffer).set(new TextEncoder().encode(text), at);
  };
  write(0, "RIFF");
  header.setUint32(4, 36 + bytes, true);
  write(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, 8000, true);
  header.setUint32(28, 2 * 8000, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  write(36, "data");
  header.setUint32(40, bytes, true);
  return new Blob([header, new Uint8Array(bytes)], { type: "audio/wav" });
};

const inMemory = Layer.sync(Recordings, () => {
  // The app was closed while it recorded the first one.
  const sounds = new Map([["interrupted", silence()]]);
  return {
    save: (id) => Effect.sync(() => (sounds.set(id, silence()), SPOKEN)),
    load: (id) => Effect.succeed(sounds.get(id) ?? silence()),
    recover: (id) =>
      sounds.has(id) ? Effect.succeed(SPOKEN) : Effect.fail({ _tag: "RecordingMissing" }),
    remove: (id) => Effect.sync(() => void sounds.delete(id)),
  };
});

/** Speech models that hear `CHECKED`, once they are there. */
const transcriber = (installed: readonly Model[], offered = MODELS) =>
  Layer.sync(Transcriber, () => {
    const models = new Set(installed);
    return {
      models: Effect.sync(() =>
        offered.map((info) => Object.assign({ isInstalled: models.has(info.model) }, info)),
      ),
      download: (model, onProgress) =>
        Effect.gen(function* () {
          for (const percent of [0, 25, 50, 75, 100]) {
            onProgress(percent);
            yield* Effect.sleep("50 millis");
          }
          models.add(model);
        }),
      remove: (model) => Effect.sync(() => void models.delete(model)),
      transcribe: () => Effect.succeed(CHECKED).pipe(Effect.delay("200 millis")),
    };
  });

const failingMicrophone = (error: MicrophoneError) =>
  Layer.succeed(Recorder, { start: () => Effect.fail(error), stop: Effect.fail(error) });

export const voice = {
  /** Both speech models work. */
  voice: Layer.mergeAll(spokenInto, inMemory, transcriber(["ParakeetUnified", "CohereNano"])),
  /** Only the second model is there, so the text appears when the recording is over. */
  "voice-not-live": Layer.mergeAll(spokenInto, inMemory, transcriber(["CohereNano"])),
  /** They could work, but have to be downloaded first. */
  "voice-new": Layer.mergeAll(spokenInto, inMemory, transcriber([])),
  /** A browser, which only has small models that nobody is asked to download. */
  "voice-small": Layer.mergeAll(spokenInto, inMemory, transcriber([], [SMALL])),
  /** The second model takes a while. */
  "voice-slow": Layer.effect(
    Transcriber,
    Effect.map(Transcriber, (real) => ({
      ...real,
      transcribe: () => Effect.succeed(CHECKED).pipe(Effect.delay("1 second")),
    })),
  ),
  "microphone-blocked": failingMicrophone({ _tag: "MicrophoneBlocked" }),
};
