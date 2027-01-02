import { Context, type Effect } from "effect";

// Generated from the Rust types.
import type {
  Browse,
  Comparison,
  Contents,
  Detail,
  Document,
  Listing,
  Prompt,
  RewriteError,
  SoundFile,
  Style,
  Transcript,
} from "./web/wasm/app_wasm.js";

export type {
  Contents,
  Detail,
  Document,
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
    /** Finds where recordings belong in the text of a note that has no lines for them yet. */
    readonly place: (contents: Contents) => Effect.Effect<string>;
    /** Writes a note with text in place of its recordings, and comments that name sound files. */
    readonly writeOut: (
      contents: Contents,
      detail: Detail,
      withSound: boolean,
    ) => Effect.Effect<Document>;
    /** Finds where recordings belong in a text that `writeOut` wrote with their sound. */
    readonly readIn: (markdown: string, sounds: SoundFile[]) => Effect.Effect<string>;
    /** Removes sounds like "um" and repeated words, without a language model. */
    readonly tidy: (markdown: string) => Effect.Effect<string>;
    /** What to ask a language model. */
    readonly prompt: (style: Style, markdown: string) => Effect.Effect<Prompt, RewriteError>;
    /** Finds the note in what a language model answered. */
    readonly readAnswer: (answer: string) => Effect.Effect<string, RewriteError>;
  }
>()("web/lib/platform/Backend") {}
