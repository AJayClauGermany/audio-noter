import { Context, type Effect } from "effect";

/** What the app keeps. Notes are in one file, with the folders and settings. */
type Kept = "Notes" | "Recordings" | "Models";

export interface Place {
  readonly kept: Kept;
  readonly path: string;
}

/** Why a folder could not be shown. */
interface PlaceError {
  readonly _tag: "PlaceNotShown";
  readonly message: string;
}

/** Where the app keeps things on this computer. */
export class Places extends Context.Service<
  Places,
  {
    /** None in browsers, which do not say where. */
    readonly all: Effect.Effect<readonly Place[], PlaceError>;
    /** Shows the folder in the system's file manager. */
    readonly open: (kept: Kept) => Effect.Effect<void, PlaceError>;
  }
>()("web/lib/platform/Places") {}
