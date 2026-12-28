/* tslint:disable */
/* eslint-disable */
/**
 * A `Result`, looking the same as one from a Tauri command.
 */
export type Outcome<T, E> = { status: "ok"; data: T } | { status: "error"; error: E };

/**
 * A note after its text was corrected.
 */
export interface Correction {
    /**
     * The note, in Markdown.
     */
    body: string;
    /**
     * How many corrections were left out, because the person had changed that part of the note.
     */
    missed: number;
}

/**
 * A note in the list.
 */
export interface Entry {
    /**
     * The note.
     */
    id: string;
    /**
     * Its first line. Empty if it has no text.
     */
    title: Fragment[];
    /**
     * What follows the title, or where the search found something.
     */
    preview: Fragment[];
}

/**
 * A part of a transcript that a second model confirmed or not.
 */
export type Passage = { _tag: "Agreed"; words: Word[] } | { _tag: "Disputed"; words: Word[]; alternative: string };

/**
 * A spoken word, with the punctuation that belongs to it.
 */
export interface Word {
    /**
     * How it is written.
     */
    text: string;
    /**
     * When it starts, from the beginning of the recording.
     */
    startMs: number;
    /**
     * When it ends.
     */
    endMs: number;
}

/**
 * A transcript in passages, which together contain each of its words once and in order.
 */
export interface Comparison {
    /**
     * In the order in which they were said.
     */
    passages: Passage[];
}

/**
 * Everything that one model heard in a recording.
 */
export interface Transcript {
    /**
     * In the order in which they were said.
     */
    words: Word[];
}

/**
 * How a note should read.
 */
export type Style = "Polished" | "Formal" | "Casual" | "Structured" | "Tasks";

/**
 * Notes of the same period, with the newest first.
 */
export interface Section {
    /**
     * What they have in common.
     */
    period: Period;
    /**
     * Never empty.
     */
    entries: Entry[];
}

/**
 * Some text, and whether the search found it.
 */
export interface Fragment {
    /**
     * The text.
     */
    text: string;
    /**
     * Whether it is one of the words searched for.
     */
    isMatch: boolean;
}

/**
 * The notes to show.
 */
export interface Listing {
    /**
     * In the order of [`Period`].
     */
    sections: Section[];
}

/**
 * What `prompt` returns.
 */
export type PromptOutcome = Outcome<Prompt, RewriteError>;

/**
 * What `readAnswer` returns.
 */
export type AnswerOutcome = Outcome<string, RewriteError>;

/**
 * What the list needs to know about a note.
 */
export interface NoteSummary {
    /**
     * Identifies it.
     */
    id: string;
    /**
     * What it says, in Markdown.
     */
    body: string;
    /**
     * Everything said in its recordings, even if it was edited out of the body.
     */
    spoken: string;
    /**
     * The folder it is in, if any.
     */
    folder: string | null;
    /**
     * Whether it stays at the top.
     */
    isPinned: boolean;
    /**
     * When it last changed, in seconds since 1970.
     */
    changedAt: number;
}

/**
 * What the notes of a section have in common.
 */
export type Period = "Pinned" | "Today" | "Yesterday" | "LastWeek" | "LastMonth" | "Earlier";

/**
 * What to list.
 */
export interface Browse {
    /**
     * All notes, in any order.
     */
    notes: NoteSummary[];
    /**
     * Only notes in this folder, or all.
     */
    folder: string | null;
    /**
     * Only notes that contain all of these words, or parts of words. Blank for all.
     */
    search: string;
    /**
     * The current time, in seconds since 1970.
     */
    now: number;
    /**
     * How far local time is ahead of UTC.
     */
    utcOffsetMinutes: number;
}

/**
 * What to send to a language model.
 */
export interface Prompt {
    /**
     * How it should behave.
     */
    system: string;
    /**
     * What it should rewrite.
     */
    user: string;
}

/**
 * Why a note could not be rewritten.
 */
export type RewriteError = { _tag: "NothingToRewrite" } | { _tag: "NoAnswer" };


/**
 * See `app_core::browse`.
 */
export function browse(request: Browse): Listing;

/**
 * See `app_core::Transcript::compare`.
 */
export function compare(checked: Transcript, draft: Transcript): Comparison;

/**
 * See `app_core::correct`.
 */
export function correct(body: string, before: Transcript, after: Transcript): Correction;

/**
 * See `app_core::audio::encode_wav`. The desktop app writes recordings in Rust.
 */
export function encodeWav(samples: Float32Array | number[]): Uint8Array;

/**
 * See `app_core::audio::loudness`.
 */
export function loudness(samples: Float32Array | number[]): number;

/**
 * See `app_core::prompt`.
 */
export function prompt(style: Style, markdown: string): PromptOutcome;

/**
 * See `app_core::read_answer`.
 */
export function readAnswer(answer: string): AnswerOutcome;

/**
 * Runs once, when the module loads. Panics and logs go to the browser's console.
 */
export function start(): void;

/**
 * See `app_core::tidy`.
 */
export function tidy(markdown: string): string;

/**
 * See `app_core::audio::waveform`.
 */
export function waveform(levels: Uint8Array | number[]): Uint8Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly browse: (a: any) => [number, number, number];
    readonly compare: (a: any, b: any) => [number, number, number];
    readonly correct: (a: number, b: number, c: any, d: any) => [number, number, number];
    readonly encodeWav: (a: number, b: number) => [number, number];
    readonly loudness: (a: number, b: number) => number;
    readonly prompt: (a: any, b: number, c: number) => [number, number, number];
    readonly readAnswer: (a: number, b: number) => [number, number, number];
    readonly start: () => void;
    readonly tidy: (a: number, b: number) => [number, number];
    readonly waveform: (a: number, b: number) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
