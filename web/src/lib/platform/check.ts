import { Effect, Equal, Schema } from "effect";

import type { Platform } from "./platform.ts";

class Mismatch extends Schema.TaggedError<Mismatch, { readonly brand: unique symbol }>()(
  "Mismatch",
  {
    actual: Schema.Unknown,
    expected: Schema.Unknown,
  },
) {}

export const expectEqual = (actual: unknown, expected: unknown) =>
  Equal.equals(actual, expected) ? Effect.void : Effect.fail(new Mismatch({ actual, expected }));

/** Something that every platform must do. */
export type Check = Effect.Effect<void, unknown, Platform>;
