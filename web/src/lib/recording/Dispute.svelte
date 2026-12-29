<!-- Asks what was said where the two speech models disagree. -->
<script lang="ts">
  import type { Passage } from "../platform/backend.ts";
  import { Play } from "../ui/icons.ts";
  import { textOf } from "./text.ts";

  interface Props {
    readonly passage: Extract<Passage, { readonly _tag: "Disputed" }>;
    readonly onsettle: (choice: "Text" | "Alternative") => void;
    /** Not given if there is no sound to listen to. */
    readonly onlisten: (() => void) | undefined;
  }

  const { passage, onsettle, onlisten }: Props = $props();
</script>

<div class="bg-muted mt-3 grid gap-2 rounded-xl p-3 text-sm">
  <p class="text-muted-foreground text-xs">The two speech models heard something different.</p>
  <div class="flex flex-wrap gap-2">
    <button type="button" class="text-button bg-background" onclick={() => onsettle("Text")}>
      {textOf(passage.words) || "Nothing"}
    </button>
    <button type="button" class="text-button bg-background" onclick={() => onsettle("Alternative")}>
      {passage.alternative || "Nothing"}
    </button>
    {#if onlisten}
      <button type="button" class="text-button bg-transparent" onclick={onlisten}>
        <Play /> Listen
      </button>
    {/if}
  </div>
</div>
