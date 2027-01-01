import { type Editor, Extension } from "@tiptap/core";
import { NodeSelection, Selection } from "@tiptap/pm/state";

/**
 * Such as `Jan 1, 2027`. In Danish that is `1. jan. 2027`, which would be a numbered list once it was
 * saved as Markdown, so languages like it get `1.1.2027`.
 */
const dateOf = (moment: Date) => {
  const date = moment.toLocaleDateString(undefined, { dateStyle: "medium" });
  return /^\d+\.\s/u.test(date) ? moment.toLocaleDateString().replaceAll(/\.\s/gu, ".") : date;
};

/** Such as `2:05 PM`, with a space that other programs find as well. */
const timeOf = (moment: Date) =>
  moment.toLocaleTimeString(undefined, { timeStyle: "short" }).replaceAll(/\s/gu, " ");

const insertText = ({ state, view }: Editor, text: string, hasCursor: boolean) => {
  const { doc, schema, tr } = state;
  const selection = hasCursor ? state.selection : Selection.atEnd(doc);
  if (selection instanceof NodeSelection) {
    // Below a selected recording, instead of in its place.
    tr.insert(selection.to, schema.node("paragraph", null, schema.text(text)));
    tr.setSelection(Selection.near(tr.doc.resolve(selection.to + 1 + text.length)));
  } else {
    tr.setSelection(selection).insertText(text);
  }
  view.dispatch(tr.scrollIntoView());
  view.focus();
  return true;
};

/** Without a cursor, they write at the end of the note. */
export const insertDate = (editor: Editor, hasCursor = true) =>
  insertText(editor, dateOf(new Date()), hasCursor);

export const insertTime = (editor: Editor, hasCursor = true) =>
  insertText(editor, timeOf(new Date()), hasCursor);

/**
 * The keys of spreadsheets. Where `;` itself needs Shift, as on German keyboards, they use the full
 * stop instead.
 */
export const Stamps = Extension.create({
  name: "stamps",
  addKeyboardShortcuts() {
    const date = () => insertDate(this.editor);
    const time = () => insertTime(this.editor);
    return { "Mod-;": date, "Mod-.": date, "Mod-:": time, "Mod-Shift-.": time };
  },
});
