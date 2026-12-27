<!-- The words of a recording. A click on one plays from there, or decides what was meant. -->
<script lang="ts">
  import type { Passage, Word } from "../platform/backend.ts";
  import Dispute from "./Dispute.svelte";
  import { textOf } from "./text.ts";

  interface Props {
    readonly passages: readonly Passage[];
    /** What is playing, in milliseconds. */
    readonly now: number | undefined;
    readonly onplay: (milliseconds: number) => void;
    readonly ondecide: (index: number, choice: "Text" | "Alternative") => void;
  }

  const { passages, now, onplay, ondecide }: Props = $props();

  /** The disputed passage that is being decided. */
  let deciding = $state<number>();
  const question = $derived.by(() => {
    const passage = deciding === undefined ? undefined : passages[deciding];
    return passage?._tag === "Disputed" ? passage : undefined;
  });

  const isNow = (word: Word) => now !== undefined && word.startMs <= now && now < word.endMs;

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

<p class="mt-3 max-h-64 overflow-y-auto border-t pt-3 text-sm leading-relaxed">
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
      {#each passage.words as word, position (position)}
        <button
          type="button"
          tabindex="-1"
          onclick={() => onplay(word.startMs)}
          class={["hover:bg-accent rounded-sm", isNow(word) && "bg-primary/40"]}
        >
          {word.text}
        </button>{" "}
      {/each}
    {/if}
  {/each}
</p>
{#if question !== undefined}
  <Dispute passage={question} onsettle={settle} onlisten={listen} />
{/if}
