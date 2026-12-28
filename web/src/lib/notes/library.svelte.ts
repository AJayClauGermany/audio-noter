import { Effect, Option } from "effect";
import { KeyValueStore } from "effect/persistence";

import type { Transcript } from "../platform/backend.ts";
import { Backend } from "../platform/backend.ts";
import { Recordings } from "../platform/recordings.ts";
import type { AppRuntime } from "../runtime.ts";
import { newNote, type Note, type NoteRecording, NoteSchema, now, transcriptOf } from "./note.ts";

const PREFIX = "note:";

/** How long to wait for more typing before a note is written to disk. */
const SAVE_DELAY = "400 millis";

const openStore = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(KeyValueStore.prefix(store, PREFIX), NoteSchema),
);

const loadNotes = Effect.gen(function* () {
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
        Effect.catch((error) =>
          Effect.logError("A note could not be read", error).pipe(Effect.as(undefined)),
        ),
      ),
    { concurrency: 8 },
  );
  return notes.filter((note) => note !== undefined);
});

/** All notes. Changes appear at once, and are saved shortly after. */
export class Library {
  notes = $state.raw<readonly Note[]>([]);
  /** Whether saving works. If not, the person has to know. */
  isSaved = $state(true);

  readonly #runtime: AppRuntime;
  /** Notes with changes that are not saved yet, and how to stop waiting. */
  readonly #unsaved = new Map<string, AbortController>();

  constructor(runtime: AppRuntime) {
    this.#runtime = runtime;
  }

  async load() {
    const loaded = await this.#runtime.runPromise(
      loadNotes.pipe(
        Effect.catch((error) =>
          Effect.logError("The notes could not be read", error).pipe(Effect.as([])),
        ),
      ),
    );
    // Someone may have started a note already.
    this.notes = [...this.notes, ...loaded];
  }

  get(id: string) {
    return this.notes.find((note) => note.id === id);
  }

  create(folder: string | null): Note {
    const note = newNote(folder);
    this.notes = [note, ...this.notes];
    this.#saveSoon(note.id);
    return note;
  }

  /** Changes a note, if it still exists. */
  update(id: string, change: (note: Note) => Partial<Note>) {
    this.notes = this.notes.map((note) => (note.id === id ? { ...note, ...change(note) } : note));
    this.#saveSoon(id);
  }

  write(id: string, body: string) {
    this.update(id, () => ({ body, changedAt: now() }));
  }

  updateRecording(
    noteId: string,
    recordingId: string,
    change: (recording: NoteRecording) => Partial<NoteRecording>,
  ) {
    this.update(noteId, ({ recordings }) => ({
      recordings: recordings.map((recording) =>
        recording.id === recordingId ? { ...recording, ...change(recording) } : recording,
      ),
    }));
  }

  /**
   * Replaces what a recording is known to say, both in its card and in the note, where it keeps what
   * the person changed. `replacement` gets how many corrections did not fit the note.
   */
  async transcribe(
    noteId: string,
    recordingId: string,
    after: Transcript,
    replacement: (missed: number) => NoteRecording["transcription"],
  ) {
    const recording = this.get(noteId)?.recordings.find(({ id }) => id === recordingId);
    if (recording === undefined) {
      return;
    }
    const before = transcriptOf(recording.transcription);
    // Someone can type while Rust answers. Then the answer is about a note that is gone, so ask again.
    for (;;) {
      const body = this.get(noteId)?.body;
      if (body === undefined) {
        return;
      }
      // oxlint-disable-next-line no-await-in-loop -- every attempt depends on the one before
      const correction = await this.#runtime.runPromise(
        Backend.use((backend) => backend.correct(body, before, after)),
      );
      if (this.get(noteId)?.body === body) {
        this.updateRecording(noteId, recordingId, () => ({
          transcription: replacement(correction.missed),
        }));
        if (correction.body !== body) {
          this.write(noteId, correction.body);
        }
        return;
      }
    }
  }

  /** Deletes a note and its recordings for good. */
  async remove(id: string) {
    const note = this.get(id);
    this.#unsaved.get(id)?.abort();
    this.#unsaved.delete(id);
    this.notes = this.notes.filter((other) => other.id !== id);
    await this.#run(
      Effect.gen(function* () {
        const store = yield* openStore;
        yield* store.remove(id);
        const recordings = yield* Recordings;
        yield* Effect.forEach(note?.recordings ?? [], ({ id: recording }) =>
          recordings.remove(recording),
        );
      }),
    );
  }

  async removeRecording(noteId: string, recordingId: string) {
    this.update(noteId, ({ recordings }) => ({
      recordings: recordings.filter(({ id }) => id !== recordingId),
    }));
    await this.#run(Recordings.use((recordings) => recordings.remove(recordingId)));
  }

  /** Saves everything now, for when the window may close. */
  async flush() {
    const ids = [...this.#unsaved.keys()];
    for (const waiting of this.#unsaved.values()) {
      waiting.abort();
    }
    this.#unsaved.clear();
    await Promise.all(ids.map((id) => this.#save(id)));
  }

  #saveSoon(id: string) {
    this.#unsaved.get(id)?.abort();
    const waiting = new AbortController();
    this.#unsaved.set(id, waiting);
    void this.#runtime
      .runPromiseExit(Effect.sleep(SAVE_DELAY), { signal: waiting.signal })
      .then(() => {
        if (waiting.signal.aborted) {
          return undefined;
        }
        this.#unsaved.delete(id);
        return this.#save(id);
      });
  }

  async #save(id: string) {
    const note = this.get(id);
    if (note !== undefined) {
      await this.#run(Effect.flatMap(openStore, (store) => store.set(id, note)));
    }
  }

  async #run(work: Effect.Effect<void, unknown, KeyValueStore.KeyValueStore | Recordings>) {
    this.isSaved = await this.#runtime.runPromise(
      work.pipe(
        Effect.as(true),
        Effect.catch((error) =>
          Effect.logError("A change could not be saved", error).pipe(Effect.as(false)),
        ),
      ),
    );
  }
}
