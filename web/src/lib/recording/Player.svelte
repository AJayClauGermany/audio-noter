<!-- Plays a recording, from any place in its waveform. -->
<script lang="ts">
  import type { NoteRecording } from "../notes/note.ts";
  import { formatDuration } from "../ui/format.ts";
  import { Pause, Play } from "../ui/icons.ts";
  import Waveform from "../ui/Waveform.svelte";
  import type { Playback } from "./playback.svelte.ts";

  interface Props {
    readonly recording: NoteRecording;
    readonly playback: Playback;
  }

  const { recording, playback }: Props = $props();
</script>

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
</div>

<audio
  bind:this={playback.element}
  src={playback.source}
  bind:currentTime={playback.seconds}
  bind:paused={playback.isPaused}
  preload="auto"
></audio>
