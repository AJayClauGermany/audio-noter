<!-- Edits Markdown as formatted text. Mount a new one for each note, so that undo stays within it. -->
<script lang="ts">
  import { createEditor, EditorContent } from "svelte-tiptap";

  import { Bold, Heading, Italic, List, ListChecks, ListOrdered } from "../ui/icons.ts";
  import { extensions, replaceContent } from "./markdown.ts";

  interface Props {
    readonly markdown: string;
    readonly onchange: (markdown: string) => void;
  }

  const { markdown, onchange }: Props = $props();

  // svelte-ignore state_referenced_locally (later changes arrive through the effect below)
  let written = markdown;
  const editor = createEditor({
    extensions: extensions("Press record and speak, or write."),
    // svelte-ignore state_referenced_locally (as above)
    content: markdown,
    contentType: "markdown",
    editorProps: {
      attributes: { class: "prose-note min-h-40 pb-16", "aria-label": "Note", role: "textbox" },
    },
    onUpdate: ({ editor: updated }) => {
      written = updated.getMarkdown();
      onchange(written);
    },
  });

  $effect(() => {
    if (markdown !== written) {
      written = markdown;
      replaceContent($editor, markdown);
    }
  });

  const formats = $derived([
    {
      name: "Heading",
      Icon: Heading,
      isActive: $editor.isActive("heading"),
      apply: () => $editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      name: "Bold",
      Icon: Bold,
      isActive: $editor.isActive("bold"),
      apply: () => $editor.chain().focus().toggleBold().run(),
    },
    {
      name: "Italic",
      Icon: Italic,
      isActive: $editor.isActive("italic"),
      apply: () => $editor.chain().focus().toggleItalic().run(),
    },
    {
      name: "List",
      Icon: List,
      isActive: $editor.isActive("bulletList"),
      apply: () => $editor.chain().focus().toggleBulletList().run(),
    },
    {
      name: "Numbered list",
      Icon: ListOrdered,
      isActive: $editor.isActive("orderedList"),
      apply: () => $editor.chain().focus().toggleOrderedList().run(),
    },
    {
      name: "Checklist",
      Icon: ListChecks,
      isActive: $editor.isActive("taskList"),
      apply: () => $editor.chain().focus().toggleTaskList().run(),
    },
  ]);
</script>

<div role="toolbar" aria-label="Format" class="mb-3 -ml-2 flex">
  {#each formats as { name, Icon, isActive, apply } (name)}
    <button
      type="button"
      class="icon-button"
      aria-label={name}
      title={name}
      aria-pressed={isActive}
      onclick={apply}
    >
      <Icon />
    </button>
  {/each}
</div>
<EditorContent editor={$editor} />
