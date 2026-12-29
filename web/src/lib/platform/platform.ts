import type { Layer } from "effect";
import type { HttpClient } from "effect/http";
import type { KeyValueStore } from "effect/persistence";

import type { Backend } from "./backend.ts";
import type { Exporter } from "./exporter.ts";
import type { Notifications } from "./notifications.ts";
import type { Places } from "./places.ts";
import type { Recorder } from "./recorder.ts";
import type { Recordings } from "./recordings.ts";
import type { Transcriber } from "./transcriber.ts";

/**
 * Everything the app needs from its surroundings. `web/` and `tauri/` both implement all of it, so
 * the rest of the app never knows where it runs. To add a capability, add it here and follow the
 * type errors, then describe its behaviour in `contract.ts`.
 */
export type Platform =
  | Backend
  | Exporter
  | HttpClient.HttpClient
  | KeyValueStore.KeyValueStore
  | Notifications
  | Places
  | Recorder
  | Recordings
  | Transcriber;

export type PlatformLayer = Layer.Layer<Platform>;
