import { Effect, Predicate } from "effect";

type CommandResult<A, E> = { status: "ok"; data: A } | { status: "error"; error: E };

/** Like `call`, for functions in Rust that cannot fail. */
export const compute = <A>(name: string, command: () => A | Promise<A>): Effect.Effect<A> =>
  Effect.promise(async () => {
    const result = await command();
    return result;
  }).pipe(Effect.withSpan(name));

/**
 * Turns a call to Rust, through Tauri or WebAssembly, into an Effect. Tagged errors are typed.
 * Anything else, such as a panic or the plain strings Tauri rejects with when a command is missing
 * or not permitted, is a bug and becomes a defect. `mask slow` lists calls by their name.
 */
export const call = <A, E extends { readonly _tag: string }>(
  name: string,
  command: () => CommandResult<A, E> | Promise<CommandResult<A, E>>,
): Effect.Effect<A, E> =>
  compute(name, command).pipe(
    Effect.flatMap((result) => {
      if (result.status === "ok") {
        return Effect.succeed(result.data);
      }
      return Predicate.hasProperty(result.error, "_tag")
        ? Effect.fail(result.error)
        : Effect.die(result.error);
    }),
  );
