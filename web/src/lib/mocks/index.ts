import { Effect, Layer } from "effect";
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http";
import { KeyValueStore } from "effect/persistence";

import { Notifications, NotificationsBlocked } from "../platform/notifications.ts";
import { type Place, Places } from "../platform/places.ts";
import type { Platform, PlatformLayer } from "../platform/platform.ts";
import { library } from "./library.ts";
import { voice } from "./voice.ts";

const DATA = "/Users/ada/Library/Application Support/Audio Noter";
const PLACES: readonly Place[] = [
  { kept: "Notes", path: `${DATA}/storage.json` },
  { kept: "Recordings", path: `${DATA}/recordings` },
  { kept: "Models", path: `${DATA}/models` },
];

/**
 * Situations that are hard to reach by hand. During development, `/?mock=<name>` switches one on;
 * repeat the parameter to combine several. Everything a scenario does not replace stays real.
 */
const scenarios = {
  ...voice,
  library,
  /** Nothing can be saved, as when the disk is full. */
  "storage-full": Layer.effect(
    KeyValueStore.KeyValueStore,
    Effect.map(KeyValueStore.KeyValueStore, (store) => ({
      ...store,
      set: () =>
        Effect.fail(new KeyValueStore.KeyValueStoreError({ method: "set", message: "Disk full" })),
    })),
  ),
  /** A language model that always gives the same answer. */
  assistant: Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.succeed(
        HttpClientResponse.fromWeb(
          request,
          Response.json({
            choices: [
              {
                message: {
                  content: "# Plumber\n\n- [ ] Call tomorrow at 8\n- [ ] Ask about the boiler",
                },
              },
            ],
          }),
        ),
      ),
    ),
  ),
  /** A computer that says where things are, but cannot open a folder. */
  places: Layer.succeed(Places, {
    all: Effect.succeed(PLACES),
    open: () => Effect.fail({ _tag: "PlaceNotShown", message: "There is no file manager." }),
  }),
  "notifications-blocked": Layer.succeed(Notifications, {
    send: () => Effect.fail(new NotificationsBlocked()),
  }),
  offline: Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.fail(
        new HttpClientError.HttpClientError({
          reason: new HttpClientError.TransportError({ request }),
        }),
      ),
    ),
  ),
} satisfies Record<string, Layer.Layer<never, never, Platform>>;

const isScenario = (name: string): name is keyof typeof scenarios => Object.hasOwn(scenarios, name);

export const withScenarios = (platform: PlatformLayer, names: readonly string[]): PlatformLayer => {
  let layer = platform;
  for (const name of names) {
    if (!isScenario(name)) {
      throw new Error(`Unknown mock "${name}". Known: ${Object.keys(scenarios).join(", ")}`);
    }
    const scenario: Layer.Layer<never, never, Platform> = scenarios[name];
    layer = scenario.pipe(Layer.provideMerge(layer));
  }
  return layer;
};
