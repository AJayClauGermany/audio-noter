import { Effect, Schema } from "effect";

import type { Contents, NoteSummary, Transcript } from "../platform/backend.ts";
import type { Recording } from "../platform/recordings.ts";
import { isInText } from "./marker.ts";

const Word = Schema.Struct({ text: Schema.String, startMs: Schema.Int, endMs: Schema.Int });

const Passage = Schema.Union([
  Schema.TaggedStruct("Agreed", { words: Schema.Array(Word) }),
  Schema.TaggedStruct("Disputed", { words: Schema.Array(Word), alternative: Schema.String }),
]);

/** What is known about what was said. */
const TranscriptionSchema = Schema.Union([
  /** Nothing has listened to it yet. */
  Schema.TaggedStruct("None", {}),
  /** The live model wrote it down. */
  Schema.TaggedStruct("Draft", { words: Schema.Array(Word) }),
  /** A second model heard the whole recording. */
  Schema.TaggedStruct("Checked", { passages: Schema.Array(Passage) }),
]);
type Transcription = typeof TranscriptionSchema.Type;

// Notes from before a field existed get its default.
const NoteRecordingSchema = Schema.Struct({
  /** Its sound is in `Recordings`, under this id. */
  id: Schema.String,
  /** What the person called it. Empty if they did not. */
  name: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed(""))),
  /** In seconds since 1970, if known. */
  addedAt: Schema.NullOr(Schema.Int).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  /** Shown instead of everything that was said, in Markdown. */
  summary: Schema.NullOr(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  /** Someone can delete the sound and keep the words. */
  hasSound: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true))),
  durationMs: Schema.Int,
  waveform: Schema.Array(Schema.Int),
  transcription: TranscriptionSchema,
});
export type NoteRecording = typeof NoteRecordingSchema.Type;

export const NoteSchema = Schema.Struct({
  id: Schema.String,
  /** What it says, in Markdown, with a line for each recording. See `marker.ts`. */
  body: Schema.String,
  /** Where the recordings are. They were above the text before the body had lines for them. */
  recordingsAre: Schema.Literals(["Above", "InText"]).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("Above" as const)),
  ),
  /** Which headings are folded: 0 is the first one in the body. */
  folded: Schema.Array(Schema.Int).pipe(Schema.withDecodingDefaultKey(Effect.succeed([]))),
  folder: Schema.NullOr(Schema.String),
  isPinned: Schema.Boolean,
  /** In seconds since 1970, like `changedAt`. */
  createdAt: Schema.Int,
  changedAt: Schema.Int,
  recordings: Schema.Array(NoteRecordingSchema),
});
export type Note = typeof NoteSchema.Type;

/** A recording that nobody has listened to yet. */
export const newRecording = (
  id: string,
  { durationMs, waveform }: Recording,
  { name, addedAt }: Pick<NoteRecording, "name" | "addedAt">,
): NoteRecording => ({
  id,
  name,
  addedAt,
  summary: null,
  hasSound: true,
  durationMs,
  waveform,
  transcription: { _tag: "None" },
});

export const now = () => Math.floor(Date.now() / 1000);

export const newNote = (folder: string | null): Note => ({
  id: crypto.randomUUID(),
  body: "",
  recordingsAre: "InText",
  folded: [],
  folder,
  isPinned: false,
  createdAt: now(),
  changedAt: now(),
  recordings: [],
});

export const isEmpty = (note: Note) => note.body.trim() === "" && note.recordings.length === 0;

/** Everything that the best model so far heard. */
export const transcriptOf = (transcription: Transcription): Transcript => {
  switch (transcription._tag) {
    case "None":
      return { words: [] };
    case "Draft":
      return { words: [...transcription.words] };
    case "Checked":
      return { words: transcription.passages.flatMap((passage) => passage.words) };
  }
};

/** How many passages nobody has decided on yet. */
export const countDisputed = (transcription: Transcription) =>
  transcription._tag === "Checked"
    ? transcription.passages.filter((passage) => passage._tag === "Disputed").length
    : 0;

/** Ends a dispute, in favour of the words in the text or of the alternative. */
export const settle = (
  transcription: Transcription,
  index: number,
  choice: "Text" | "Alternative",
): Transcription => {
  if (transcription._tag !== "Checked") {
    return transcription;
  }
  const passages = transcription.passages.map((passage, position) => {
    if (position !== index || passage._tag !== "Disputed") {
      return passage;
    }
    if (choice === "Text") {
      return { _tag: "Agreed" as const, words: passage.words };
    }
    // The other model's words have no timing, so they share that of the passage.
    const before = transcription.passages[index - 1]?.words.at(-1)?.endMs ?? 0;
    const startMs = passage.words[0]?.startMs ?? before;
    const endMs = passage.words.at(-1)?.endMs ?? startMs;
    const texts = passage.alternative.split(" ").filter((text) => text !== "");
    return { _tag: "Agreed" as const, words: texts.map((text) => ({ text, startMs, endMs })) };
  });
  return { ...transcription, passages };
};

/** Everything that the recording says, as far as it is known. */
export const spokenIn = ({ transcription }: NoteRecording) =>
  transcriptOf(transcription)
    .words.map((word) => word.text)
    .join(" ");

/** Recordings whose card was taken out of the text. They are kept until someone deletes them. */
export const outsideText = ({ body, recordings }: Note) =>
  recordings.filter(({ id }) => !isInText(body, id));

/** A note as `app-core` knows it. */
export const contentsOf = ({ body, recordings }: Pick<Note, "body" | "recordings">): Contents => ({
  body,
  recordings: recordings.map(({ id, name, summary, transcription, hasSound }) => ({
    id,
    name,
    summary,
    transcript: transcriptOf(transcription),
    hasSound,
  })),
});

export const summarize = (note: Note): NoteSummary => ({
  id: note.id,
  body: note.body,
  recordings: note.recordings.map((recording) => ({
    id: recording.id,
    name: recording.name,
    summary: recording.summary,
    spoken: spokenIn(recording),
  })),
  folder: note.folder,
  isPinned: note.isPinned,
  changedAt: note.changedAt,
});
