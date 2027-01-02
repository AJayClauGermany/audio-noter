import { Context, type Effect } from "effect";

import type { Transcript } from "./backend.ts";

/** A speech model that the app knows how to use. */
export type Model =
  | "ParakeetUnified"
  | "NemotronStreaming"
  | "CohereNano"
  | "Cohere"
  /** Small enough for browsers, and only there. */
  | "WhisperBase"
  | "WhisperTiny";

/** Whether a model writes along while someone speaks, or checks the whole recording afterwards. */
export type Purpose = "Live" | "Checking";

export interface ModelInfo {
  readonly model: Model;
  readonly name: string;
  readonly description: string;
  /** Who made it. Models of one family tend to make the same mistakes. */
  readonly family: "Nvidia" | "Cohere" | "OpenAI";
  /** What it can be used for. */
  readonly purposes: readonly Purpose[];
  /** How much there is to download. */
  readonly megabytes: number;
  readonly isInstalled: boolean;
}

/** Why a model could not be downloaded or removed. */
export type DownloadError =
  | { readonly _tag: "DownloadFailed"; readonly message: string }
  /** What arrived is not the model. */
  | { readonly _tag: "DownloadDamaged" }
  | { readonly _tag: "ModelNotSaved"; readonly message: string };

/** Why a recording could not be transcribed. */
export type TranscribeError =
  /** It has to be downloaded first. */
  | { readonly _tag: "ModelMissing" }
  | { readonly _tag: "RecordingMissing" }
  | { readonly _tag: "RecordingUnusable"; readonly message: string }
  | { readonly _tag: "ModelFailed"; readonly message: string };

/** Speech models, which run on this device. */
export class Transcriber extends Context.Service<
  Transcriber,
  {
    /** The models that can be used here. */
    readonly models: Effect.Effect<readonly ModelInfo[]>;
    /** Downloads a model, and says how much of it is there, in percent. */
    readonly download: (
      model: Model,
      onProgress: (percent: number) => void,
    ) => Effect.Effect<void, DownloadError>;
    /** Deletes a downloaded model. */
    readonly remove: (model: Model) => Effect.Effect<void, DownloadError>;
    /** Writes down a recording from `Recordings`. */
    readonly transcribe: (id: string, model: Model) => Effect.Effect<Transcript, TranscribeError>;
  }
>()("web/lib/platform/Transcriber") {}
