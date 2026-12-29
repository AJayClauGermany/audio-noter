import { screen, waitFor } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vite-plus/test";

import { keep, open, press, record, recordAll, text } from "../testing/app.ts";

/** The card of a recording. */
const card = (name = "Recording") => screen.findByRole("region", { name });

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
  expect((await card()).textContent).toContain(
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
  expect(text()).toContain("tomorrow at ate.");
  await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "Thanks!");

  await screen.findByText("2 places to check", {}, { timeout: 3000 });
  expect(text()).toContain("tomorrow at 8.");
  expect(text()).toContain("Thanks!");
});

test("explains what to do without a microphone", async () => {
  open("microphone-blocked");
  await press("Record");
  expect((await screen.findByRole("alert")).textContent).toContain("may not use the microphone");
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

test("shows a summary of each recording if someone wants that, and every word when opened", async () => {
  open("voice", "assistant");
  await press("Settings");
  await userEvent.selectOptions(screen.getByLabelText(/What new recordings show/u), "Tidied");
  await press("Close settings");
  await record();
  await press("Stop");
  const summary = await screen.findByRole("group", { name: "Summary" });
  expect(summary.textContent).toMatch(/^\s*Call the plumber tomorrow at 8\./u);

  expect(screen.queryByLabelText("Every word")).toBeNull();
  await press("What was said");
  expect(screen.getByLabelText("Every word").textContent).toContain("Um, call");
});

test("records into a new note if someone chose that", async () => {
  open("library", "voice");
  await press(/^Renovation/u);
  await userEvent.click(await screen.findByRole("radio", { name: "New note" }));
  await recordAll();
  expect(text()).not.toContain("Renovation");
});

test("gives recordings of older notes a place in the text", async () => {
  const words = [{ text: "Hello.", startMs: 0, endMs: 100 }];
  keep("old", {
    body: "# Greeting\n\nBefore\n\nHello.\n\nAfter",
    recordings: [
      { id: "a", durationMs: 100, waveform: [1], transcription: { _tag: "Draft", words } },
    ],
  });
  open("voice");
  await press(/^Greeting/u);
  expect((await card()).textContent).toContain("Hello.");
  expect(text()).toMatch(/Before.*Hello\..*After/u);
  expect(text().match(/Hello/gu)).toHaveLength(1);
});

test("names a recording", async () => {
  open("voice");
  await recordAll();
  await userEvent.type(screen.getByLabelText("Name of the recording"), "Plumber");
  expect((await card("Plumber")).textContent).toContain("call the plumber");
});

test("deletes the sound of a recording, and keeps what was said", async () => {
  open("voice");
  await recordAll();
  await userEvent.click(screen.getByLabelText("More about this recording"));
  await press(/Delete only the sound/u);
  await press("Delete the sound");
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  });
  expect((await card()).textContent).toContain("call the plumber");
});

test("keeps a recording whose card was deleted from the text", async () => {
  open("voice");
  await recordAll();
  await userEvent.click(screen.getByRole("textbox", { name: "Note" }));
  await userEvent.keyboard("{Control>}a{/Control}{Backspace}");
  await press("Put back into the text");
  await waitFor(() => {
    expect(text()).toContain("call the plumber");
  });
  expect(screen.queryByRole("region", { name: "Recordings outside the text" })).toBeNull();
});

test("summarises a recording, and forgets the summary when asked to", async () => {
  open("voice", "assistant");
  await recordAll();
  await userEvent.click(screen.getByLabelText("More about this recording"));
  await press("Summarise");
  const summary = await screen.findByRole("group", { name: "Summary" });
  expect(summary.textContent).toContain("Call tomorrow at 8");

  await userEvent.click(screen.getByLabelText("More about this recording"));
  await press("Remove the summary");
  await waitFor(() => {
    expect(screen.queryByRole("group", { name: "Summary" })).toBeNull();
  });
  expect((await card()).textContent).toContain("call the plumber");
});
