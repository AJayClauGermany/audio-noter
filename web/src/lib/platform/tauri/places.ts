import { Effect, Layer } from "effect";

import { call } from "../command.ts";
import { Places } from "../places.ts";
import { commands } from "./bindings.ts";

export const TauriPlaces = Layer.succeed(Places, {
  all: call("places.all", () => commands.places()),
  open: (kept) => call("places.open", () => commands.placeOpen(kept)).pipe(Effect.asVoid),
});
