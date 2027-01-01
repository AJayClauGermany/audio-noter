import { Editor } from "@tiptap/core";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

import { extensions } from "./markdown.ts";
import { insertDate, Stamps } from "./stamps.ts";

const edit = (body: string) =>
  new Editor({
    extensions: [...extensions(""), Stamps],
    content: body,
    contentType: "markdown",
  });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 0, 1, 14, 5), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const letters = Array.from("abcdefghijklmnopqrstuvwxyz");
/** Every language with a code of two letters that the browser knows. */
const languages = Intl.DateTimeFormat.supportedLocalesOf(
  letters.flatMap((first) => letters.map((second) => first + second)),
);

test("a date is still the same text after it was saved, in every language", () => {
  expect(languages).toContain("da");
  // oxlint-disable-next-line typescript/unbound-method -- called with the date below
  const { toLocaleDateString: write } = Date.prototype;
  const spy = vi.spyOn(Date.prototype, "toLocaleDateString");
  const editor = edit("");
  const changed = languages.filter((language) => {
    spy.mockImplementation(function inLanguage(this: Date, _, options) {
      return write.call(this, language, options);
    });
    editor.commands.clearContent();
    insertDate(editor);
    const before = editor.getJSON();
    editor.commands.setContent(editor.getMarkdown(), { contentType: "markdown" });
    return JSON.stringify(editor.getJSON()) !== JSON.stringify(before);
  });
  spy.mockRestore();
  expect(changed).toEqual([]);
});

test.for([
  ["a US keyboard", "Jan 1, 2027", { key: ";", keyCode: 186 }],
  ["a US keyboard", "2:05 PM", { key: ":", keyCode: 186, shiftKey: true }],
  ["a German keyboard", "Jan 1, 2027", { key: ".", keyCode: 190 }],
  ["a German keyboard", "Jan 1, 2027", { key: ";", keyCode: 188, shiftKey: true }],
  ["a German keyboard", "2:05 PM", { key: ":", keyCode: 190, shiftKey: true }],
] as const)("on %s, writes %s where the cursor is", ([, written, keys]) => {
  const editor = edit("Start: , then lunch");
  editor.commands.setTextSelection(8);
  editor.view.dom.dispatchEvent(
    new KeyboardEvent("keydown", { ...keys, ctrlKey: true, bubbles: true, cancelable: true }),
  );
  expect(editor.getText()).toBe(`Start: ${written}, then lunch`);
});

test("keeps a recording that is selected, or the last thing in the note", () => {
  const editor = edit("Trip\n\n![](recording:a)");
  insertDate(editor, false);
  expect(editor.getMarkdown()).toBe("Trip\n\n![](recording:a)\n\nJan 1, 2027");

  editor.commands.setNodeSelection(6);
  insertDate(editor);
  expect(editor.getMarkdown()).toBe("Trip\n\n![](recording:a)\n\nJan 1, 2027\n\nJan 1, 2027");
});
