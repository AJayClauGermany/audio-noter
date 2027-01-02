/* tslint:disable */
/* eslint-disable */
/**
 * A `Result`, looking the same as one from a Tauri command.
 */
export type Outcome<T, E> = { status: "ok"; data: T } | { status: "error"; error: E };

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
 * A note that can be read without this app.
 */
export interface Document {
    /**
     * What to call the file, before `.md`.
     */
    name: FileName;
    /**
     * The whole note.
     */
    markdown: string;
    /**
     * The sound files that comments in the text name.
     */
    sounds: SoundFile[];
}

/**
 * A note.
 */
export interface Contents {
    /**
     * Its text, in Markdown.
     */
    body: string;
    /**
     * Its recordings, in any order. Those without a line in the body are not part of the text.
     */
    recordings: Recorded[];
}

/**
 * A part of a transcript that a second model confirmed or not.
 */
export type Passage = { _tag: "Agreed"; words: Word[] } | { _tag: "Disputed"; words: Word[]; alternative: string };

/**
 * A recording of a note.
 */
export interface Recorded {
    /**
     * Identifies it.
     */
    id: string;
    /**
     * What the person called it. Empty if they did not.
     */
    name: string;
    /**
     * A shorter version of what was said, in Markdown.
     */
    summary: string | null;
    /**
     * Everything that was said.
     */
    transcript: Transcript;
    /**
     * Whether its sound still exists.
     */
    hasSound: boolean;
}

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
export type Style = "Summarized" | "Polished" | "Formal" | "Casual" | "Structured" | "Tasks";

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
 * The name of a file, without its extension. Has no characters that a system forbids or that could
 * lead to another folder, whatever it is made from.
 */
export type FileName = string;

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
 * The sound of a recording that belongs next to a document.
 */
export interface SoundFile {
    /**
     * Identifies the recording.
     */
    id: string;
    /**
     * What to call the file, before `.wav`. No two of a document are the same.
     */
    name: FileName;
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
     * What it says, in Markdown, with a line for each recording.
     */
    body: string;
    /**
     * Its recordings, even if they are not in the body.
     */
    recordings: Said[];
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
 * What the list needs to know about a recording.
 */
export interface Said {
    /**
     * Identifies it.
     */
    id: string;
    /**
     * What the person called it. Empty if they did not.
     */
    name: string;
    /**
     * A shorter version of what was said, in Markdown.
     */
    summary: string | null;
    /**
     * Everything that was said.
     */
    spoken: string;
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
 * What to write in place of a recording.
 */
export type Detail = "Summaries" | "Everything" | "SoundOnly";

/**
 * Why a note could not be rewritten.
 */
export type RewriteError = { _tag: "NothingToRewrite" } | { _tag: "NoAnswer" };


/**
 * See `app_core::Tape`. The desktop app uses it in Rust.
 */
export class Tape {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * See `app_core::Tape::duration_ms`.
     */
    durationMs(): number;
    /**
     * See `app_core::Tape::header`.
     */
    header(): Uint8Array;
    /**
     * See `app_core::Tape::level`.
     */
    level(): number;
    /**
     * See `app_core::Tape::new`.
     */
    constructor(rate: number);
    /**
     * See `app_core::Tape::push`.
     */
    push(heard: Float32Array | number[]): Uint8Array;
    /**
     * See `app_core::Tape::waveform`.
     */
    waveform(): Uint8Array;
}

/**
 * See `app_core::browse`.
 */
export function browse(request: Browse): Listing;

/**
 * See `app_core::Transcript::compare`.
 */
export function compare(checked: Transcript, draft: Transcript): Comparison;

/**
 * See `app_core::audio::cut`.
 */
export function cut(samples: Float32Array | number[], most: number): number;

/**
 * See `app_core::audio::decode_pcm`.
 */
export function decodePcm(data: Uint8Array | number[]): Float32Array;

/**
 * See `app_core::audio::is_silent`.
 */
export function isSilent(samples: Float32Array | number[]): boolean;

/**
 * See `app_core::Transcript::from_parts`.
 */
export function joinParts(parts: Transcript): Transcript;

/**
 * See `app_core::place`.
 */
export function place(contents: Contents): string;

/**
 * See `app_core::prompt`.
 */
export function prompt(style: Style, markdown: string): PromptOutcome;

/**
 * See `app_core::read_answer`.
 */
export function readAnswer(answer: string): AnswerOutcome;

/**
 * See `app_core::read_in`.
 */
export function readIn(markdown: string, sounds: SoundFile[]): string;

/**
 * Runs once, when the module loads. Panics and logs go to the browser's console.
 */
export function start(): void;

/**
 * See `app_core::tidy`.
 */
export function tidy(markdown: string): string;

/**
 * See `app_core::write_out`.
 */
export function writeOut(contents: Contents, detail: Detail, with_sound: boolean): Document;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_tape_free: (a: number, b: number) => void;
    readonly browse: (a: any) => [number, number, number];
    readonly compare: (a: any, b: any) => [number, number, number];
    readonly cut: (a: number, b: number, c: number) => number;
    readonly decodePcm: (a: number, b: number) => [number, number];
    readonly isSilent: (a: number, b: number) => number;
    readonly joinParts: (a: any) => [number, number, number];
    readonly place: (a: any) => [number, number, number, number];
    readonly prompt: (a: any, b: number, c: number) => [number, number, number];
    readonly readAnswer: (a: number, b: number) => [number, number, number];
    readonly readIn: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly start: () => void;
    readonly tape_durationMs: (a: number) => number;
    readonly tape_header: (a: number) => [number, number];
    readonly tape_level: (a: number) => number;
    readonly tape_new: (a: number) => [number, number, number];
    readonly tape_push: (a: number, b: number, c: number) => [number, number];
    readonly tape_waveform: (a: number) => [number, number];
    readonly tidy: (a: number, b: number) => [number, number];
    readonly writeOut: (a: any, b: any, c: number) => [number, number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __externref_drop_slice: (a: number, b: number) => void;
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
