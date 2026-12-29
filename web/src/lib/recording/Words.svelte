<!-- Words of a recording. A click on one plays from there. -->
<script lang="ts">
  import type { Word } from "../platform/backend.ts";

  interface Props {
    readonly words: readonly Word[];
    /** What is playing, in milliseconds. */
    readonly now: number | undefined;
    readonly canPlay: boolean;
    readonly onplay: (milliseconds: number) => void;
  }

  const { words, now, canPlay, onplay }: Props = $props();

  const isNow = (word: Word) => now !== undefined && word.startMs <= now && now < word.endMs;
</script>

{#each words as word, position (position)}
  <button
    type="button"
    tabindex="-1"
    disabled={!canPlay}
    onclick={() => onplay(word.startMs)}
    class={["enabled:hover:bg-accent rounded-sm", isNow(word) && "bg-primary/40"]}
  >
    {word.text}
  </button>{" "}
{/each}
