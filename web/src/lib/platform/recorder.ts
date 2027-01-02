import { Context, type Effect } from "effect";

import type { Transcript } from "./backend.ts";
import type { Recording } from "./recordings.ts";
import type { Model } from "./transcriber.ts";

/** Why something could not be recorded. */
export type MicrophoneError =
  /** There is no microphone, or it does not work. */
  | { readonly _tag: "MicrophoneUnavailable"; readonly message: string }
  /** The person or the system does not let this app use it. */
  | { readonly _tag: "MicrophoneBlocked" }
  | { readonly _tag: "RecordingNotSaved"; readonly message: string }
  | { readonly _tag: "AlreadyRecording" }
  | { readonly _tag: "NotRecording" };

/** Something that happened while recording. */
export type Heard =
  /** How loud it is now, from 0 to 100. */
  | { readonly _tag: "Level"; readonly level: number }
  /** The text so far. What is `committed` stays, what is `tentative` may still change. */
  | { readonly _tag: "Text"; readonly committed: string; readonly tentative: string }
  /** There will be no live text. The recording continues. */
  | { readonly _tag: "TextFailed"; readonly message: string }
  /** Nothing was recorded for a while. The recording continues. */
  | { readonly _tag: "Gap"; readonly seconds: number }
  /** The microphone is gone. What was recorded until then is kept, once the recording is stopped. */
  | { readonly _tag: "Interrupted"; readonly message: string };

export interface RecordingRequest {
  /** What the recording will be called: letters, digits and hyphens. */
  readonly id: string;
  /** Writes down what it hears at once, where that is possible. */
  readonly liveModel: Model | null;
  readonly onHeard: (heard: Heard) => void;
}

export interface Finished {
  readonly recording: Recording;
  /** What the live model heard, if there was one. */
  readonly draft: Transcript | null;
}

/** The microphone. It makes one recording at a time. */
export class Recorder extends Context.Service<
  Recorder,
  {
    /** Starts to record, asking for permission first if needed. */
    readonly start: (request: RecordingRequest) => Effect.Effect<void, MicrophoneError>;
    /** Ends the recording and keeps it in `Recordings`. */
    readonly stop: Effect.Effect<Finished, MicrophoneError>;
  }
>()("web/lib/platform/Recorder") {}
