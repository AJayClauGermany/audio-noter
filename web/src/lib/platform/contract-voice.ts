import { Effect } from "effect";

import { type Check, expectEqual } from "./check.ts";
import { Exporter } from "./exporter.ts";
import { Recorder } from "./recorder.ts";
import { Recordings, SAMPLE_RATE } from "./recordings.ts";
import { Transcriber } from "./transcriber.ts";

const keepsRecordings: Check = Effect.gen(function* () {
  const recordings = yield* Recordings;
  const second = Float32Array.from({ length: SAMPLE_RATE }, (_, index) => Math.sin(index / 10));
  const saved = yield* recordings.save("contract", second);
  const { durationMs, waveform } = saved;
  yield* expectEqual(durationMs, 1000);
  yield* expectEqual(
    waveform.every((level) => level > 90 && level <= 100),
    true,
  );
  // Two bytes for each sample, after the header.
  yield* expectEqual((yield* recordings.load("contract")).size, 44 + SAMPLE_RATE * 2);

  // It is complete, so nothing changes.
  yield* expectEqual(yield* recordings.recover("contract"), saved);
  yield* expectEqual((yield* recordings.load("contract")).size, 44 + SAMPLE_RATE * 2);

  yield* recordings.remove("contract");
  yield* recordings.remove("contract");
  yield* expectEqual(yield* Effect.flip(recordings.recover("contract")), {
    _tag: "RecordingMissing",
  });
  yield* expectEqual(yield* Effect.flip(recordings.load("contract")), { _tag: "RecordingMissing" });
});

// Only what fails, because a success would leave a file in someone's downloads.
const exports: Check = Effect.gen(function* () {
  const sounds = [{ id: "contract-missing", name: "Zoë" }];
  const document = { name: "Contract", markdown: "", sounds };
  const problem = yield* Effect.flip(Exporter.use((exporter) => exporter.save(document)));
  yield* expectEqual(problem, { _tag: "SoundMissing", name: "Zoë" });
});

// Computers that run tests may have no microphone.
const records: Check = Effect.gen(function* () {
  const recorder = yield* Recorder;
  yield* expectEqual(yield* Effect.flip(recorder.stop), { _tag: "NotRecording" });
  let levels = 0;
  yield* recorder.start({
    id: "contract",
    liveModel: null,
    onHeard: () => {
      levels += 1;
    },
  });
  yield* Effect.sleep("500 millis");
  const { recording, draft } = yield* recorder.stop;
  yield* expectEqual(recording.durationMs > 0 && levels > 0, true);
  yield* expectEqual(draft, null);
  yield* Recordings.use((recordings) => recordings.remove("contract"));
}).pipe(Effect.catchTag(["MicrophoneBlocked", "MicrophoneUnavailable"], () => Effect.void));

const transcribes: Check = Effect.gen(function* () {
  const transcriber = yield* Transcriber;
  const models = yield* transcriber.models;
  const problem = yield* Effect.flip(transcriber.transcribe("contract-missing", "Cohere"));
  const isInstalled = models.some((info) => info.model === "Cohere" && info.isInstalled);
  yield* expectEqual(problem, { _tag: isInstalled ? "RecordingMissing" : "ModelMissing" });
});

/** The part of the contract that has to do with sound. */
export const voiceContract = {
  "keeps recordings": keepsRecordings,
  "exports, or explains why not": exports,
  "records, or explains why not": records,
  "transcribes, or explains why not": transcribes,
} satisfies Record<string, Check>;
