// Runs on the browser's audio thread, which has its own globals. TypeScript does not know them.
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare const registerProcessor: (name: string, processor: typeof AudioWorkletProcessor) => void;
/** How many samples there are in a second. */
declare const sampleRate: number;

/** Hands on what the microphone hears, about twenty times a second. */
class Microphone extends AudioWorkletProcessor {
  #samples = new Float32Array(Math.ceil(sampleRate / 20));
  #length = 0;

  process([input]: Float32Array[][]) {
    for (const sample of input?.[0] ?? []) {
      this.#samples[this.#length] = sample;
      this.#length += 1;
      if (this.#length === this.#samples.length) {
        const piece = { samples: this.#samples, at: Date.now() };
        // oxlint-disable-next-line require-post-message-target-origin -- ports have no origin, only windows do
        this.port.postMessage(piece, [this.#samples.buffer]);
        this.#samples = new Float32Array(Math.ceil(sampleRate / 20));
        this.#length = 0;
      }
    }
    return true;
  }
}

registerProcessor("microphone", Microphone);
