<!-- What a recording says: its summary, or how it begins. Opened, it shows every word. -->
<script lang="ts">
  import { type NoteRecording, settle, spokenIn, transcriptOf } from "../notes/note.ts";
  import NotePreview from "../notes/NotePreview.svelte";
  import type { Passage } from "../platform/backend.ts";
  import type { Playback } from "./playback.svelte.ts";
  import WhatWasSaid from "./WhatWasSaid.svelte";

  interface Props {
    readonly recording: NoteRecording;
    readonly playback: Playback;
    readonly isOpen: boolean;
    readonly ondecide: (transcription: NoteRecording["transcription"]) => void;
  }

  const { recording, playback, isOpen, ondecide }: Props = $props();

  const { transcription, summary } = $derived(recording);
  const spoken = $derived(spokenIn(recording));
  const passages = $derived.by((): readonly Passage[] => {
    if (transcription._tag === "Checked") {
      return transcription.passages.map((passage) => ({ ...passage, words: [...passage.words] }));
    }
    const { words } = transcriptOf(transcription);
    return words.length > 0 ? [{ _tag: "Agreed", words }] : [];
  });
</script>

<div data-own-events class="select-text">
  {#if summary !== null}
    {#key summary}<div aria-label="Summary" role="group">
        <NotePreview markdown={summary} />
      </div>{/key}
  {:else if spoken !== "" && !isOpen}
    <p class="line-clamp-3">{spoken}</p>
  {/if}
  {#if isOpen}
    <WhatWasSaid
      {passages}
      now={playback.now}
      canPlay={recording.hasSound}
      onplay={(from) => playback.playFrom(from)}
      ondecide={(index, choice) => ondecide(settle(transcription, index, choice))}
    />
  {/if}
</div>
