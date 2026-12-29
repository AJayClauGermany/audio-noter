import { Effect, Layer } from "effect";

import { Exporter } from "../exporter.ts";
import { Recordings } from "../recordings.ts";

/** How long a browser may need to start a download. */
const START_DELAY = "10 seconds";

const download = Effect.fn("exporter.download")(function* (name: string, content: Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  yield* Effect.sync(() => {
    URL.revokeObjectURL(link.href);
  }).pipe(Effect.delay(START_DELAY), Effect.forkDetach);
});

/** Downloads each file. */
export const WebExporter = Layer.effect(
  Exporter,
  Effect.map(Recordings, (recordings) => ({
    save: ({ name, markdown, sounds }) =>
      Effect.gen(function* () {
        const files = yield* Effect.forEach(sounds, (sound) =>
          recordings.load(sound.id).pipe(
            Effect.map((content) => ({ name: `${sound.name}.wav`, content })),
            Effect.mapError(() => ({ _tag: "SoundMissing" as const, name: sound.name })),
          ),
        );
        yield* download(`${name}.md`, new Blob([markdown], { type: "text/markdown" }));
        yield* Effect.forEach(files, (file) => download(file.name, file.content));
        return "your downloads";
      }),
  })),
);
