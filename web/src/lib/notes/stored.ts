import { Effect, Option, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";

import { Backend } from "../platform/backend.ts";
import { Recordings } from "../platform/recordings.ts";
import { idsIn, withoutRecording } from "./marker.ts";
import { contentsOf, newRecording, type Note, type NoteRecording, NoteSchema } from "./note.ts";

const PREFIX = "note:";

export const FOLDERS = "folders";

export const openStore = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(KeyValueStore.prefix(store, PREFIX), NoteSchema),
);

export const openFolders = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(store, Schema.Array(Schema.String)),
);

export const loadFolders = Effect.flatMap(openFolders, (store) => store.get(FOLDERS)).pipe(
  Effect.map(Option.getOrElse((): readonly string[] => [])),
);

/** The recording for a place in the text that has none, because the app was closed too early. */
const recover = (id: string) =>
  Recordings.use((recordings) => recordings.recover(id)).pipe(
    Effect.map((found) =>
      found.durationMs === 0
        ? ({ _tag: "Gone" } as const)
        : ({
            _tag: "Found",
            recording: newRecording(id, found, { name: "", addedAt: null }),
          } as const),
    ),
    Effect.catchTag("RecordingMissing", () => Effect.succeed({ _tag: "Gone" } as const)),
    // Its place stays, so that another start can try again.
    Effect.catch((error) =>
      Effect.logWarning("A recording could not be recovered", error).pipe(
        Effect.as({ _tag: "Unusable" } as const),
      ),
    ),
  );

/**
 * Gives recordings their place in the text. Places without a recording get what was recorded until
 * the app was closed, and go if that was nothing.
 */
const tidyUp = Effect.fn("tidyUp")(function* (note: Note) {
  const isOld = note.recordingsAre === "Above" && note.recordings.length > 0;
  const placed = isOld
    ? yield* Backend.use((backend) => backend.place(contentsOf(note)))
    : note.body;
  const lost = idsIn(placed).filter((id) => note.recordings.every((it) => it.id !== id));
  let body = placed;
  const recovered: NoteRecording[] = [];
  for (const id of lost) {
    const result = yield* recover(id);
    if (result._tag === "Found") {
      recovered.push(result.recording);
    } else if (result._tag === "Gone") {
      body = withoutRecording(body, id);
    }
  }
  const recordings = [...note.recordings, ...recovered];
  return { ...note, body, recordings, recordingsAre: "InText" } satisfies Note;
});

export const loadNotes = Effect.gen(function* () {
  const all = yield* KeyValueStore.KeyValueStore;
  const store = yield* openStore;
  const ids = (yield* all.keys)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => key.slice(PREFIX.length));
  const notes = yield* Effect.forEach(
    ids,
    (id) =>
      // One note that cannot be read must not hide the others. It stays where it is.
      store.get(id).pipe(
        Effect.map(Option.getOrUndefined),
        Effect.flatMap((note) => (note === undefined ? Effect.undefined : tidyUp(note))),
        Effect.tap((note) => (note === undefined ? Effect.void : store.set(id, note))),
        Effect.catch((error) =>
          Effect.logError("A note could not be read", error).pipe(Effect.as(undefined)),
        ),
      ),
    { concurrency: 8 },
  );
  return notes.filter((note) => note !== undefined);
});
