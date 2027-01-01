import { screen, waitFor, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vite-plus/test";

import { keep, open, press, record, recordAll, text } from "../testing/app.ts";

/** The note as it would be exported. */
const exported = async () => {
  await userEvent.click(await screen.findByLabelText("More"));
  await press(/Export as Markdown/u);
  const dialog = await screen.findByRole("dialog", { name: "Export" });
  return {
    dialog,
    preview: () => within(dialog).getByLabelText("Preview").textContent,
  };
};

beforeEach(() => {
  localStorage.clear();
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

test("says when changes are not saved", async () => {
  open("storage-full");
  await press("New note without recording");
  expect((await screen.findByRole("alert")).textContent).toContain("could not be saved");
});

test("offers the speech models once, and uses them", async () => {
  open("voice-new");
  await press(/^Download/u);
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: /^Download/u })).toBeNull();
  });
  await waitFor(
    () => {
      expect(screen.queryByRole("region", { name: "Get speech models" })).toBeNull();
    },
    {
      timeout: 5000,
    },
  );
  await record();
  expect(screen.getByRole("region", { name: "Now recording" }).textContent).toContain("plumber");
});

test("collapses what is below a heading, also after a restart", async () => {
  keep("a", {
    body: "# Trip\n\n## Pack\n\nSocks\n\n## Book\n\nTrain",
    recordings: [],
  });
  const first = open("voice");
  await press(/^Trip/u);
  await press("Collapse Pack");
  expect(screen.getByText("Socks").checkVisibility()).toBe(false);
  expect(screen.getByText("Train").checkVisibility()).toBe(true);
  await waitFor(() => {
    expect(localStorage.getItem("note:a")).toContain('"folded":[1]');
  });

  first.unmount();
  open("voice");
  await press(/^Trip/u);
  await press("Expand Pack");
  expect(screen.getByText("Socks").checkVisibility()).toBe(true);
});

test("exports summaries or everything, and says where the sound belongs", async () => {
  open("library", "voice");
  await press(/^Renovation/u);
  const { dialog, preview } = await exported();
  await waitFor(() => {
    expect(preview()).toContain("Ada wants to know where the **boiler** goes.");
  });
  expect(preview()).not.toContain("<!--");

  await userEvent.click(within(dialog).getByRole("radio", { name: /Everything/u }));
  await userEvent.click(within(dialog).getByRole("checkbox", { name: /sound files/u }));
  await waitFor(() => {
    expect(preview()).toMatch(
      /## What Ada said\s+<!-- Audio: Call with Ada\.wav -->\s+Um, call the plumber/u,
    );
  });
  expect(preview()).not.toContain("Ada wants to know");
});

test("keeps a folder until someone deletes it, and its notes after that", async () => {
  const { unmount } = open();
  await press("New folder");
  await userEvent.type(await screen.findByRole("textbox", { name: "New folder" }), "Garden");
  await press("Create");
  await waitFor(() => {
    expect(localStorage.getItem("folders")).toContain("Garden");
  });

  unmount();
  open();
  const folders = await screen.findByRole("navigation", { name: "Folders" });
  await userEvent.click(await within(folders).findByRole("button", { name: /^Garden/u }));
  await press("New note without recording");
  await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "Roses");
  await press("Delete this folder");
  await press("Delete the folder");
  await waitFor(() => {
    expect(within(folders).queryByRole("button", { name: /Garden/u })).toBeNull();
  });
  expect(await screen.findByRole("button", { name: /^Roses/u })).toBeTruthy();
});

test("keeps a folder when its last note leaves", async () => {
  open("library");
  const folders = await screen.findByRole("navigation", { name: "Folders" });
  await press(/^Read the chapter/u);
  await userEvent.click(screen.getByText("Move to a folder…"));
  await userEvent.type(screen.getByLabelText("New folder"), "Ideas");
  await press("Move");
  expect(await within(folders).findByRole("button", { name: "Ideas 1" })).toBeTruthy();

  await userEvent.click(screen.getByText("Move to a folder…"));
  await press("No folder");
  expect(await within(folders).findByRole("button", { name: "Ideas 0" })).toBeTruthy();
});

test("hides the folders if someone wants that", async () => {
  open("library");
  await press("Hide the folders");
  await waitFor(() => {
    expect(screen.queryByRole("navigation", { name: "Folders" })).toBeNull();
  });
  await press("Show the folders");
  expect(await screen.findByRole("navigation", { name: "Folders" })).toBeTruthy();
});

test("puts a recording where someone is writing", async () => {
  open("library", "voice");
  await press(/^Renovation/u);
  await userEvent.click(await screen.findByText("Choose tiles"));
  await recordAll();

  const { preview } = await exported();
  await waitFor(() => {
    expect(preview()).toMatch(/Choose tiles\s+Um, call the plumber[^#]+## What Ada said/u);
  });
});

test("writes the date at the end of a note that nobody has clicked into", async () => {
  keep("a", { body: "# Trip\n\nDeparture: ", recordings: [] });
  open();
  await press(/^Trip/u);
  await press("Date");
  expect(text()).toMatch(/^TripDeparture:.*\d/u);
});
