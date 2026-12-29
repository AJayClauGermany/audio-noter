<!-- When a recording was made, and how far its text can be trusted. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import { countDisputed, type NoteRecording } from "../notes/note.ts";
  import { formatMoment } from "../ui/format.ts";
  import { LoaderCircle } from "../ui/icons.ts";
  import { describe } from "./status.ts";

  interface Props {
    readonly noteId: string;
    readonly recording: NoteRecording;
    /** Someone wants to see the words on which the models disagree. */
    readonly onreview: () => void;
  }

  const { noteId, recording, onreview }: Props = $props();

  const { pipeline, settings } = getApp();

  const progress = $derived(pipeline.progress.get(recording.id));
  const status = $derived(describe(recording, progress, settings.models.length > 0));
</script>

<p class="text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-xs">
  {#if recording.addedAt !== null}<span>{formatMoment(recording.addedAt)}</span><span>·</span>{/if}
  {#if progress !== undefined && progress._tag !== "Failed"}
    <LoaderCircle class="size-3 animate-spin" />
  {/if}
  {#if countDisputed(recording.transcription) > 0 && progress === undefined}
    <button type="button" class="underline underline-offset-2" onclick={onreview}>
      {status}
    </button>
  {:else}
    <span role="status" class={progress?._tag === "Failed" ? "text-destructive" : ""}>
      {status}
    </span>
  {/if}
  {#if progress?._tag === "Failed"}
    <button
      type="button"
      class="underline underline-offset-2"
      onclick={() => pipeline.add(noteId, recording.id, progress.style)}
    >
      Try again
    </button>
  {/if}
</p>
