import { type Editor, Node, type NodeViewRenderer } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import { TextSelection } from "@tiptap/pm/state";
import { StarterKit } from "@tiptap/starter-kit";

import { MARKER, MARKER_START, markerOf } from "./marker.ts";

/** Recordings are not `block`, so that they cannot get into a list or a quote. */
const Document = Node.create({
  name: "doc",
  topNode: true,
  content: "(block | recording)+",
  renderMarkdown: (node, { renderChildren }) => renderChildren(node.content ?? [], "\n\n"),
});

/** Selects the card next to the cursor, if there is nothing else between them. */
const selectRecordingBeside = (editor: Editor, side: "Before" | "After") => {
  const { empty, $from: cursor } = editor.state.selection;
  const { parent, parentOffset, depth } = cursor;
  const isAtEdge = parentOffset === (side === "Before" ? 0 : parent.content.size);
  if (!empty || depth !== 1 || !isAtEdge) {
    return false;
  }
  const edge = side === "Before" ? cursor.before() : cursor.after();
  const { nodeBefore, nodeAfter } = editor.state.doc.resolve(edge);
  const neighbour = side === "Before" ? nodeBefore : nodeAfter;
  return neighbour?.type.name === "recording"
    ? editor.commands.setNodeSelection(side === "Before" ? edge - neighbour.nodeSize : edge)
    : false;
};

/** The place of a recording in the text. */
const Recording = Node.create<{ readonly view: NodeViewRenderer | null }>({
  name: "recording",
  group: "recording",
  atom: true,
  addOptions: () => ({ view: null }),
  addAttributes: () => ({
    id: {
      default: "",
      parseHTML: (element) => element.dataset["recording"],
      renderHTML: ({ id }) => ({ "data-recording": String(id) }),
    },
  }),
  parseHTML: () => [{ tag: "div[data-recording]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes],
  addNodeView() {
    return this.options.view;
  },
  addKeyboardShortcuts() {
    // The first key press selects a card, and only the second takes it out of the text.
    return {
      Backspace: () => selectRecordingBeside(this.editor, "Before"),
      Delete: () => selectRecordingBeside(this.editor, "After"),
    };
  },
  markdownTokenizer: {
    name: "recording",
    level: "block",
    start: MARKER_START,
    tokenize: (source) => {
      const [raw, id] = MARKER.exec(source) ?? [];
      return raw === undefined ? undefined : { type: "recording", raw, id };
    },
  },
  parseMarkdown: (token, { createNode }) => createNode("recording", { id: String(token["id"]) }),
  renderMarkdown: ({ attrs }) => markerOf(String(attrs?.["id"])),
});

/** What a note can contain. `showRecording` draws the card of a recording. */
export const extensions = (placeholder: string, showRecording: NodeViewRenderer | null = null) => [
  StarterKit.configure({
    document: false,
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false },
  }),
  Document,
  Recording.configure({ view: showRecording }),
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

/**
 * Puts a recording below the paragraph, list or heading with the cursor, or at the end if there is
 * no cursor yet. The cursor goes on below it.
 */
export const insertRecording = ({ state, view }: Editor, id: string, hasCursor: boolean) => {
  const { doc, schema, tr, selection } = state;
  const { recording, paragraph } = schema.nodes;
  if (recording === undefined || paragraph === undefined) {
    return;
  }
  const at = hasCursor ? selection.$to : doc.resolve(doc.content.size);
  const block = at.depth > 0 ? at.node(1) : at.nodeBefore;
  const end = at.depth > 0 ? at.after(1) : at.pos;
  const isBlank = block?.type === paragraph && block.content.size === 0;
  const start = isBlank ? end - block.nodeSize : end;
  tr.replaceWith(start, end, [recording.create({ id }), paragraph.create()]);
  // Behind the card, and inside of the paragraph.
  tr.setSelection(TextSelection.create(tr.doc, start + 2));
  view.dispatch(tr.scrollIntoView());
};
