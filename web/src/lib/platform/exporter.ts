import { Context, type Effect } from "effect";

import type { Document } from "./backend.ts";

/** Why a note could not be written to a file. */
export type ExportError =
  /** The sound of a recording is gone. Nothing was written. */
  | { readonly _tag: "SoundMissing"; readonly name: string }
  | { readonly _tag: "NotExported"; readonly message: string };

/** Takes notes out of the app. */
export class Exporter extends Context.Service<
  Exporter,
  {
    /**
     * Writes a document and its sound files to where downloads go, without replacing anything. Says
     * where that is.
     */
    readonly save: (document: Document) => Effect.Effect<string, ExportError>;
  }
>()("web/lib/platform/Exporter") {}
