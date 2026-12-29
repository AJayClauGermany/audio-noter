<!-- A recording in the text of a note. The editor shows one for each line that stands for one. -->
<script lang="ts">
  import type { NodeViewProps } from "@tiptap/core";
  import { NodeViewWrapper } from "svelte-tiptap";

  import { getApp } from "../app.svelte.ts";
  import RecordingCard from "../recording/RecordingCard.svelte";
  import { getNoteId } from "./note-context.ts";

  const { node }: NodeViewProps = $props();

  const { library, session } = getApp();
  const noteId = getNoteId();

  const id = $derived(String(node.attrs["id"]));
  const recording = $derived(library.get(noteId)?.recordings.find((it) => it.id === id));
  const isNow = $derived("recordingId" in session.state && session.state.recordingId === id);
</script>

<NodeViewWrapper>
  {#if recording !== undefined}
    <RecordingCard {noteId} {recording} />
  {:else}
    <p
      class="text-muted-foreground flex items-center gap-2 rounded-2xl border border-dashed p-3 text-sm"
    >
      {#if isNow}
        <span class="bg-recording size-2.5 animate-pulse rounded-full"></span> Recording…
      {:else}
        This recording was deleted.
      {/if}
    </p>
  {/if}
</NodeViewWrapper>
