import type { Change } from "./files.worker.ts";

/** What waits for an answer of the worker, which answers in order. */
const waiting: ((problem: string | undefined) => void)[] = [];

let worker: Worker | undefined;

const start = () => {
  const started = new Worker(new URL("files.worker.ts", import.meta.url), { type: "module" });
  started.addEventListener("message", ({ data }: MessageEvent<string | undefined>) => {
    waiting.shift()?.(data);
  });
  // It did not even load.
  started.addEventListener("error", ({ message }) => {
    worker = undefined;
    for (const answer of waiting.splice(0)) {
      answer(message || "The browser cannot write files.");
    }
  });
  return started;
};

/** Changes a file in the folder of recordings. */
export const change = (request: Change) =>
  new Promise<void>((resolve, reject) => {
    worker ??= start();
    waiting.push((problem) => {
      if (problem === undefined) {
        resolve();
      } else {
        reject(new Error(problem));
      }
    });
    // oxlint-disable-next-line require-post-message-target-origin -- workers have no origin, only windows do
    worker.postMessage(request);
  });
