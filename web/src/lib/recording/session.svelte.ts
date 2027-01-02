import { Effect, Match } from "effect";

import type { Library } from "../notes/library.svelte.ts";
import { newRecording, type NoteRecording, now } from "../notes/note.ts";
import { type Heard, type MicrophoneError, Recorder } from "../platform/recorder.ts";
import { type RecordingError, Recordings } from "../platform/recordings.ts";
import type { AppRuntime } from "../runtime.ts";
import type { Settings } from "../settings/settings.svelte.ts";
import { readNotes } from "./files.ts";
import type { Pipeline } from "./pipeline.svelte.ts";
import { readSound, type UnknownSound } from "./sound.ts";

/** How many levels the live waveform shows. */
const LEVELS = 96;

/** What is happening to the microphone. */
type State =
  | { readonly _tag: "Idle" }
  | { readonly _tag: "Starting"; readonly noteId: string }
  | { readonly _tag: "Stopping"; readonly noteId: string; readonly recordingId: string }
  | {
      readonly _tag: "Recording";
      readonly noteId: string;
      readonly recordingId: string;
      readonly startedAt: number;
      /** Whether the words appear. */
      readonly isLive: boolean;
    };

const explain = Match.typeTags<MicrophoneError | RecordingError | UnknownSound>()({
  MicrophoneUnavailable: ({ message }) => `No microphone can be used: ${message}`,
  MicrophoneBlocked: () =>
    "This app may not use the microphone. Allow it in the settings of your system or browser.",
  RecordingNotSaved: ({ message }) => `The recording could not be saved: ${message}`,
  AlreadyRecording: () => "Something is being recorded already.",
  NotRecording: () => "Nothing is being recorded.",
  RecordingMissing: () => "The recording is gone.",
  RecordingUnusable: ({ message }) => `The recording cannot be used: ${message}`,
  UnknownSound: ({ file }) => `“${file}” is not a sound file that can be read here.`,
});

/** Records into a note. */
export class Session {
  state = $state.raw<State>({ _tag: "Idle" });
  levels = $state.raw<readonly number[]>([]);
  /** The words so far: some are certain, the last ones may still change. */
  text = $state.raw({ committed: "", tentative: "" });
  /** What went wrong last. */
  problem = $state<string>();

  readonly #runtime: AppRuntime;
  readonly #library: Library;
  readonly #settings: Settings;
  readonly #pipeline: Pipeline;

  constructor(runtime: AppRuntime, library: Library, settings: Settings, pipeline: Pipeline) {
    this.#runtime = runtime;
    this.#library = library;
    this.#settings = settings;
    this.#pipeline = pipeline;
  }

  async start(noteId: string) {
    if (this.state._tag !== "Idle") {
      return;
    }
    this.state = { _tag: "Starting", noteId };
    this.levels = [];
    this.text = { committed: "", tentative: "" };
    this.problem = undefined;

    const recordingId = crypto.randomUUID();
    // Someone may press the button as soon as the app opens.
    await this.#settings.loaded;
    const liveModel = this.#settings.installed("Live");
    const onHeard = (heard: Heard) => {
      this.#hear(heard);
    };
    this.problem = await this.#runtime.runPromise(
      Recorder.use((recorder) => recorder.start({ id: recordingId, liveModel, onHeard })).pipe(
        Effect.match({ onSuccess: () => undefined, onFailure: explain }),
      ),
    );
    if (this.problem !== undefined) {
      this.state = { _tag: "Idle" };
      return;
    }
    const startedAt = Date.now();
    this.state = { _tag: "Recording", noteId, recordingId, startedAt, isLive: liveModel !== null };
    // Now rather than at the end, because the person may go on writing.
    this.#library.insertRecording(noteId, recordingId);
    // If the app is closed now, this place in the text is how the recording is found again.
    await this.#library.flush();
  }

  /** Ends the recording and adds it to the note. */
  async stop() {
    const ended = await this.#end();
    if (ended === undefined) {
      return;
    }
    const { noteId, recordingId, recording, draft } = ended;
    if (this.#library.get(noteId) === undefined) {
      this.state = { _tag: "Idle" };
      await this.#forget(recordingId);
      return;
    }
    const kept = newRecording(recordingId, recording, { name: "", addedAt: now() });
    const saved = this.#keep(noteId, {
      ...kept,
      transcription:
        draft === null || draft.words.length === 0
          ? kept.transcription
          : { _tag: "Draft", words: draft.words },
    });
    this.state = { _tag: "Idle" };
    await saved;
    this.#pipeline.add(noteId, recordingId);
  }

  /** Ends the recording and forgets it. */
  async discard() {
    const ended = await this.#end();
    if (ended !== undefined) {
      this.state = { _tag: "Idle" };
      this.#library.takeOut(ended.noteId, ended.recordingId);
      await this.#forget(ended.recordingId);
    }
  }

  /** Adds a sound file to a note, as if it had been recorded. */
  async add(noteId: string, file: File) {
    const result = await this.#runtime.runPromise(
      readSound(file).pipe(Effect.catch((error) => Effect.succeed(explain(error)))),
    );
    if (typeof result === "string") {
      this.problem = result;
      return;
    }
    this.problem = undefined;
    this.#library.insertRecording(noteId, result.id);
    await this.#keep(noteId, result);
    this.#pipeline.add(noteId, result.id);
  }

  /** Makes notes of files. Returns their ids. */
  async bringIn(files: readonly File[], folder: string | null) {
    const { notes, problems } = await this.#runtime.runPromise(readNotes(files));
    this.problem =
      problems.length === 0 ? undefined : problems.map((problem) => explain(problem)).join(" ");
    const added = notes.map((content) => ({ id: this.#library.add(folder, content), content }));
    await this.#library.flush();
    for (const { id, content } of added) {
      for (const recording of content.recordings) {
        this.#pipeline.add(id, recording.id);
      }
    }
    return added.map(({ id }) => id);
  }

  async #end() {
    if (this.state._tag !== "Recording") {
      return undefined;
    }
    const { noteId, recordingId } = this.state;
    this.state = { _tag: "Stopping", noteId, recordingId };
    const finished = await this.#runtime.runPromise(
      Recorder.use((recorder) => recorder.stop).pipe(
        Effect.catch((error) => Effect.succeed(explain(error))),
      ),
    );
    if (typeof finished === "string") {
      this.state = { _tag: "Idle" };
      this.problem = finished;
      this.#library.takeOut(noteId, recordingId);
      return undefined;
    }
    return { noteId, recordingId, ...finished };
  }

  async #keep(noteId: string, recording: NoteRecording) {
    this.#library.update(noteId, ({ recordings }) => ({ recordings: [...recordings, recording] }));
    // The sound is on disk already, so its note should be as well.
    await this.#library.flush();
  }

  async #forget(recordingId: string) {
    await this.#runtime.runPromise(
      Recordings.use((recordings) => recordings.remove(recordingId)).pipe(
        Effect.catch((error) => Effect.logWarning("A recording could not be deleted", error)),
      ),
    );
  }

  #hear(heard: Heard) {
    switch (heard._tag) {
      case "Level":
        this.levels = [...this.levels, heard.level].slice(-LEVELS);
        break;
      case "Text":
        this.text = { committed: heard.committed, tentative: heard.tentative };
        break;
      case "TextFailed":
        this.problem = `There is no live text, but the recording continues: ${heard.message}`;
        break;
      case "Gap":
        this.problem = `Nothing was recorded for ${heard.seconds} seconds, because this device paused the microphone. The recording continues.`;
        break;
      case "Interrupted":
        this.problem = `The microphone stopped: ${heard.message} What was recorded is kept.`;
        break;
    }
  }
}
