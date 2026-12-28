import process from "node:process";

import { beforeAll, describe, expect, test } from "vite-plus/test";

import { setUp, unavailable, withApp } from "./driver.ts";

// CI has to run these, so there a missing requirement is a failure.
if (unavailable !== undefined && process.env["CI"] !== undefined) {
  throw new Error(`Cannot run the desktop tests: ${unavailable}`);
}

describe.skipIf(unavailable !== undefined)(`desktop app (${unavailable ?? "available"})`, () => {
  beforeAll(setUp);

  test("fulfils the platform contract", async () => {
    const results = await withApp(async ({ open, evaluate }) => {
      await open("/dev/contract");
      return evaluate(`
        const items = document.querySelectorAll("[data-testid=results] li");
        return items.length > 0 ? [...items].map((item) => item.textContent.trim()) : null;
      `);
    });
    expect(results).not.toEqual([]);
    expect(results).toEqual((results as string[]).filter((result) => result.startsWith("ok:")));
  });

  test("keeps notes after a restart", async () => {
    await withApp(async ({ evaluate }) => {
      await evaluate(`
        const button = document.querySelector("[aria-label='New note without recording']");
        button?.click();
        return button && true;
      `);
      await evaluate(`
        const editor = document.querySelector("[role=textbox]");
        editor?.focus();
        return editor && document.execCommand("insertText", false, "Lemons");
      `);
      // Notes are saved once nobody has typed for a moment, or when the window loses the focus.
      await evaluate(`
        dispatchEvent(new Event("blur"));
        globalThis.typedAt ??= Date.now();
        return Date.now() - globalThis.typedAt > 1000 || null;
      `);
    });
    await withApp(async ({ evaluate }) => {
      expect(
        await evaluate(`
          const notes = document.querySelector("nav[aria-label=Notes]")?.textContent;
          return notes?.includes("Lemons") || null;
        `),
      ).toBe(true);
    });
  });
});
