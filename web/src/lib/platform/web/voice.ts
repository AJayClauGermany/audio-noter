import { Layer } from "effect";

import { WebExporter } from "./exporter.ts";
import { WebRecorder } from "./recorder.ts";
import { WebRecordings } from "./recordings.ts";
import { WebTranscriber } from "./transcriber.ts";

/** Everything that has to do with sound. */
export const WebVoice = Layer.mergeAll(WebRecorder, WebExporter, WebTranscriber).pipe(
  Layer.provideMerge(WebRecordings),
);
