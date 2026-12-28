import { createContext } from "svelte";

import { Library } from "./notes/library.svelte.ts";
import { Pipeline } from "./recording/pipeline.svelte.ts";
import { Session } from "./recording/session.svelte.ts";
import type { AppRuntime } from "./runtime.ts";
import { Settings } from "./settings/settings.svelte.ts";

/** Everything that lasts while the app is open. */
export class App {
  readonly library: Library;
  readonly pipeline: Pipeline;
  readonly session: Session;
  readonly settings: Settings;

  constructor(runtime: AppRuntime) {
    this.settings = new Settings(runtime);
    this.library = new Library(runtime);
    this.pipeline = new Pipeline(runtime, this.library, this.settings);
    this.session = new Session(runtime, this.library, this.settings, this.pipeline);
  }

  async load() {
    await Promise.all([this.settings.loaded, this.library.load()]);
    this.pipeline.resume();
  }
}

export const [getApp, setApp] = createContext<App>();
