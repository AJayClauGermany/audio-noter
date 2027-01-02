import { afterEach, expect, test } from "vite-plus/test";

import { hasEnded, mayBegin } from "./attempts.ts";

afterEach(hasEnded);

test("stops trying once the app ended twice, unless someone insists", () => {
  expect(mayBegin("one")).toBe(true);
  expect(mayBegin("one")).toBe(true);
  expect(mayBegin("one")).toBe(false);
  expect(mayBegin("two")).toBe(false);
  expect(mayBegin("one")).toBe(true);
});

test("keeps trying as long as the app stays open", () => {
  for (const recording of ["a", "b", "c", "d"]) {
    expect(mayBegin(recording)).toBe(true);
    hasEnded();
  }
});
