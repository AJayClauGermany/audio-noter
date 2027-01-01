<!-- Edits Markdown as formatted text. Mount a new one for each note, so that undo stays within it. -->
<script lang="ts">
  import { getAllContexts } from "svelte";
  import { createEditor, EditorContent, SvelteNodeViewRenderer } from "svelte-tiptap";

  import { getApp } from "../app.svelte.ts";
  import { Folding } from "./folding.ts";
  import FormatBar from "./FormatBar.svelte";
  import { extensions, insertRecording, replaceContent } from "./markdown.ts";
  import { setNoteId } from "./note-context.ts";
  import type { Note } from "./note.ts";
  import RecordingBlock from "./RecordingBlock.svelte";
  import { insertDate, insertTime, Stamps } from "./stamps.ts";

  interface Props {
    readonly note: Note;
  }

  const { note }: Props = $props();

  const { library } = getApp();

  // svelte-ignore state_referenced_locally (each editor shows one note)
  const { id: noteId, folded, body } = note;
  setNoteId(noteId);

  /** What handles clicks and keys itself, instead of the editor. */
  const CONTROLS = "button, input, select, summary, menu, dialog, [data-own-events]";
  const isForCard = ({ event }: { readonly event: Event }) =>
    event.target instanceof Element &&
    event.target.closest(CONTROLS) !== null &&
    !event.type.startsWith("drag") &&
    event.type !== "drop";

  let written = body;
  /** Until someone clicks into the text, the cursor is only at the start because it has to be. */
  let hasCursor = false;
  const editor = createEditor({
    extensions: [
      ...extensions(
        "Press record and speak, or write.",
        SvelteNodeViewRenderer(RecordingBlock, {
          context: getAllContexts(),
          stopEvent: isForCard,
        }),
      ),
      Folding.configure({
        folded,
        onfold: (now) => {
          library.update(noteId, () => ({ folded: now }));
        },
      }),
      Stamps,
    ],
    content: body,
    contentType: "markdown",
    editorProps: {
      attributes: { class: "prose-note min-h-40 pb-16", "aria-label": "Note", role: "textbox" },
    },
    onFocus: () => {
      hasCursor = true;
    },
    onUpdate: ({ editor: updated }) => {
      written = updated.getMarkdown();
      library.write(noteId, written);
    },
  });

  $effect(() => {
    if (note.body !== written) {
      written = note.body;
      replaceContent($editor, written);
    }
  });

  $effect(() => {
    const cursor = {
      noteId,
      insert: (recordingId: string) => {
        insertRecording($editor, recordingId, hasCursor);
      },
    };
    library.cursor = cursor;
    return () => {
      if (library.cursor === cursor) {
        library.cursor = undefined;
      }
    };
  });
</script>

<FormatBar
  editor={{ current: $editor }}
  ondate={() => insertDate($editor, hasCursor)}
  ontime={() => insertTime($editor, hasCursor)}
/>
<EditorContent editor={$editor} />
