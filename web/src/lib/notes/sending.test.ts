import { screen, waitFor } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test } from "vite-plus/test";

import { keep, open, press, record, text } from "../testing/app.ts";

/** Gives the browser a menu for sharing, and returns what was shared with it. */
const shareMenu = (close?: DOMException) => {
  const shared: File[] = [];
  const share = ({ files }: { readonly files: readonly File[] }) => {
    shared.push(...files);
    return close === undefined ? Promise.resolve() : Promise.reject(close);
  };
  Object.defineProperties(navigator, {
    canShare: { value: () => true, configurable: true },
    share: { value: share, configurable: true },
  });
  return shared;
};

const bringIn = async (...files: File[]) =>
  userEvent.upload(await screen.findByLabelText("Notes and recordings"), files);

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  // What the browser itself has is further up, and appears again.
  Reflect.deleteProperty(navigator, "canShare");
  Reflect.deleteProperty(navigator, "share");
});

test("a note arrives on another device as it was sent", async () => {
  const shared = shareMenu();
  const phone = open();
  await press("New note without recording");
  await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "Plumber");
  await record();
  await press("Stop");
  await screen.findByRole("button", { name: "Play" });
  await press("Send");
  await waitFor(() => {
    expect(shared).toHaveLength(2);
  });
  phone.unmount();
  localStorage.clear();

  open("voice");
  await bringIn(...shared);
  await screen.findByText("Checked");
  expect(text()).toMatch(/^Plumber.*call the plumber/u);
  expect(screen.getByLabelText("Name of the recording")).toHaveProperty(
    "value",
    expect.stringMatching(/^Recording \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d$/u),
  );
});

test("nobody is bothered for closing the menu", async () => {
  const shared = shareMenu(new DOMException("Closed", "AbortError"));
  open();
  await press("New note without recording");
  await press("Send");
  await waitFor(() => {
    expect(shared).toHaveLength(1);
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("says which files are no sound, and brings in the others", async () => {
  open("voice");
  await bringIn(
    new File(["?"], "Photo.wav", { type: "audio/wav" }),
    new File(["# Plan"], "Plan.md", { type: "text/markdown" }),
  );
  expect((await screen.findAllByRole("alert"))[0]?.textContent).toContain("Photo.wav");
  expect((await screen.findByRole("textbox", { name: "Note" })).textContent).toBe("Plan");
});

test("finds what was recorded until the app was closed", async () => {
  const body = "# Idea\n\n![](recording:interrupted)\n\n![](recording:never-began)";
  keep("idea", { body, recordingsAre: "InText", recordings: [] });
  open("voice");
  await press(/^Idea/u);
  await screen.findByText("Checked");
  expect(text()).toContain("call the plumber");
  expect(screen.queryByText("This recording was deleted.")).toBeNull();
});
