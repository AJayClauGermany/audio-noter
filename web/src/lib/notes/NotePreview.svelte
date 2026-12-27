<!-- Shows Markdown as the editor would, without changing it. -->
<script lang="ts">
  import { createEditor, EditorContent } from "svelte-tiptap";

  import { extensions } from "./markdown.ts";

  interface Props {
    readonly markdown: string;
  }

  const { markdown }: Props = $props();

  const editor = createEditor({
    extensions: extensions(""),
    // svelte-ignore state_referenced_locally (each preview shows one text)
    content: markdown,
    contentType: "markdown",
    editable: false,
    editorProps: { attributes: { class: "prose-note" } },
  });
</script>

<EditorContent editor={$editor} />
