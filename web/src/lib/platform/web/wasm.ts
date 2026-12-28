import { Effect } from "effect";

import init from "./wasm/app_wasm.js";
import wasm from "./wasm/app_wasm_bg.wasm?url";

/** Loads `app-core`. Does nothing if it is there already. */
export const loadCore = Effect.promise(() => init({ module_or_path: wasm }));
