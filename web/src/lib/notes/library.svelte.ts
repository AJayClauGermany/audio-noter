import { Effect, Option, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";

import { Backend } from "../platform/backend.ts";
import { Recordings } from "../platform/recordings.ts";
import type { AppRuntime } from "../runtime.ts";
import {
  idsIn,
  isInText,
  markerOf,
  withoutRecording,
  withRecording,
  withTextBelow,
} from "./marker.ts";
import { contentsOf, newNote, type Note, type NoteRecording, NoteSchema, now } from "./note.ts";

const PREFIX = "note:";

const FOLDERS = "folders";

/** How long to wait for more typing before a note is written to disk. */
const SAVE_DELAY = "400 millis";

const openStore = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(KeyValueStore.prefix(store, PREFIX), NoteSchema),
);

const openFolders = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(store, Schema.Array(Schema.String)),
);

const loadFolders = Effect.flatMap(openFolders, (store) => store.get(FOLDERS)).pipe(
  Effect.map(Option.getOrElse((): readonly string[] => [])),
);

/** Gives recordings their place in the text, and removes places of recordings that never ended. */
const tidyUp = Effect.fn("tidyUp")(function* (note: Note) {
  const isOld = note.recordingsAre === "Above" && note.recordings.length > 0;
  const placed = isOld
    ? yield* Backend.use((backend) => backend.place(contentsOf(note)))
    : note.body;
  const lost = idsIn(placed).filter((id) => note.recordings.every((it) => it.id !== id));
  const body = lost.reduce((text, id) => withoutRecording(text, id), placed);
  return { ...note, body, recordingsAre: "InText" } satisfies Note;
});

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
        Effect.flatMap((note) => (note === undefined ? Effect.undefined : tidyUp(note))),
        Effect.catch((error) =>
          Effect.logError("A note could not be read", error).pipe(Effect.as(undefined)),
        ),
      ),
    { concurrency: 8 },
  );
  return notes.filter((note) => note !== undefined);
});

/** The place in a note where someone is writing. */
interface Cursor {
  readonly noteId: string;
  readonly insert: (recordingId: string) => void;
}

/** All notes. Changes appear at once, and are saved shortly after. */
export class Library {
  notes = $state.raw<readonly Note[]>([]);
  /** Whether saving works. If not, the person has to know. */
  isSaved = $state(true);
  /** Set while a note is open. */
  cursor: Cursor | undefined;
  /** Every folder, from A to Z. */
  readonly folders = $derived.by(() => {
    const used = this.notes.flatMap(({ folder }) => folder ?? []);
    return [...new Set([...this.#kept, ...used])].toSorted((a, b) => a.localeCompare(b));
  });

  /** Folders that stay even if they are empty. */
  #kept = $state.raw<readonly string[]>([]);

  readonly #runtime: AppRuntime;
  /** Notes with changes that are not saved yet, and how to stop waiting. */
  readonly #unsaved = new Map<string, AbortController>();

  constructor(runtime: AppRuntime) {
    this.#runtime = runtime;
  }

  async load() {
    const [loaded, kept] = await this.#runtime.runPromise(
      Effect.all([
        loadNotes.pipe(
          Effect.catch((error) =>
            Effect.logError("The notes could not be read", error).pipe(Effect.as([])),
          ),
        ),
        loadFolders.pipe(
          Effect.catch((error) =>
            Effect.logError("The folders could not be read", error).pipe(Effect.as([])),
          ),
        ),
      ]),
    );
    // Someone may have started a note or a folder already.
    this.notes = [...this.notes, ...loaded];
    this.#kept = [...this.#kept, ...kept];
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

  /** Puts the card of a recording where someone is writing, or at the end of the note. */
  insertRecording(noteId: string, recordingId: string) {
    const note = this.get(noteId);
    if (note === undefined || isInText(note.body, recordingId)) {
      return;
    }
    if (this.cursor?.noteId === noteId) {
      this.cursor.insert(recordingId);
    } else {
      this.write(noteId, withRecording(note.body, recordingId));
    }
  }

  /** Takes the card of a recording out of the text, and nothing else. */
  takeOut(noteId: string, recordingId: string) {
    const note = this.get(noteId);
    if (note !== undefined && isInText(note.body, recordingId)) {
      this.write(noteId, withoutRecording(note.body, recordingId));
    }
  }

  /** Writes everything that was said below the card, for someone who wants to edit it. */
  async addAsText(noteId: string, recordingId: string) {
    const recording = this.get(noteId)?.recordings.find(({ id }) => id === recordingId);
    if (recording === undefined) {
      return;
    }
    const contents = contentsOf({ body: markerOf(recordingId), recordings: [recording] });
    const { markdown } = await this.#runtime.runPromise(
      Backend.use((backend) => backend.writeOut(contents, "Everything", false)),
    );
    const note = this.get(noteId);
    if (note !== undefined) {
      this.write(noteId, withTextBelow(note.body, recordingId, markdown.trim()));
    }
  }

  /** Makes a folder, or keeps one that exists. */
  async addFolder(name: string) {
    await this.#keepFolders([...new Set([...this.folders, name])]);
  }

  /** Deletes a folder. Its notes stay, without one. */
  async removeFolder(name: string) {
    for (const { id } of this.notes.filter(({ folder }) => folder === name)) {
      this.update(id, () => ({ folder: null }));
    }
    await this.#keepFolders(this.folders.filter((folder) => folder !== name));
  }

  /** Moves a note. The folder it leaves stays, even if that was its last note. */
  async move(id: string, folder: string | null) {
    const kept = [...this.folders, ...(folder === null ? [] : [folder])];
    this.update(id, () => ({ folder }));
    await this.#keepFolders([...new Set(kept)]);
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

  /** Deletes the sound of a recording, and keeps what was said. */
  async removeSound(noteId: string, recordingId: string) {
    this.updateRecording(noteId, recordingId, () => ({ hasSound: false }));
    await this.#run(Recordings.use((recordings) => recordings.remove(recordingId)));
  }

  async removeRecording(noteId: string, recordingId: string) {
    this.takeOut(noteId, recordingId);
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

  async #keepFolders(folders: readonly string[]) {
    this.#kept = folders;
    await this.#run(Effect.flatMap(openFolders, (store) => store.set(FOLDERS, folders)));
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
