import { Context, type Effect } from "effect";

// Generated from the Rust types.
import type {
  Browse,
  Comparison,
  Correction,
  Listing,
  Prompt,
  RewriteError,
  Style,
  Transcript,
} from "./web/wasm/app_wasm.js";

export type {
  Entry,
  Listing,
  NoteSummary,
  Passage,
  Period,
  RewriteError,
  Style,
  Transcript,
  Word,
} from "./web/wasm/app_wasm.js";

/** Your own application logic: `app-core`, in Rust. */
export class Backend extends Context.Service<
  Backend,
  {
    /** Sorts, groups and searches notes. */
    readonly browse: (request: Browse) => Effect.Effect<Listing>;
    /** Finds the words that two models heard differently. */
    readonly compare: (checked: Transcript, draft: Transcript) => Effect.Effect<Comparison>;
    /** Replaces one transcript in a note with another, and keeps what was edited. */
    readonly correct: (
      body: string,
      before: Transcript,
      after: Transcript,
    ) => Effect.Effect<Correction>;
    /** Removes sounds like "um" and repeated words, without a language model. */
    readonly tidy: (markdown: string) => Effect.Effect<string>;
    /** What to ask a language model. */
    readonly prompt: (style: Style, markdown: string) => Effect.Effect<Prompt, RewriteError>;
    /** Finds the note in what a language model answered. */
    readonly readAnswer: (answer: string) => Effect.Effect<string, RewriteError>;
  }
>()("web/lib/platform/Backend") {}
