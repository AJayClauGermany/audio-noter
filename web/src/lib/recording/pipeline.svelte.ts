import { Effect, Match } from "effect";
import { SvelteMap } from "svelte/reactivity";

import type { Library } from "../notes/library.svelte.ts";
import { markerOf } from "../notes/marker.ts";
import { contentsOf, type NoteRecording, transcriptOf } from "../notes/note.ts";
import { Backend } from "../platform/backend.ts";
import { type TranscribeError, Transcriber } from "../platform/transcriber.ts";
import { explainProblem, rewrite } from "../rewriting/rewrite.ts";
import type { AppRuntime } from "../runtime.ts";
import type { AfterRecording, Settings } from "../settings/settings.svelte.ts";

/** What is happening to a recording. Recordings that are done have none. */
export type Progress =
  | { readonly _tag: "Waiting" | "Checking" | "Rewriting" }
  /** `style` is what should have happened to its text, for trying again. */
  | { readonly _tag: "Failed"; readonly message: string; readonly style: AfterRecording };

const explain = Match.typeTags<TranscribeError>()({
  ModelMissing: () => "The speech model is not installed.",
  RecordingMissing: () => "The sound of this recording is gone.",
  RecordingUnusable: ({ message }) => `This recording cannot be read: ${message}`,
  ModelFailed: ({ message }) => `The speech model failed: ${message}`,
});

/** Listens to each recording a second time, and then shortens its text as the settings say. */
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
        if (isUnchecked(recording)) {
          this.add(note.id, recording.id, "Unchanged");
        }
      }
    }
  }

  /**
   * Checks a recording, unless that happened already, and then fills its summary with its text in
   * another style.
   */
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
      this.progress.set(recordingId, { _tag: "Failed", message: problem, style: then });
    }
  }

  #find(noteId: string, recordingId: string): NoteRecording | undefined {
    return this.#library.get(noteId)?.recordings.find(({ id }) => id === recordingId);
  }

  /** Returns what went wrong, if something did. */
  async #check(noteId: string, recordingId: string): Promise<string | undefined> {
    const model = this.#settings.installed("Checking");
    const recording = this.#find(noteId, recordingId);
    if (model === null || recording === undefined || !isUnchecked(recording)) {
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
        return passages;
      }).pipe(Effect.catch((error) => Effect.succeed(explain(error)))),
    );
    if (typeof result === "string") {
      return result;
    }
    this.#library.updateRecording(noteId, recordingId, () => ({
      transcription: { _tag: "Checked", passages: result },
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
    if (
      style === "Unchanged" ||
      recording === undefined ||
      transcriptOf(recording.transcription).words.length === 0
    ) {
      return undefined;
    }
    this.progress.set(recordingId, { _tag: "Rewriting" });
    const { assistant } = this.#settings.choices;
    const contents = contentsOf({ body: markerOf(recordingId), recordings: [recording] });
    const result = await this.#runtime.runPromise(
      Effect.gen(function* () {
        const backend = yield* Backend;
        const { markdown: spoken } = yield* backend.writeOut(contents, "Everything", false);
        const text = yield* style === "Tidied"
          ? backend.tidy(spoken)
          : rewrite(spoken, style, assistant);
        return { summary: text.trim() === spoken.trim() ? null : text };
      }).pipe(Effect.catch((error) => Effect.succeed(explainProblem(error)))),
    );
    if (typeof result === "string") {
      return result;
    }
    this.#library.updateRecording(noteId, recordingId, () => result);
    return undefined;
  }
}

const isUnchecked = ({ transcription, hasSound }: NoteRecording) =>
  transcription._tag !== "Checked" && hasSound;
