import { Effect, Option, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";

import {
  type DownloadError,
  type Model,
  type ModelInfo,
  type Purpose,
  Transcriber,
} from "../platform/transcriber.ts";
import type { AppRuntime } from "../runtime.ts";

const KEY = "settings";

const ModelName = Schema.Literals([
  "ParakeetUnified",
  "NemotronStreaming",
  "CohereNano",
  "Cohere",
  "WhisperBase",
  "WhisperTiny",
]);

const ChoicesSchema = Schema.Struct({
  /** Which model writes along, if it is installed. */
  Live: Schema.NullOr(ModelName),
  /** Which model checks each recording, if it is installed. */
  Checking: Schema.NullOr(ModelName),
  /** What the card of each new recording shows. `Tidied` needs no language model. */
  afterRecording: Schema.Literals([
    "Unchanged",
    "Tidied",
    "Summarized",
    "Polished",
    "Formal",
    "Casual",
    "Structured",
    "Tasks",
  ]),
  /** A server on this computer that speaks OpenAI's protocol, as Ollama, LM Studio and llama.cpp do. */
  assistant: Schema.Struct({ address: Schema.String, model: Schema.String }),
  /** Where the Record button records, while a note is open. */
  recordInto: Schema.Literals(["OpenNote", "NewNote"]).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("OpenNote" as const)),
  ),
  /** Whether the folders are shown next to the notes, where there is space. */
  hasSidebar: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true))),
});
type Choices = typeof ChoicesSchema.Type;
export type AfterRecording = Choices["afterRecording"];
export type Assistant = Choices["assistant"];

const DEFAULTS: Choices = {
  // Parakeet is more accurate, but writes nonsense when it hears anything but English.
  Live: navigator.language.startsWith("en") ? "ParakeetUnified" : "NemotronStreaming",
  Checking: "CohereNano",
  afterRecording: "Unchanged",
  assistant: { address: "http://localhost:11434/v1", model: "" },
  recordInto: "OpenNote",
  hasSidebar: true,
};

const openStore = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(store, ChoicesSchema),
);

type Download =
  | { readonly _tag: "Running"; readonly percent: number }
  | { readonly _tag: "Failed"; readonly error: DownloadError };

/** What the person chose, and which speech models are there. */
export class Settings {
  choices = $state.raw<Choices>(DEFAULTS);
  /** Empty until they are known. */
  models = $state.raw<readonly ModelInfo[]>([]);
  downloads = $state.raw<Partial<Record<Model, Download>>>({});

  /** Resolves once the choices and models are known. */
  readonly loaded: Promise<void>;

  readonly #runtime: AppRuntime;

  constructor(runtime: AppRuntime) {
    this.#runtime = runtime;
    this.loaded = this.#load();
  }

  async #load() {
    this.choices = await this.#runtime.runPromise(
      Effect.flatMap(openStore, (store) => store.get(KEY)).pipe(
        Effect.map(Option.getOrUndefined),
        Effect.catch((error) =>
          Effect.logWarning("The settings could not be read", error).pipe(Effect.as(undefined)),
        ),
        Effect.map((choices) => choices ?? DEFAULTS),
      ),
    );
    await this.#findModels();
  }

  async change(changes: Partial<Choices>) {
    this.choices = { ...this.choices, ...changes };
    const { choices } = this;
    await this.#runtime.runPromise(
      Effect.flatMap(openStore, (store) => store.set(KEY, choices)).pipe(
        Effect.catch((error) => Effect.logError("The settings could not be saved", error)),
      ),
    );
  }

  /** The model to use for this, if there is one. */
  installed(purpose: Purpose): Model | null {
    const chosen = this.choices[purpose];
    return this.models.some(({ model, isInstalled }) => model === chosen && isInstalled)
      ? chosen
      : null;
  }

  /** The chosen models that are not here yet. */
  get missing() {
    const { Live, Checking } = this.choices;
    return this.models.filter(
      ({ model, isInstalled }) => !isInstalled && (model === Live || model === Checking),
    );
  }

  /** Whether there is a better choice. Browsers only have models that someone has to want. */
  get isRecommended() {
    const { Live, Checking } = this.choices;
    const isUsed = Live === DEFAULTS.Live && Checking === DEFAULTS.Checking;
    return isUsed || !this.models.some(({ model }) => model === DEFAULTS.Checking);
  }

  async useRecommended() {
    await this.change({ Live: DEFAULTS.Live, Checking: DEFAULTS.Checking });
  }

  async downloadMissing() {
    for (const { model } of this.missing) {
      // oxlint-disable-next-line no-await-in-loop -- the first is useful before the second is there
      await this.download(model);
    }
  }

  async download(model: Model) {
    if (this.downloads[model]?._tag === "Running") {
      return;
    }
    const report = (download: Download | undefined) => {
      const { [model]: _, ...others } = this.downloads;
      this.downloads = download === undefined ? others : { ...others, [model]: download };
    };
    report({ _tag: "Running", percent: 0 });
    report(
      await this.#runtime.runPromise(
        Transcriber.use((transcriber) =>
          transcriber.download(model, (percent) => {
            report({ _tag: "Running", percent });
          }),
        ).pipe(
          Effect.match({
            onSuccess: () => undefined,
            onFailure: (error): Download => ({ _tag: "Failed", error }),
          }),
        ),
      ),
    );
    await this.#findModels();
    await this.#useIfNothingElse(model);
  }

  /** Chooses a model that was just downloaded, if the choice so far cannot be used on this device. */
  async #useIfNothingElse(model: Model) {
    const info = this.models.find((it) => it.model === model);
    const chosen = this.choices.Checking;
    if (
      info?.isInstalled === true &&
      info.purposes.includes("Checking") &&
      chosen !== null &&
      !this.models.some((it) => it.model === chosen)
    ) {
      await this.change({ Checking: model });
    }
  }

  async remove(model: Model) {
    await this.#runtime.runPromise(
      Transcriber.use((transcriber) => transcriber.remove(model)).pipe(
        Effect.catch((error) => Effect.logError("The model could not be removed", error)),
      ),
    );
    await this.#findModels();
  }

  async #findModels() {
    this.models = await this.#runtime.runPromise(
      Transcriber.use((transcriber) => transcriber.models),
    );
  }
}
