import { Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { KeyValueStore } from "effect/persistence";

import type { PlatformLayer } from "../platform.ts";
import { WebBackend } from "./backend.ts";
import { WebNotifications } from "./notifications.ts";
import { WebRecorder } from "./recorder.ts";
import { WebRecordings } from "./recordings.ts";
import { ServiceWorker } from "./service-worker.ts";
import { WebTranscriber } from "./transcriber.ts";

/** Any browser, including the installed web app. */
export const WebPlatform: PlatformLayer = Layer.mergeAll(
  WebBackend,
  WebNotifications,
  WebRecorder.pipe(Layer.provideMerge(WebRecordings)),
  WebTranscriber,
  FetchHttpClient.layer,
  KeyValueStore.layerStorage(() => localStorage),
  ServiceWorker,
);
