<!-- A recording: its name, its sound, and a summary or what was said. Opened, it shows every word. -->
<script lang="ts">
  import { onDestroy } from "svelte";

  import { getApp } from "../app.svelte.ts";
  import { countDisputed, type NoteRecording, now, spokenIn } from "../notes/note.ts";
  import { getRuntime } from "../runtime.ts";
  import { ChevronDown } from "../ui/icons.ts";
  import { Playback } from "./playback.svelte.ts";
  import Player from "./Player.svelte";
  import RecordingMenu from "./RecordingMenu.svelte";
  import RecordingStatus from "./RecordingStatus.svelte";
  import RecordingText from "./RecordingText.svelte";

  interface Props {
    readonly noteId: string;
    readonly recording: NoteRecording;
  }

  const { noteId, recording }: Props = $props();

  const { library } = getApp();

  // svelte-ignore state_referenced_locally (each card shows one recording)
  const playback = new Playback(getRuntime(), recording.id);
  let isOpen = $state(false);

  const hasWords = $derived(
    spokenIn(recording) !== "" || countDisputed(recording.transcription) > 0,
  );

  onDestroy(() => playback.close());

  function rename(name: string) {
    library.updateRecording(noteId, recording.id, () => ({ name }));
    library.update(noteId, () => ({ changedAt: now() }));
  }
</script>

<section
  class="bg-card grid gap-2 rounded-2xl border p-3 text-sm leading-normal"
  aria-label={recording.name.trim() || "Recording"}
>
  <header class="flex items-start gap-1">
    <div class="grid min-w-0 flex-1 gap-0.5">
      <input
        aria-label="Name of the recording"
        placeholder="Recording"
        value={recording.name}
        oninput={({ currentTarget }) => rename(currentTarget.value)}
        onkeydown={({ key, currentTarget }) => key === "Enter" && currentTarget.blur()}
        class="placeholder:text-foreground focus-visible:ring-ring/50 -ml-1 truncate rounded-md bg-transparent px-1 font-semibold outline-none focus-visible:ring-3"
      />
      <RecordingStatus {noteId} {recording} onreview={() => (isOpen = true)} />
    </div>
    <RecordingMenu {noteId} {recording} />
    <button
      type="button"
      class="icon-button"
      aria-label="What was said"
      aria-expanded={isOpen}
      disabled={!hasWords}
      onclick={() => (isOpen = !isOpen)}
    >
      <ChevronDown class={isOpen ? "rotate-180" : ""} />
    </button>
  </header>

  {#if recording.hasSound}
    <Player {recording} {playback} />
    {#if playback.isMissing}
      <p role="alert" class="text-destructive text-xs">The sound of this recording is gone.</p>
    {/if}
  {/if}

  <RecordingText
    {recording}
    {playback}
    {isOpen}
    ondecide={(transcription) =>
      library.updateRecording(noteId, recording.id, () => ({ transcription }))}
  />
</section>
