import { Effect, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { KeyValueStore } from "effect/persistence";

import { Backend, type Transcript } from "./backend.ts";
import { type Check, expectEqual } from "./check.ts";
import { voiceContract } from "./contract-voice.ts";
import { Notifications } from "./notifications.ts";
import { Places } from "./places.ts";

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
  const files = [{ id: "b", name: "Zoë" }];
  yield* expectEqual(
    yield* backend.readIn("<!-- Audio: Zoë.wav -->\n\nHi.\n", files),
    "![](recording:b)\n\nHi.",
  );
  yield* expectEqual(yield* Effect.flip(backend.prompt("Formal", " ")), {
    _tag: "NothingToRewrite",
  });
});

// Opening one would open a window.
const saysWhereThingsAre: Check = Effect.gen(function* () {
  const all = yield* Places.use((places) => places.all);
  const isKnown = all.length > 0;
  yield* expectEqual(
    all.map(({ kept }) => kept),
    isKnown ? ["Notes", "Recordings", "Models"] : [],
  );
  yield* expectEqual(
    all.every(({ path }) => /[/\\]/u.test(path)),
    true,
  );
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
  "says where things are, if it knows": saysWhereThingsAre,
  ...voiceContract,
} satisfies Record<string, Check>;
