<!-- Plays a recording, and shows what was said and where the two speech models disagree. -->
<script lang="ts">
  import { onDestroy } from "svelte";

  import { getApp } from "../app.svelte.ts";
  import { countDisputed, type NoteRecording, settle, transcriptOf } from "../notes/note.ts";
  import type { Passage } from "../platform/backend.ts";
  import { getRuntime } from "../runtime.ts";
  import { formatDuration } from "../ui/format.ts";
  import { ChevronDown, LoaderCircle, Pause, Play, Trash } from "../ui/icons.ts";
  import Waveform from "../ui/Waveform.svelte";
  import { Playback } from "./playback.svelte.ts";
  import WhatWasSaid from "./WhatWasSaid.svelte";

  interface Props {
    readonly noteId: string;
    readonly recording: NoteRecording;
  }

  const { noteId, recording }: Props = $props();

  const { library, pipeline, settings } = getApp();

  // svelte-ignore state_referenced_locally (each card shows one recording)
  const playback = new Playback(getRuntime(), recording.id);
  let isOpen = $state(false);
  let deleting = $state.raw<HTMLDialogElement>();

  const { transcription } = $derived(recording);
  const progress = $derived(pipeline.progress.get(recording.id));
  const disputed = $derived(countDisputed(transcription));
  const passages = $derived.by((): readonly Passage[] => {
    if (transcription._tag === "Checked") {
      return transcription.passages.map((passage) => ({ ...passage, words: [...passage.words] }));
    }
    const { words } = transcriptOf(transcription);
    return words.length > 0 ? [{ _tag: "Agreed", words }] : [];
  });
  const status = $derived.by(() => {
    if (playback.isMissing) {
      return "The sound of this recording is gone.";
    }
    switch (progress?._tag) {
      case "Waiting":
        return "Waiting to be checked";
      case "Checking":
        return transcription._tag === "None" ? "Transcribing…" : "Listening again…";
      case "Rewriting":
        return "Rewriting…";
      case "Failed":
        return progress.message;
      case undefined:
        break;
    }
    switch (transcription._tag) {
      case "None":
        return settings.models.length === 0
          ? "Transcribing needs the desktop app."
          : "Not transcribed. Download a speech model in the settings.";
      case "Draft":
        return "Written down live, not checked";
      case "Checked":
        return [
          disputed === 0
            ? "Checked"
            : `${disputed} ${disputed === 1 ? "place" : "places"} to check`,
          ...(transcription.missed > 0
            ? [`${transcription.missed} corrections not made where you edited the text`]
            : []),
        ].join(" · ");
    }
  });

  onDestroy(() => playback.close());

  async function decide(index: number, choice: "Text" | "Alternative") {
    const settled = settle(transcription, index, choice);
    await library.transcribe(noteId, recording.id, transcriptOf(settled), (missed) =>
      settled._tag === "Checked"
        ? { ...settled, missed: Math.max(settled.missed, missed) }
        : settled,
    );
  }
</script>

<section class="bg-card rounded-2xl border p-3" aria-label="Recording">
  <div class="flex items-center gap-3">
    <button
      type="button"
      class="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring/50 flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 disabled:opacity-50"
      aria-label={playback.isPaused ? "Play" : "Pause"}
      disabled={playback.isMissing}
      onclick={() => playback.toggle()}
    >
      {#if playback.isPaused}<Play class="size-4 fill-current" />{:else}<Pause
          class="size-4 fill-current"
        />{/if}
    </button>
    <div class="relative h-9 min-w-0 flex-1">
      <Waveform
        levels={recording.waveform}
        progress={playback.now === undefined ? 1 : playback.now / recording.durationMs}
      />
      <input
        type="range"
        min="0"
        max={recording.durationMs / 1000}
        step="0.1"
        bind:value={playback.seconds}
        onpointerdown={() => playback.load()}
        onkeydown={() => playback.load()}
        aria-label="Position"
        class="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span
        class="peer-focus-visible:ring-ring/50 pointer-events-none absolute -inset-1 rounded-lg peer-focus-visible:ring-3"
      ></span>
    </div>
    <span class="text-muted-foreground shrink-0 text-xs tabular-nums">
      {formatDuration(playback.now || recording.durationMs)}
    </span>
    <button
      type="button"
      class="icon-button"
      aria-label="What was said"
      aria-expanded={isOpen}
      disabled={passages.length === 0}
      onclick={() => (isOpen = !isOpen)}
    >
      <ChevronDown class={isOpen ? "rotate-180" : ""} />
    </button>
  </div>

  <p
    class="mt-1.5 flex items-center gap-1.5 pl-12 text-xs {progress?._tag === 'Failed' ||
    playback.isMissing
      ? 'text-destructive'
      : 'text-muted-foreground'}"
  >
    {#if progress !== undefined && progress._tag !== "Failed"}
      <LoaderCircle class="size-3 animate-spin" />
    {/if}
    {#if disputed > 0 && progress === undefined}
      <button type="button" class="underline underline-offset-2" onclick={() => (isOpen = true)}>
        {status}
      </button>
    {:else}
      <span role="status">{status}</span>
    {/if}
    {#if progress?._tag === "Failed"}
      <button
        type="button"
        class="underline underline-offset-2"
        onclick={() => pipeline.add(noteId, recording.id)}
      >
        Try again
      </button>
    {/if}
  </p>

  {#if isOpen}
    <WhatWasSaid
      {passages}
      now={playback.now}
      onplay={(from) => playback.playFrom(from)}
      ondecide={decide}
    />
    <div class="mt-2 flex justify-end">
      <button
        type="button"
        class="text-button bg-transparent"
        onclick={() => deleting?.showModal()}
      >
        <Trash /> Delete recording…
      </button>
    </div>
  {/if}

  <audio
    bind:this={playback.element}
    src={playback.source}
    bind:currentTime={playback.seconds}
    bind:paused={playback.isPaused}
    preload="auto"
  ></audio>
</section>

<dialog bind:this={deleting} class="dialog" aria-label="Delete recording">
  <form method="dialog" class="grid gap-4">
    <p>Delete this recording? The text of the note stays. This cannot be undone.</p>
    <div class="flex justify-end gap-2">
      <button class="text-button">Keep</button>
      <button
        class="text-button text-destructive"
        onclick={() => library.removeRecording(noteId, recording.id)}
      >
        Delete
      </button>
    </div>
  </form>
</dialog>
