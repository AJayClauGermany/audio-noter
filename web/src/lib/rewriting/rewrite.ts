import { Effect, Match, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

import { Backend, type RewriteError, type Style } from "../platform/backend.ts";
import type { Assistant } from "../settings/settings.svelte.ts";

/** Nothing that answers is at the address. */
class AssistantUnreachable extends Schema.TaggedError<
  AssistantUnreachable,
  { readonly brand: unique symbol }
>()("AssistantUnreachable", { address: Schema.String }) {}

/** It answered with something else than a text, for example because it does not have the model. */
class AssistantFailed extends Schema.TaggedError<
  AssistantFailed,
  { readonly brand: unique symbol }
>()("AssistantFailed", { model: Schema.String }) {}

type RewriteProblem = RewriteError | AssistantFailed | AssistantUnreachable;

const Answer = Schema.Struct({
  choices: Schema.NonEmptyArray(
    Schema.Struct({ message: Schema.Struct({ content: Schema.String }) }),
  ),
});

/** Asks the language model on this computer to rewrite Markdown in a style. */
export const rewrite = Effect.fn("rewrite")(function* (
  markdown: string,
  style: Style,
  { address, model }: Assistant,
) {
  const backend = yield* Backend;
  const { system, user } = yield* backend.prompt(style, markdown);
  const request = HttpClientRequest.post(`${address.replace(/\/+$/u, "")}/chat/completions`).pipe(
    HttpClientRequest.bodyJsonUnsafe({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  );
  const answer = yield* HttpClient.execute(request).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.flatMap(HttpClientResponse.schemaBodyJson(Answer)),
    Effect.timeout("3 minutes"),
    Effect.mapError((error) =>
      error._tag === "HttpClientError" && error.reason._tag === "TransportError"
        ? new AssistantUnreachable({ address })
        : new AssistantFailed({ model }),
    ),
  );
  return yield* backend.readAnswer(answer.choices[0].message.content);
});

export const explainProblem = Match.typeTags<RewriteProblem>()({
  NothingToRewrite: () => "There is no text to rewrite yet.",
  NoAnswer: () => "The language model gave no answer. Try again, or choose another model.",
  AssistantUnreachable: ({ address }) =>
    `No language model answers at ${address}. Start Ollama or another local server, or change the address in the settings.`,
  AssistantFailed: ({ model }) =>
    model === ""
      ? "Choose a language model in the settings first."
      : `The language model “${model}” did not work. Is it installed?`,
});
