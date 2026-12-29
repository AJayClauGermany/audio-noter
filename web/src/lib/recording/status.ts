import { countDisputed, type NoteRecording } from "../notes/note.ts";
import type { Progress } from "./pipeline.svelte.ts";

const describeProgress = (progress: Progress, { transcription }: NoteRecording) => {
  switch (progress._tag) {
    case "Waiting":
      return "Waiting to be checked";
    case "Checking":
      return transcription._tag === "None" ? "Transcribing…" : "Listening again…";
    case "Rewriting":
      return "Rewriting…";
    case "Failed":
      return progress.message;
  }
};

/** How far the text of a recording can be trusted, or what is happening to it. */
export const describe = (
  recording: NoteRecording,
  progress: Progress | undefined,
  canTranscribe: boolean,
) => {
  if (progress !== undefined) {
    return describeProgress(progress, recording);
  }
  switch (recording.transcription._tag) {
    case "None":
      return canTranscribe
        ? "Not transcribed. Download a speech model in the settings."
        : "Transcribing needs the desktop app.";
    case "Draft":
      return "Written down live, not checked";
    case "Checked": {
      const disputed = countDisputed(recording.transcription);
      return disputed === 0
        ? "Checked"
        : `${disputed} ${disputed === 1 ? "place" : "places"} to check`;
    }
  }
};
