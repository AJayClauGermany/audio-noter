import { change } from "./files.ts";
import { describe, fileOf } from "./recordings.ts";
import { Tape } from "./wasm/app_wasm.js";

/** Bytes that are written at once: half a second, which is all that can be lost. */
const WRITE_SIZE = 16_000;

/** Bytes that another thread can have. */
const copy = (bytes: Uint8Array) => new Uint8Array(bytes);

/** Writes sound down while it arrives, because a phone may end the app before the recording does. */
export class SoundFile {
  readonly #name: string;
  readonly #tape: Tape;
  readonly #onFailure: (error: unknown) => void;
  #waiting: Uint8Array[] = [];
  #waitingLength = 0;
  #length = 0;
  #written: Promise<void> = Promise.resolve();
  #failure: { readonly cause: unknown } | undefined;

  constructor(id: string, rate: number, onFailure: (error: unknown) => void) {
    this.#name = fileOf(id);
    this.#tape = new Tape(rate);
    this.#onFailure = onFailure;
    // Says that it is empty until the end is known.
    this.#write(this.#tape.header());
  }

  /** Returns how loud it was. */
  add(samples: Float32Array) {
    const bytes = this.#tape.push(samples);
    this.#waiting.push(bytes);
    this.#waitingLength += bytes.length;
    if (this.#waitingLength >= WRITE_SIZE) {
      this.#writeWaiting();
    }
    return this.#tape.level();
  }

  async close() {
    this.#writeWaiting();
    await this.#written;
    if (this.#failure !== undefined) {
      throw this.#failure.cause;
    }
    await change({ _tag: "Write", name: this.#name, at: 0, bytes: copy(this.#tape.header()) });
    await change({ _tag: "Close", name: this.#name, length: this.#length });
    return describe(this.#tape);
  }

  #writeWaiting() {
    const bytes = new Uint8Array(this.#waitingLength);
    let position = 0;
    for (const piece of this.#waiting) {
      bytes.set(piece, position);
      position += piece.length;
    }
    this.#waiting = [];
    this.#waitingLength = 0;
    this.#write(bytes);
  }

  #write(bytes: Uint8Array) {
    if (this.#failure !== undefined) {
      return;
    }
    const written = change({
      _tag: "Write",
      name: this.#name,
      at: this.#length,
      bytes: copy(bytes),
    });
    this.#length += bytes.length;
    this.#written = Promise.all([this.#written, written]).then(
      () => undefined,
      (cause: unknown) => {
        if (this.#failure === undefined) {
          this.#failure = { cause };
          this.#onFailure(cause);
        }
      },
    );
  }
}
