import { Schema } from "effect";

import type { NoteSummary, Transcript } from "../platform/backend.ts";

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
  /** A second model heard the whole recording, and `missed` corrections did not fit the note. */
  Schema.TaggedStruct("Checked", { passages: Schema.Array(Passage), missed: Schema.Int }),
]);
type Transcription = typeof TranscriptionSchema.Type;

const NoteRecordingSchema = Schema.Struct({
  /** Its sound is in `Recordings`, under this id. */
  id: Schema.String,
  durationMs: Schema.Int,
  waveform: Schema.Array(Schema.Int),
  transcription: TranscriptionSchema,
});
export type NoteRecording = typeof NoteRecordingSchema.Type;

export const NoteSchema = Schema.Struct({
  id: Schema.String,
  /** What it says, in Markdown. */
  body: Schema.String,
  folder: Schema.NullOr(Schema.String),
  isPinned: Schema.Boolean,
  /** In seconds since 1970, like `changedAt`. */
  createdAt: Schema.Int,
  changedAt: Schema.Int,
  recordings: Schema.Array(NoteRecordingSchema),
});
export type Note = typeof NoteSchema.Type;

export const now = () => Math.floor(Date.now() / 1000);

export const newNote = (folder: string | null): Note => ({
  id: crypto.randomUUID(),
  body: "",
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

export const summarize = (note: Note): NoteSummary => ({
  id: note.id,
  body: note.body,
  spoken: note.recordings
    .flatMap((recording) => transcriptOf(recording.transcription).words)
    .map((word) => word.text)
    .join(" "),
  folder: note.folder,
  isPinned: note.isPinned,
  changedAt: note.changedAt,
});
