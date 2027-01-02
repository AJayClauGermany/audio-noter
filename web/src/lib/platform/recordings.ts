import { Context, type Effect } from "effect";

/** How many samples of sound there are in a second. The speech models expect this many. */
export const SAMPLE_RATE = 16_000;

/** What to show of a recording. */
export interface Recording {
  readonly durationMs: number;
  /** How loud each part is, from 0 to 100. */
  readonly waveform: readonly number[];
}

/** Why a recording could not be used. */
export type RecordingError =
  | { readonly _tag: "RecordingMissing" }
  | { readonly _tag: "RecordingUnusable"; readonly message: string };

/** The sound of all recordings, each under an id of letters, digits and hyphens. */
export class Recordings extends Context.Service<
  Recordings,
  {
    /** Keeps sound that comes from somewhere else, at `SAMPLE_RATE`. */
    readonly save: (id: string, samples: Float32Array) => Effect.Effect<Recording, RecordingError>;
    /** The sound file, to play it. */
    readonly load: (id: string) => Effect.Effect<Blob, RecordingError>;
    /**
     * Completes a recording that was never stopped, because the app was closed. Changes nothing if it
     * is complete.
     */
    readonly recover: (id: string) => Effect.Effect<Recording, RecordingError>;
    /** Deletes it. Does nothing if it does not exist. */
    readonly remove: (id: string) => Effect.Effect<void, RecordingError>;
  }
>()("web/lib/platform/Recordings") {}
