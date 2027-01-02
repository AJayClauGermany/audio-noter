import { screen, waitFor, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vite-plus/test";

import { open, press, record } from "../testing/app.ts";

beforeEach(() => {
  localStorage.clear();
});

const openSettings = async () => {
  await press("Settings");
  return within(screen.getByRole("dialog", { name: "Settings" }));
};

test("says which models do what, and hides the choice until someone wants it", async () => {
  open("voice");
  const settings = await openSettings();
  expect(
    settings.getByText(
      "Parakeet Unified writes along while you speak. Cohere Transcribe 2 Nano listens again when you stop, and marks where the two disagree.",
    ),
  ).toBeTruthy();
  expect(settings.getByLabelText("When you stop").checkVisibility()).toBe(false);

  await userEvent.click(settings.getByText("Choose models yourself"));
  expect(settings.getByLabelText("When you stop").checkVisibility()).toBe(true);
});

test("uses one model for both if someone chose that, and says what that means", async () => {
  open("voice");
  const settings = await openSettings();
  await userEvent.click(settings.getByText("Choose models yourself"));
  expect(settings.queryByRole("note")).toBeNull();
  await userEvent.selectOptions(settings.getByLabelText("When you stop"), "ParakeetUnified");
  expect(settings.getByRole("note").textContent).toContain("the same mistakes");

  await press("Use the recommended models");
  expect(settings.queryByRole("note")).toBeNull();
  expect(settings.getByLabelText("When you stop")).toHaveProperty("value", "CohereNano");
});

test("offers only models that can write along for that", async () => {
  open("voice");
  const settings = await openSettings();
  await userEvent.click(settings.getByText("Choose models yourself"));
  const live = within(settings.getByLabelText("While you speak"));
  expect(live.getAllByRole("option").map((option) => option.textContent)).toEqual([
    "Parakeet Unified",
    "Nemotron Streaming 3.5",
    "Nothing",
  ]);
});

test("offers to download a model that was chosen but is not there", async () => {
  open("voice");
  const settings = await openSettings();
  await userEvent.click(settings.getByText("Choose models yourself"));
  await userEvent.selectOptions(settings.getByLabelText("While you speak"), "NemotronStreaming");
  await userEvent.click(settings.getByRole("button", { name: "Download 751 MB" }));
  await waitFor(() => {
    expect(settings.getByRole("button", { name: "Remove Nemotron Streaming 3.5" })).toBeTruthy();
  });
  await press("Close settings");
  await record();
  expect(screen.getByRole("region", { name: "Now recording" }).textContent).toContain("plumber");
});

test("keeps what someone chose in an earlier version", async () => {
  localStorage.setItem(
    "settings",
    JSON.stringify({
      Live: null,
      Checking: "CohereNano",
      afterRecording: "Unchanged",
      assistant: { address: "", model: "" },
    }),
  );
  open("voice");
  const settings = await openSettings();
  expect(
    await settings.findByText("Cohere Transcribe 2 Nano writes everything down when you stop."),
  ).toBeTruthy();
});

test("says where everything is, and why a folder cannot be opened", async () => {
  open("voice", "places");
  const settings = await openSettings();
  expect(await settings.findByText(/storage\.json$/u)).toBeTruthy();
  await userEvent.click(
    await settings.findByRole("button", { name: "Open the folder: Recordings" }),
  );
  expect((await settings.findByRole("alert")).textContent).toContain("There is no file manager.");
});

test("offers no model in a browser, and uses the one that someone downloads", async () => {
  open("voice-small");
  const settings = await openSettings();
  expect(screen.queryByRole("region", { name: "Get speech models" })).toBeNull();
  await userEvent.click(settings.getByText("Choose models yourself"));
  await userEvent.click(settings.getByRole("button", { name: "Download Whisper Tiny" }));
  await settings.findByText("Whisper Tiny writes everything down when you stop.");

  await press("Close settings");
  await record();
  await press("Stop");
  expect(await screen.findByText("Checked")).toBeTruthy();
});
