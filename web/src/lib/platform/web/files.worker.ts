// Runs in a worker, because only there a file can grow in place, and because Safari before version 26
// lets nothing else write files. TypeScript only knows this for projects without pages.
interface OpenFile {
  write: (bytes: Uint8Array<ArrayBuffer>, options: { readonly at: number }) => number;
  truncate: (length: number) => void;
  flush: () => void;
  close: () => void;
}
declare global {
  interface FileSystemFileHandle {
    createSyncAccessHandle: () => Promise<OpenFile>;
  }
}

/** What to do with a file in the folder of recordings. It is open from the first change to `Close`. */
export type Change =
  | {
      readonly _tag: "Write";
      readonly name: string;
      readonly at: number;
      readonly bytes: Uint8Array<ArrayBuffer>;
    }
  /** Ends the file after this many bytes. */
  | { readonly _tag: "Close"; readonly name: string; readonly length: number };

const openFiles = new Map<string, OpenFile>();

const open = async (name: string) => {
  const existing = openFiles.get(name);
  if (existing !== undefined) {
    return existing;
  }
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle("recordings", { create: true });
  const handle = await folder.getFileHandle(name, { create: true });
  const file = await handle.createSyncAccessHandle();
  openFiles.set(name, file);
  return file;
};

const apply = async (change: Change) => {
  const file = await open(change.name);
  if (change._tag === "Write") {
    const written = file.write(change.bytes, { at: change.at });
    if (written < change.bytes.length) {
      throw new Error("There is no space left.");
    }
    // The phone may end the app at any time.
    file.flush();
    return;
  }
  openFiles.delete(change.name);
  file.truncate(change.length);
  file.flush();
  file.close();
};

/** One after the other, in the order in which they came. Answers each with its problem, if any. */
let previous = Promise.resolve();
const answer = async (before: Promise<void>, change: Change) => {
  await before;
  const problem = await apply(change).then(() => undefined, String);
  // oxlint-disable-next-line require-post-message-target-origin -- workers have no origin, only windows do
  postMessage(problem);
};
addEventListener("message", ({ data }: MessageEvent<Change>) => {
  previous = answer(previous, data);
});
