<!-- The words of a recording. A click on one plays from there, or decides what was meant. -->
<script lang="ts">
  import type { Passage } from "../platform/backend.ts";
  import Dispute from "./Dispute.svelte";
  import { textOf } from "./text.ts";
  import Words from "./Words.svelte";

  interface Props {
    readonly passages: readonly Passage[];
    /** What is playing, in milliseconds. */
    readonly now: number | undefined;
    /** Whether there is still sound. */
    readonly canPlay: boolean;
    readonly onplay: (milliseconds: number) => void;
    readonly ondecide: (index: number, choice: "Text" | "Alternative") => void;
  }

  const { passages, now, canPlay, onplay, ondecide }: Props = $props();

  /** The disputed passage that is being decided. */
  let deciding = $state<number>();
  const question = $derived.by(() => {
    const passage = deciding === undefined ? undefined : passages[deciding];
    return passage?._tag === "Disputed" ? passage : undefined;
  });

  function settle(choice: "Text" | "Alternative") {
    if (deciding !== undefined) {
      ondecide(deciding, choice);
    }
    deciding = undefined;
  }

  /** Plays the disputed passage, and the second before it. */
  function listen() {
    const previous = passages[(deciding ?? 0) - 1]?.words.at(-1);
    const start = question?.words[0]?.startMs ?? previous?.endMs ?? 0;
    onplay(Math.max(0, start - 1000));
  }
</script>

<p class="mt-2 max-h-64 overflow-y-auto border-t pt-2 leading-relaxed" aria-label="Every word">
  {#each passages as passage, index (index)}
    {#if passage._tag === "Disputed"}
      <button
        type="button"
        aria-expanded={deciding === index}
        aria-label="Unclear: {textOf(passage.words) || 'nothing'}"
        onclick={() => (deciding = deciding === index ? undefined : index)}
        class="decoration-primary aria-expanded:bg-primary/30 rounded-sm underline decoration-wavy decoration-2 underline-offset-4"
      >
        {textOf(passage.words) || "[…]"}
      </button>{" "}
    {:else}
      <Words words={passage.words} {now} {canPlay} {onplay} />
    {/if}
  {/each}
</p>
{#if question !== undefined}
  <Dispute passage={question} onsettle={settle} onlisten={canPlay ? listen : undefined} />
{/if}
