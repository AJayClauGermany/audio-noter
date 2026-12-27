import type { Word } from "../platform/backend.ts";

export const textOf = (words: readonly Word[]) => words.map((word) => word.text).join(" ");
