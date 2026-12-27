import type { ManagedRuntime } from "effect";
import { createContext } from "svelte";

import type { Platform } from "./platform/platform.ts";

export type AppRuntime = ManagedRuntime.ManagedRuntime<Platform, never>;

/** The root layout provides the runtime; components run Effects with `getRuntime().runPromise(…)`. */
export const [getRuntime, setRuntime] = createContext<AppRuntime>();
