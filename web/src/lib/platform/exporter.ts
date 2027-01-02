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
    /**
     * Hands a document and its sound files to another app or device, with the menu that the system has
     * for it. Someone may close that, which is no error. Null where there is none.
     */
    readonly share: ((document: Document) => Effect.Effect<void, ExportError>) | null;
  }
>()("web/lib/platform/Exporter") {}
