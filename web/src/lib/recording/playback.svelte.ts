import { Effect } from "effect";
import { tick } from "svelte";

import { Recordings } from "../platform/recordings.ts";
import type { AppRuntime } from "../runtime.ts";

/** Plays one recording, which it only loads once someone wants to hear it. */
export class Playback {
  /** Bound to an `audio` element, like the ones below. */
  element = $state.raw<HTMLAudioElement>();
  isPaused = $state(true);
  seconds = $state(0);
  /** The address of the sound, once it is loaded. */
  source = $state<string>();
  isMissing = $state(false);

  readonly #runtime: AppRuntime;
  readonly #id: string;

  constructor(runtime: AppRuntime, id: string) {
    this.#runtime = runtime;
    this.#id = id;
  }

  /** What is playing or was last, in milliseconds. */
  get now() {
    return this.source === undefined ? undefined : this.seconds * 1000;
  }

  async load() {
    if (this.source !== undefined) {
      return;
    }
    const sound = await this.#runtime.runPromise(
      Recordings.use((recordings) => recordings.load(this.#id)).pipe(
        Effect.catch((error) =>
          Effect.logWarning("A recording could not be played", error).pipe(Effect.as(undefined)),
        ),
      ),
    );
    if (sound === undefined) {
      this.isMissing = true;
    } else {
      this.source = URL.createObjectURL(sound);
      // The element gets the address with the next update, and can then play.
      await tick();
    }
  }

  async toggle() {
    if (this.isPaused) {
      await this.load();
      await this.#play();
    } else {
      this.element?.pause();
    }
  }

  async playFrom(milliseconds: number) {
    await this.load();
    this.seconds = milliseconds / 1000;
    await this.#play();
  }

  /** Frees the memory of the sound. */
  close() {
    if (this.source !== undefined) {
      URL.revokeObjectURL(this.source);
    }
  }

  async #play() {
    const { element } = this;
    if (this.source === undefined || element === undefined) {
      return;
    }
    await this.#runtime.runPromise(
      Effect.tryPromise(() => element.play()).pipe(
        // Someone left the note or paused before it began.
        Effect.catchIf(
          ({ cause }) => cause instanceof DOMException && cause.name === "AbortError",
          () => Effect.void,
        ),
        Effect.catch((error) => Effect.logWarning("A recording could not be played", error)),
      ),
    );
  }
}
