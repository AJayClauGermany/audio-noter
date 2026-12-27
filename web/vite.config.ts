import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

import playwrightConfig from "./playwright.config.ts";
import { recordTimings } from "./scripts/timings.ts";
import { rustWasm } from "./scripts/wasm.ts";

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
      // `platform/web/service-worker.ts` registers it, so that the desktop app does not.
      serviceWorker: { register: false },
    }),
    // The tests run in a browser already. Without this, it takes the browser's conditions away.
    svelteTesting({ resolveBrowser: false }),
  ],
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
