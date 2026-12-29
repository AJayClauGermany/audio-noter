import { Effect, Layer } from "effect";
import { KeyValueStore } from "effect/persistence";

import type { Note, NoteRecording } from "../notes/note.ts";
import { CHECKED } from "./voice.ts";

const HOUR = 3600;

const recording = (
  id: string,
  name: string,
  minutes: number,
  summary: string | null = null,
): NoteRecording => ({
  id,
  name,
  addedAt: Math.floor(Date.now() / 1000) - minutes * HOUR,
  summary,
  hasSound: true,
  durationMs: minutes * 60_000,
  waveform: Array.from({ length: 160 }, (_, bar) =>
    Math.round(50 + 30 * Math.sin(bar / 5) * Math.sin(bar * 1.3)),
  ),
  transcription: {
    _tag: "Checked",
    passages: [{ _tag: "Agreed", words: CHECKED.words }],
  },
});

const note = (
  id: string,
  hoursAgo: number,
  body: string,
  extra: Partial<Note> = {},
): readonly [string, string] => {
  const then = Math.floor(Date.now() / 1000) - hoursAgo * HOUR;
  const complete: Note = {
    id,
    body,
    recordingsAre: "InText",
    folded: [],
    folder: null,
    isPinned: false,
    createdAt: then,
    changedAt: then,
    recordings: [],
    ...extra,
  };
  return [`note:${id}`, JSON.stringify(complete)];
};

const NOTES = [
  note(
    "house",
    0,
    "# Renovation\n\n## To do\n\n- [x] Measure the kitchen\n- [ ] Call the plumber about the boiler\n- [ ] Choose tiles\n\n## What Ada said\n\n![](recording:a)\n\nThe wall between the kitchen and the hall is **not** load-bearing, so it can go. She will send an offer *by Friday*.",
    {
      isPinned: true,
      folder: "Home",
      recordings: [
        recording("a", "Call with Ada", 2, "Ada wants to know where the **boiler** goes."),
      ],
    },
  ),
  note(
    "talk",
    3,
    "Idea for the talk: start with the mistake, and only then explain the rule.\n\n![](recording:b)",
    {
      folder: "Work",
      recordings: [recording("b", "", 1)],
    },
  ),
  note("shopping", 26, "- [ ] Oat milk\n- [ ] Lemons\n- [ ] Batteries", { folder: "Home" }),
  note(
    "interview",
    80,
    "# Interview with Zoë\n\nShe would rather have fewer features that work.\n\n![](recording:c)\n\n![](recording:d)",
    {
      folder: "Work",
      recordings: [recording("c", "First half", 31), recording("d", "Second half", 12)],
    },
  ),
  note("book", 700, "Read the chapter about attention again."),
];

/** A library with some notes, which forgets changes when the page is reloaded. */
export const library = Layer.sync(KeyValueStore.KeyValueStore, () => {
  const values = new Map(NOTES);
  return KeyValueStore.makeStringOnly({
    get: (key) => Effect.sync(() => values.get(key)),
    set: (key, value) => Effect.sync(() => void values.set(key, value)),
    remove: (key) => Effect.sync(() => void values.delete(key)),
    clear: Effect.sync(() => {
      values.clear();
    }),
    keys: Effect.sync(() => [...values.keys()]),
    size: Effect.sync(() => values.size),
  });
});
