import process from "node:process";

import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

import playwrightConfig from "./playwright.config.ts";
import { recordTimings } from "./scripts/timings.ts";
import { rustWasm } from "./scripts/wasm.ts";

/** Where the website is on its server, such as `/audio-noter`. Empty if it has a server of its own. */
const base = /^(?:\/[\w-]+)?$/u.exec(process.env["BASE_PATH"] ?? "")?.[0];
if (base === undefined) {
  throw new Error("BASE_PATH has to look like /audio-noter");
}

export default defineConfig({
  plugins: [
    rustWasm(),
    recordTimings(),
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Packages may still use the syntax of Svelte 4.
        runes: ({ filename }) => (filename.includes("node_modules") ? undefined : true),
      },
      // A single-page app: Tauri (or any static host) serves files, there is no Node server.
      adapter: adapter({ fallback: "index.html" }),
      // An empty text has no type of its own here, and a path starts with a slash as checked above.
      paths: { base: base === "" ? "" : `/${base.slice(1)}` },
      // `platform/web/service-worker.ts` registers it, so that the desktop app does not.
      serviceWorker: { register: false },
    }),
    // The tests run in a browser already. Without this, it takes the browser's conditions away.
    svelteTesting({ resolveBrowser: false }),
  ],
  // Half the size, and without the graphics card, which the app does not use.
  resolve: { alias: { "onnxruntime-web/webgpu": "onnxruntime-web/wasm" } },
  worker: { format: "es" },
  // Tauri expects this exact port, see `devUrl` in `crates/desktop/tauri.conf.json`.
  server: {
    port: 5173,
    strictPort: true,
    // Shows the page's errors and warnings in the terminal. Vite only does so by itself for agents.
    forwardConsole: true,
  },
  // A real browser, because the editor needs to know where text is on the page.
  test: {
    include: ["src/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ launchOptions: playwrightConfig.use?.launchOptions ?? {} }),
      instances: [{ browser: "chromium" }],
      viewport: { width: 1280, height: 800 },
      screenshotFailures: false,
    },
  },
});
