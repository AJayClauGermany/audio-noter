import type { AfterRecording } from "../settings/settings.svelte.ts";

export type RewriteName = Exclude<AfterRecording, "Unchanged">;

/** The ways to rewrite a note, in the order in which they are offered. */
export const STYLES: readonly {
  readonly name: RewriteName;
  readonly label: string;
  readonly description: string;
}[] = [
  { name: "Tidied", label: "Tidy up", description: "Removes “um” and repeated words" },
  { name: "Summarized", label: "Summarise", description: "What matters, in a few sentences" },
  { name: "Polished", label: "Polish", description: "Corrects the text, keeps the tone" },
  { name: "Formal", label: "More formal", description: "As to someone you do not know" },
  { name: "Casual", label: "More casual", description: "As to a friend" },
  { name: "Structured", label: "Structure", description: "Adds headings and lists" },
  { name: "Tasks", label: "Find tasks", description: "Lists only what has to be done" },
];
