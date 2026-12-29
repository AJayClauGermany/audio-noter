import { Effect, Layer } from "effect";

import { Places } from "../places.ts";

/** Browsers keep everything for this website, and do not say where. */
export const WebPlaces = Layer.succeed(Places, {
  all: Effect.succeed([]),
  open: () => Effect.fail({ _tag: "PlaceNotShown", message: "Browsers do not say where it is." }),
});
