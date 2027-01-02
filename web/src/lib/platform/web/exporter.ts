import { Effect, Layer } from "effect";

import type { Document } from "../backend.ts";
import { type ExportError, Exporter } from "../exporter.ts";
import { Recordings } from "../recordings.ts";

/** How long a browser may need to start a download. */
const START_DELAY = "10 seconds";

const download = Effect.fn("exporter.download")(function* (file: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  yield* Effect.sync(() => {
    URL.revokeObjectURL(link.href);
  }).pipe(Effect.delay(START_DELAY), Effect.forkDetach);
});

const textFile = ({ name, markdown }: Pick<Document, "name" | "markdown">, extension: string) =>
  new File([markdown], `${name}.${extension}`, {
    type: extension === "md" ? "text/markdown" : "text/plain",
  });

const soundFile = (name: string, content: readonly Blob[]) =>
  new File([...content], `${name}.wav`, { type: "audio/wav" });

// Not every browser has it, whatever TypeScript says.
const canShare = (files: File[]) => "canShare" in navigator && navigator.canShare({ files });

/** Chrome shares text, but not if it is called Markdown. */
const extensionToShare = () =>
  canShare([textFile({ name: "Note", markdown: "#" }, "md")]) ? "md" : "txt";

const share = (files: File[]) =>
  Effect.tryPromise({
    try: async () => {
      try {
        await navigator.share({ files });
      } catch (error) {
        const isClosed = error instanceof DOMException && error.name === "AbortError";
        if (!isClosed) {
          throw error;
        }
      }
    },
    catch: (error): ExportError => ({ _tag: "NotExported", message: String(error) }),
  });

/** Downloads each file, or hands them to the system. */
export const WebExporter = Layer.effect(
  Exporter,
  Effect.map(Recordings, (recordings) => {
    const soundsOf = ({ sounds }: Document) =>
      Effect.forEach(sounds, ({ id, name }) =>
        recordings.load(id).pipe(
          Effect.map((content) => soundFile(name, [content])),
          Effect.mapError((): ExportError => ({ _tag: "SoundMissing", name })),
        ),
      );
    return {
      save: Effect.fn("exporter.save")(function* (content: Document) {
        const sounds = yield* soundsOf(content);
        yield* Effect.forEach([textFile(content, "md"), ...sounds], download);
        return "your downloads";
      }),
      share: canShare([soundFile("Sound", [])])
        ? Effect.fn("exporter.share")(function* (content: Document) {
            const sounds = yield* soundsOf(content);
            yield* share([textFile(content, extensionToShare()), ...sounds]);
          })
        : null,
    };
  }),
);
