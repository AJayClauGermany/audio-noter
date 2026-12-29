import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { type EditorState, Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

/** Where the folded headings are in the document. */
const key = new PluginKey<readonly number[]>("folding");

/** A heading, and everything up to the next one that is as important. */
interface Section {
  readonly heading: Node;
  readonly position: number;
  /** Where the part begins that can be folded. */
  readonly start: number;
  readonly end: number;
}

const levelOf = (heading: Node) => Number(heading.attrs["level"]);

const sectionsOf = (document: Node): readonly Section[] => {
  const headings: { readonly heading: Node; readonly position: number }[] = [];
  document.forEach((node, position) => {
    if (node.type.name === "heading") {
      headings.push({ heading: node, position });
    }
  });
  return headings.map(({ heading, position }, index) => {
    const next = headings
      .slice(index + 1)
      .find((other) => levelOf(other.heading) <= levelOf(heading));
    return {
      heading,
      position,
      start: position + heading.nodeSize,
      end: next?.position ?? document.content.size,
    };
  });
};

const isWithin = (position: number, { start, end }: Section) => position >= start && position < end;

const toggle = (view: EditorView, { heading, position, ...section }: Section) => {
  const { tr, selection } = view.state;
  tr.setMeta(key, position);
  // Nobody can write where nothing is visible.
  if (isWithin(selection.head, { heading, position, ...section })) {
    tr.setSelection(TextSelection.create(tr.doc, section.start - 1));
  }
  view.dispatch(tr);
};

const button = (section: Section, isFolded: boolean) => (view: EditorView) => {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "fold";
  element.contentEditable = "false";
  element.ariaExpanded = String(!isFolded);
  element.ariaLabel = `${isFolded ? "Expand" : "Collapse"} ${section.heading.textContent}`;
  // Keeps the cursor where it is.
  element.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  element.addEventListener("click", () => {
    toggle(view, section);
  });
  return element;
};

const decorate = (state: EditorState) => {
  const folded = key.getState(state) ?? [];
  const decorations = sectionsOf(state.doc).flatMap((section) => {
    const { heading, position, start, end } = section;
    if (start === end) {
      return [];
    }
    const isFolded = folded.includes(position);
    const spec = {
      side: -1,
      ignoreSelection: true,
      stopEvent: () => true,
      key: `${isFolded}:${position}:${end}:${heading.textContent}`,
    };
    const toggles = [Decoration.widget(position + 1, button(section, isFolded), spec)];
    if (isFolded) {
      toggles.push(Decoration.node(position, start, { class: "is-folded" }));
      state.doc.nodesBetween(start, end, (node, at) => {
        toggles.push(Decoration.node(at, at + node.nodeSize, { class: "folded-away" }));
        return false;
      });
    }
    return toggles;
  });
  return DecorationSet.create(state.doc, decorations);
};

/** Which headings are folded: 0 is the first one. */
const numbersOf = (state: EditorState) => {
  const folded = key.getState(state) ?? [];
  return sectionsOf(state.doc).flatMap(({ position }, number) =>
    folded.includes(position) ? number : [],
  );
};

interface Options {
  readonly folded: readonly number[];
  readonly onfold: (folded: readonly number[]) => void;
}

/** Lets people fold away what is below a heading. A section unfolds when the cursor enters it. */
export const Folding = Extension.create<Options>({
  name: "folding",
  addOptions: () => ({ folded: [], onfold: () => undefined }),
  addProseMirrorPlugins() {
    const { folded, onfold } = this.options;
    return [
      new Plugin<readonly number[]>({
        key,
        state: {
          init: (_, { doc }) =>
            sectionsOf(doc).flatMap(({ position }, number) =>
              folded.includes(number) ? position : [],
            ),
          apply: (transaction, before) => {
            const moved = before.flatMap((position) => {
              const { pos, deletedAfter } = transaction.mapping.mapResult(position);
              return deletedAfter ? [] : pos;
            });
            const toggled: unknown = transaction.getMeta(key);
            const wanted =
              typeof toggled === "number" && moved.includes(toggled)
                ? moved.filter((position) => position !== toggled)
                : [...moved, ...(typeof toggled === "number" ? [toggled] : [])];
            const { empty, head } = transaction.selection;
            const isMoving = transaction.selectionSet || transaction.docChanged;
            return sectionsOf(transaction.doc)
              .filter((section) => wanted.includes(section.position))
              .filter((section) => !(isMoving && empty && isWithin(head, section)))
              .map(({ position }) => position);
          },
        },
        props: { decorations: decorate },
        view: () => ({
          update: ({ state }, before) => {
            const numbers = numbersOf(state);
            if (numbers.join(",") !== numbersOf(before).join(",")) {
              onfold(numbers);
            }
          },
        }),
      }),
    ];
  },
});
