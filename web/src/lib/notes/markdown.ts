import type { Editor } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import { StarterKit } from "@tiptap/starter-kit";

/** What a note can contain. */
export const extensions = (placeholder: string) => [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder }),
  Markdown,
];

/**
 * Changes only the part of the editor that differs, so that the cursor stays where it is while a
 * model corrects the text. The person can undo it.
 */
export const replaceContent = (editor: Editor, markdown: string) => {
  const parsed = editor.markdown?.parse(markdown);
  if (parsed === undefined) {
    return;
  }
  const { state, view, schema } = editor;
  const current = state.doc.content;
  const next = schema.nodeFromJSON(parsed).content;
  const start = current.findDiffStart(next);
  const end = current.findDiffEnd(next);
  if (start === null || end === null) {
    return;
  }
  // The same letters can count for the start and the end: "aa" to "aaa".
  const overlap = Math.max(0, start - Math.min(end.a, end.b));
  const slice = schema.nodeFromJSON(parsed).slice(start, end.b + overlap);
  view.dispatch(state.tr.replace(start, end.a + overlap, slice).setMeta("preventUpdate", true));
};
