import { fetch } from "@tauri-apps/plugin-http";
import { Layer } from "effect";
import { FetchHttpClient } from "effect/http";

import type { PlatformLayer } from "../platform.ts";
import { TauriBackend } from "./backend.ts";
import { TauriExporter } from "./exporter.ts";
import { TauriNotifications } from "./notifications.ts";
import { TauriPlaces } from "./places.ts";
import { TauriStorage } from "./storage.ts";
import { TauriVoice } from "./voice.ts";

/** Requests go through Rust, so CORS does not apply. Allowed URLs are in `capabilities/`. */
const TauriHttp = FetchHttpClient.layer.pipe(
  Layer.provide(Layer.succeed(FetchHttpClient.Fetch, fetch)),
);

/** The desktop app. */
export const TauriPlatform: PlatformLayer = Layer.mergeAll(
  TauriBackend,
  TauriExporter,
  TauriNotifications,
  TauriHttp,
  TauriPlaces,
  TauriStorage,
  TauriVoice,
);
