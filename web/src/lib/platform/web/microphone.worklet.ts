// Runs on the browser's audio thread, which has its own globals. TypeScript does not know them.
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare const registerProcessor: (name: string, processor: typeof AudioWorkletProcessor) => void;

/** Hands on what the microphone hears, 128 samples at a time. */
class Microphone extends AudioWorkletProcessor {
  process([input]: Float32Array[][]) {
    const channel = input?.[0];
    if (channel) {
      // oxlint-disable-next-line require-post-message-target-origin -- ports have no origin, only windows do
      this.port.postMessage(channel.slice());
    }
    return true;
  }
}

registerProcessor("microphone", Microphone);
