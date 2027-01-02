import { Effect } from "effect";

import { idsIn, markerOf } from "../notes/marker.ts";
import type { Note } from "../notes/note.ts";
import { Backend } from "../platform/backend.ts";
import { readSound } from "./sound.ts";

const isText = (file: File) => /\.(?:md|markdown|txt)$/iu.test(file.name);

/**
 * Reads what a phone sent, or any other files: a note for each text, with the recordings that it
 * names, and one for each other sound. Says which sounds could not be read.
 */
export const readNotes = Effect.fn("readNotes")(function* (files: readonly File[]) {
  const backend = yield* Backend;
  // One after the other, because sound needs much memory.
  const [recordings, problems] = yield* Effect.partition(
    files.filter((file) => !isText(file)),
    (file) => readSound(file),
  );
  const notes: Pick<Note, "body" | "recordings">[] = [];
  let unused = recordings;
  for (const file of files.filter((it) => isText(it))) {
    const text = yield* Effect.promise(() => file.text());
    const body = yield* backend.readIn(
      text,
      unused.map(({ id, name }) => ({ id, name })),
    );
    const named = new Set(idsIn(body));
    notes.push({ body, recordings: unused.filter(({ id }) => named.has(id)) });
    unused = unused.filter(({ id }) => !named.has(id));
  }
  for (const recording of unused) {
    notes.push({ body: markerOf(recording.id), recordings: [recording] });
  }
  return { notes, problems };
});
