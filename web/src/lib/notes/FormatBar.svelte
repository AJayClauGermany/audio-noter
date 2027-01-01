<!-- Buttons for what the editor can do with the selected text, and for writing the date and time. -->
<script lang="ts">
  import type { Editor } from "@tiptap/core";

  import {
    Bold,
    Calendar,
    Clock,
    Heading,
    Italic,
    List,
    ListChecks,
    ListOrdered,
  } from "../ui/icons.ts";

  interface Props {
    /** A new object after every change, so that the buttons follow. */
    readonly editor: { readonly current: Editor };
    readonly ondate: () => void;
    readonly ontime: () => void;
  }

  const { editor, ondate, ontime }: Props = $props();

  const formats = $derived([
    {
      name: "Heading",
      Icon: Heading,
      isActive: editor.current.isActive("heading"),
      apply: () => editor.current.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      name: "Bold",
      Icon: Bold,
      isActive: editor.current.isActive("bold"),
      apply: () => editor.current.chain().focus().toggleBold().run(),
    },
    {
      name: "Italic",
      Icon: Italic,
      isActive: editor.current.isActive("italic"),
      apply: () => editor.current.chain().focus().toggleItalic().run(),
    },
    {
      name: "List",
      Icon: List,
      isActive: editor.current.isActive("bulletList"),
      apply: () => editor.current.chain().focus().toggleBulletList().run(),
    },
    {
      name: "Numbered list",
      Icon: ListOrdered,
      isActive: editor.current.isActive("orderedList"),
      apply: () => editor.current.chain().focus().toggleOrderedList().run(),
    },
    {
      name: "Checklist",
      Icon: ListChecks,
      isActive: editor.current.isActive("taskList"),
      apply: () => editor.current.chain().focus().toggleTaskList().run(),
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
  <button
    type="button"
    class="icon-button"
    aria-label="Date"
    title="Date (Ctrl or ⌘ + ;)"
    onclick={ondate}
  >
    <Calendar />
  </button>
  <button
    type="button"
    class="icon-button"
    aria-label="Time"
    title="Time (Ctrl or ⌘ + Shift + ;)"
    onclick={ontime}
  >
    <Clock />
  </button>
</div>
