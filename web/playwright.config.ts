import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

import { defineConfig, devices } from "@playwright/test";

// Cloud sandboxes may ship their own Chromium, whose version rarely matches Playwright's.
const preinstalled = path.join(process.env["PLAYWRIGHT_BROWSERS_PATH"] ?? "", "chromium");
// The full browser, because Playwright's default headless shell lacks notifications and installing.
const launchOptions = {
  ...(existsSync(preinstalled) ? { executablePath: preinstalled } : { channel: "chromium" }),
  // A microphone that beeps, and permission to use it.
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    // The clicks of component tests do not count as someone's.
    "--autoplay-policy=no-user-gesture-required",
  ],
};

// In a folder, as on GitHub Pages.
const BASE_PATH = "/audio-noter";
const RELEASED = `http://localhost:4173${BASE_PATH}/`;

const isCI = process.env["CI"] !== undefined;

/** Browser tests. They need neither Rust nor Tauri. */
export default defineConfig({
  testDir: "e2e",
  outputDir: ".playwright",
  forbidOnly: isCI,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], launchOptions, screenshot: "only-on-failure" },
  projects: [
    {
      name: "app",
      testIgnore: "pwa.spec.ts",
      use: { baseURL: "http://localhost:5173", permissions: ["notifications"] },
    },
    { name: "pwa", testMatch: "pwa.spec.ts", use: { baseURL: RELEASED } },
  ],
  webServer: [
    { command: "vp dev", url: "http://localhost:5173", reuseExistingServer: !isCI },
    // The production build, because offline support does not exist during development.
    {
      command: "vp build && vp preview --port 4173 --strictPort",
      env: { BASE_PATH },
      url: RELEASED,
      reuseExistingServer: false,
    },
  ],
});
