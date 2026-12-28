import { render, screen, waitFor, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vite-plus/test";

import { withScenarios } from "../mocks/index.ts";
import { WebPlatform } from "../platform/web/index.ts";
import Harness from "../testing/Harness.svelte";
import Notes from "./Notes.svelte";

const open = (...mocks: string[]) =>
  render(Harness, { component: Notes, platform: withScenarios(WebPlatform, mocks) });

const press = async (name: RegExp | string) =>
  userEvent.click(await screen.findByRole("button", { name }));

/** What the open note says. */
const text = () => screen.getByRole("textbox", { name: "Note" }).textContent;

const record = async () => {
  await press("Record");
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Stop" })).toHaveProperty("disabled", false);
  });
};

beforeEach(() => {
  localStorage.clear();
});

test("writes along while someone speaks, and corrects it afterwards", async () => {
  open("voice");
  await record();
  expect(screen.getByRole("region", { name: "Now recording" }).textContent).toContain(
    "tomorrow at ate.",
  );

  await press("Stop");
  await screen.findByText("2 places to check");
  expect(text()).toBe(
    "Um, call the plumber tomorrow at 8. Ask whether the new boiler fits next to the sink.",
  );
});

test("lets people decide what they said", async () => {
  open("voice");
  await record();
  await press("Stop");
  await press("2 places to check");
  await press("Unclear: sink.");
  await press("see.");

  expect(await screen.findByText("1 place to check")).toBeTruthy();
  expect(text()).toContain("next to the see.");
});

test("keeps what was typed while the second model listens", async () => {
  open("voice", "voice-slow");
  await record();
  await press("Stop");
  await screen.findByText("Listening again…");
  await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "Thanks! ");
  expect(text()).toContain("tomorrow at ate.");

  await screen.findByText("2 places to check", {}, { timeout: 3000 });
  expect(text()).toContain("tomorrow at 8.");
  expect(text()).toContain("Thanks!");
});

test("finds a note by what was said, even if the note does not say it", async () => {
  open("library");
  await userEvent.type(await screen.findByLabelText("Search"), "boiler sink");
  const notes = screen.getByRole("navigation", { name: "Notes" });
  await waitFor(() => {
    expect(within(notes).queryByText("Oat milk")).toBeNull();
  });
  expect(within(notes).getByRole("button", { name: /Interview with Zoë/u })).toBeTruthy();
});

test("has the same notes after a restart", async () => {
  const { unmount } = open();
  await press("New note without recording");
  await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "Lemons");
  await waitFor(() => {
    expect(JSON.stringify(localStorage)).toContain("Lemons");
  });

  unmount();
  open();
  expect(await screen.findByRole("button", { name: /Lemons/u })).toBeTruthy();
});

test("replaces a note only when asked to", async () => {
  open("library", "assistant");
  await press(/Idea for the talk/u);
  const before = text();
  await press(/Structure/u);
  await screen.findByRole("button", { name: "Replace the note" });
  expect(text()).toBe(before);

  await press("Replace the note");
  await waitFor(() => {
    expect(text()).toContain("Call tomorrow at 8");
  });
});

test("explains what to do without a language model", async () => {
  open("library", "offline");
  await press(/Idea for the talk/u);
  await press(/More formal/u);
  expect((await screen.findByRole("alert")).textContent).toContain("Start Ollama");
});

test("explains what to do without a microphone", async () => {
  open("microphone-blocked");
  await press("Record");
  expect((await screen.findByRole("alert")).textContent).toContain("may not use the microphone");
});

test("says when changes are not saved", async () => {
  open("storage-full");
  await press("New note without recording");
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
});

test("offers the speech models once, and uses them", async () => {
  open("voice-new");
  await press("Download");
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });
  await waitFor(
    () => {
      expect(screen.queryByRole("region", { name: "Speech models" })).toBeNull();
    },
    {
      timeout: 5000,
    },
  );
  await record();
  expect(screen.getByRole("region", { name: "Now recording" }).textContent).toContain("plumber");
});

test("keeps nothing of a discarded recording", async () => {
  open("voice");
  await record();
  await press("Discard");
  await waitFor(() => {
    expect(screen.queryByRole("region", { name: "Now recording" })).toBeNull();
  });
  expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  expect(text()).toBe("");
});

test("plays from a word", async () => {
  open("voice");
  await record();
  await press("Stop");
  await press("2 places to check");
  await press("plumber");
  // It is the fourth word, and each takes 300 ms.
  await waitFor(() => {
    expect(document.querySelector("audio")?.currentTime).toBeGreaterThanOrEqual(0.9);
  });
});

test("tidies each recording if someone wants that", async () => {
  open("voice");
  await press("Settings");
  await userEvent.selectOptions(screen.getByLabelText(/Text of new recordings/u), "Tidied");
  await press("Close settings");
  await record();
  await press("Stop");
  await waitFor(() => {
    expect(text()).toMatch(/^Call the plumber tomorrow at 8\./u);
  });
});

test("has a folder for as long as a note is in it", async () => {
  open("library");
  const folders = await screen.findByRole("navigation", { name: "Folders" });
  await press(/^Read the chapter/u);
  await userEvent.click(screen.getByText("Move to a folder…"));
  await userEvent.type(screen.getByLabelText("New folder"), "Ideas");
  await press("Move");
  await userEvent.click(await within(folders).findByRole("button", { name: /^Ideas/u }));

  await userEvent.click(screen.getByText("Move to a folder…"));
  await press("No folder");
  await waitFor(() => {
    expect(within(folders).queryByRole("button", { name: /Ideas/u })).toBeNull();
  });
  expect(screen.getByRole("button", { name: /^Renovation/u })).toBeTruthy();
});
