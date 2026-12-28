import { Effect, Match } from "effect";
import { SvelteMap } from "svelte/reactivity";

import type { Library } from "../notes/library.svelte.ts";
import { type NoteRecording, transcriptOf } from "../notes/note.ts";
import { Backend, type Transcript } from "../platform/backend.ts";
import { type TranscribeError, Transcriber } from "../platform/transcriber.ts";
import { explainProblem, rewrite } from "../rewriting/rewrite.ts";
import type { AppRuntime } from "../runtime.ts";
import type { AfterRecording, Settings } from "../settings/settings.svelte.ts";

/** What is happening to a recording. Recordings that are done have none. */
type Progress =
  | { readonly _tag: "Waiting" | "Checking" | "Rewriting" }
  | { readonly _tag: "Failed"; readonly message: string };

const explain = Match.typeTags<TranscribeError>()({
  ModelMissing: () => "The speech model is not installed.",
  RecordingMissing: () => "The sound of this recording is gone.",
  RecordingUnusable: ({ message }) => `This recording cannot be read: ${message}`,
  ModelFailed: ({ message }) => `The speech model failed: ${message}`,
});

/** Listens to each recording a second time, and then changes its text as the settings say. */
export class Pipeline {
  /** By the id of the recording. */
  readonly progress = new SvelteMap<string, Progress>();

  readonly #runtime: AppRuntime;
  readonly #library: Library;
  readonly #settings: Settings;
  /** Ends when all work so far is done. Models need all processors, so one recording at a time. */
  #queue: Promise<void> = Promise.resolve();

  constructor(runtime: AppRuntime, library: Library, settings: Settings) {
    this.#runtime = runtime;
    this.#library = library;
    this.#settings = settings;
  }

  /** Continues with what was not done when the app was closed. */
  resume() {
    for (const note of this.#library.notes) {
      for (const recording of note.recordings) {
        if (recording.transcription._tag !== "Checked") {
          this.add(note.id, recording.id, "Unchanged");
        }
      }
    }
  }

  add(noteId: string, recordingId: string, then = this.#settings.choices.afterRecording) {
    if (this.#settings.installed("Checking") === null && then === "Unchanged") {
      return;
    }
    this.progress.set(recordingId, { _tag: "Waiting" });
    this.#queue = this.#process(this.#queue, noteId, recordingId, then);
  }

  async #process(
    previous: Promise<void>,
    noteId: string,
    recordingId: string,
    then: AfterRecording,
  ) {
    await previous;
    const problem =
      (await this.#check(noteId, recordingId)) ?? (await this.#rewrite(noteId, recordingId, then));
    if (problem === undefined) {
      this.progress.delete(recordingId);
    } else {
      this.progress.set(recordingId, { _tag: "Failed", message: problem });
    }
  }

  #find(noteId: string, recordingId: string): NoteRecording | undefined {
    return this.#library.get(noteId)?.recordings.find(({ id }) => id === recordingId);
  }

  /** Returns what went wrong, if something did. */
  async #check(noteId: string, recordingId: string): Promise<string | undefined> {
    const model = this.#settings.installed("Checking");
    const recording = this.#find(noteId, recordingId);
    if (model === null || recording === undefined) {
      return undefined;
    }
    this.progress.set(recordingId, { _tag: "Checking" });
    const draft = transcriptOf(recording.transcription);
    const result = await this.#runtime.runPromise(
      Effect.gen(function* () {
        const checked = yield* Transcriber.use((it) => it.transcribe(recordingId, model));
        // Without a draft there is nothing to compare with.
        const reference = draft.words.length === 0 ? checked : draft;
        const { passages } = yield* Backend.use((it) => it.compare(checked, reference));
        return { checked, passages };
      }).pipe(Effect.catch((error) => Effect.succeed(explain(error)))),
    );
    if (typeof result === "string") {
      return result;
    }
    await this.#library.transcribe(noteId, recordingId, result.checked, (missed) => ({
      _tag: "Checked",
      passages: result.passages,
      missed,
    }));
    return undefined;
  }

  /** Returns what went wrong, if something did. */
  async #rewrite(
    noteId: string,
    recordingId: string,
    style: AfterRecording,
  ): Promise<string | undefined> {
    const recording = this.#find(noteId, recordingId);
    if (style === "Unchanged" || recording === undefined) {
      return undefined;
    }
    this.progress.set(recordingId, { _tag: "Rewriting" });
    const { assistant } = this.#settings.choices;
    const transcript = transcriptOf(recording.transcription);
    const result = await this.#runtime.runPromise(
      Effect.gen(function* () {
        const backend = yield* Backend;
        const { body: spoken } = yield* backend.correct("", nothing, transcript);
        const text = yield* style === "Tidied"
          ? backend.tidy(spoken)
          : rewrite(spoken, style, assistant);
        return { spoken, text };
      }).pipe(Effect.catch((error) => Effect.succeed(explainProblem(error)))),
    );
    if (typeof result === "string") {
      return result;
    }
    const [before, after, ...others] = this.#library.get(noteId)?.body.split(result.spoken) ?? [];
    // Leaves text alone that was edited since, or that is there twice.
    if (before !== undefined && after !== undefined && others.length === 0) {
      this.#library.write(noteId, `${before}${result.text}${after}`);
    }
    return undefined;
  }
}

const nothing: Transcript = { words: [] };
