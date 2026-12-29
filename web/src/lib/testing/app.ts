import { render, screen, waitFor } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect } from "vite-plus/test";

import { withScenarios } from "../mocks/index.ts";
import Notes from "../notes/Notes.svelte";
import { WebPlatform } from "../platform/web/index.ts";
import Harness from "./Harness.svelte";

/** Opens the app, with scenarios from `mocks`. */
export const open = (...mocks: string[]) =>
  render(Harness, { component: Notes, platform: withScenarios(WebPlatform, mocks) });

export const press = async (name: RegExp | string) =>
  userEvent.click(await screen.findByRole("button", { name }));

/** What the open note says. */
export const text = () => screen.getByRole("textbox", { name: "Note" }).textContent;

/** Starts a recording. */
export const record = async () => {
  await press("Record");
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Stop" })).toHaveProperty("disabled", false);
  });
};

/** Makes a recording, and waits until the second model has heard it. */
export const recordAll = async () => {
  await record();
  await press("Stop");
  await screen.findByText("2 places to check");
};

/** Puts a note where an earlier start of the app would have left it. */
export const keep = (id: string, note: Readonly<Record<string, unknown>>) => {
  const complete = { id, folder: null, isPinned: false, createdAt: 1, changedAt: 1, ...note };
  localStorage.setItem(`note:${id}`, JSON.stringify(complete));
};
