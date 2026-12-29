import { Effect, Equal, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { KeyValueStore } from "effect/persistence";

import { Backend, type Transcript } from "./backend.ts";
import { Exporter } from "./exporter.ts";
import { Notifications } from "./notifications.ts";
import type { Platform } from "./platform.ts";
import { Recorder } from "./recorder.ts";
import { Recordings, SAMPLE_RATE } from "./recordings.ts";
import { Transcriber } from "./transcriber.ts";

class Mismatch extends Schema.TaggedError<Mismatch, { readonly brand: unique symbol }>()(
  "Mismatch",
  {
    actual: Schema.Unknown,
    expected: Schema.Unknown,
  },
) {}

const expectEqual = (actual: unknown, expected: unknown) =>
  Equal.equals(actual, expected) ? Effect.void : Effect.fail(new Mismatch({ actual, expected }));

type Check = Effect.Effect<void, unknown, Platform>;

const heard = (...texts: string[]): Transcript => ({
  words: texts.map((text, index) => ({ text, startMs: index * 500, endMs: index * 500 + 400 })),
});

const callsRust: Check = Effect.gen(function* () {
  const backend = yield* Backend;
  // `app-core` tests the logic. This tests the way to it, for each kind of input and output.
  yield* expectEqual(yield* backend.tidy("Um, naïve"), "Naïve");
  yield* expectEqual(yield* backend.compare(heard("Zoë", "is", "8"), heard("Zoë", "is", "late")), {
    passages: [
      { _tag: "Agreed", words: heard("Zoë", "is").words },
      { _tag: "Disputed", words: heard("Zoë", "is", "8").words.slice(2), alternative: "late" },
    ],
  });
  const said = { id: "a", name: "Zoë", summary: null, transcript: heard("Hi."), hasSound: true };
  const contents = { body: "![](recording:a)", recordings: [said] };
  yield* expectEqual(yield* backend.writeOut(contents, "Everything", true), {
    name: "Zoë",
    markdown: "<!-- Audio: Zoë.wav -->\n\nHi.\n",
    sounds: [{ id: "a", name: "Zoë" }],
  });
  yield* expectEqual(yield* Effect.flip(backend.prompt("Formal", " ")), {
    _tag: "NothingToRewrite",
  });
});

const keepsRecordings: Check = Effect.gen(function* () {
  const recordings = yield* Recordings;
  const second = Float32Array.from({ length: SAMPLE_RATE }, (_, index) => Math.sin(index / 10));
  const { durationMs, waveform } = yield* recordings.save("contract", second);
  yield* expectEqual(durationMs, 1000);
  yield* expectEqual(
    waveform.every((level) => level > 90 && level <= 100),
    true,
  );
  // Two bytes for each sample, after the header.
  yield* expectEqual((yield* recordings.load("contract")).size, 44 + SAMPLE_RATE * 2);

  yield* recordings.remove("contract");
  yield* recordings.remove("contract");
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

const stores: Check = Effect.gen(function* () {
  const store = KeyValueStore.prefix(yield* KeyValueStore.KeyValueStore, "contract:");
  yield* store.clear;
  yield* expectEqual(yield* store.get("a"), undefined);
  yield* store.remove("a");

  yield* store.set("a", "1");
  yield* store.set("a", 'ünï\n"quoted"');
  yield* store.set("b", "2");
  yield* expectEqual(yield* store.get("a"), 'ünï\n"quoted"');
  yield* expectEqual((yield* store.keys).toSorted(), ["a", "b"]);

  yield* store.clear;
  yield* expectEqual(yield* store.size, 0);
});

const fetches: Check = Effect.gen(function* () {
  const { name } = yield* HttpClient.get(`${location.origin}/manifest.webmanifest`).pipe(
    Effect.flatMap(HttpClientResponse.schemaBodyJson(Schema.Struct({ name: Schema.String }))),
  );
  yield* expectEqual(name, "Audio Noter");
});

const reportsUnreachableServers: Check = HttpClient.get("http://localhost:1").pipe(
  Effect.flip,
  Effect.flatMap((error) => expectEqual(error.reason._tag, "TransportError")),
);

const notifies: Check = Notifications.use((notifications) =>
  notifications.send({ title: "Contract", body: "Notifications work." }),
);

/**
 * The behaviour every platform must share. Runs against the real thing everywhere: in a browser
 * with `pnpm e2e` and in the desktop app with `pnpm e2e:desktop`. Open `/dev/contract` to see it.
 */
export const contract = {
  "calls Rust": callsRust,
  "stores values": stores,
  "fetches over HTTP": fetches,
  "reports unreachable servers": reportsUnreachableServers,
  "sends notifications": notifies,
  "keeps recordings": keepsRecordings,
  "exports, or explains why not": exports,
  "records, or explains why not": records,
  "transcribes, or explains why not": transcribes,
} satisfies Record<string, Check>;
