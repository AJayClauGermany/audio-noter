<!-- A note in the list, with the words that the search found. -->
<script lang="ts">
  import type { Entry } from "../platform/backend.ts";
  import { formatWhen } from "../ui/format.ts";
  import { AudioLines } from "../ui/icons.ts";
  import type { Note } from "./note.ts";

  interface Props {
    readonly entry: Entry;
    readonly note: Note | undefined;
    readonly isOpen: boolean;
    readonly onselect: (id: string) => void;
  }

  const { entry, note, isOpen, onselect }: Props = $props();

  type Fragments = Entry["title"];
</script>

{#snippet highlighted(fragments: Fragments)}
  {#each fragments as { text, isMatch }, index (index)}
    {#if isMatch}
      <mark class="bg-primary/50 rounded-xs text-inherit">{text}</mark>
    {:else}{text}{/if}
  {/each}
{/snippet}

<button
  type="button"
  aria-current={isOpen}
  onclick={() => onselect(entry.id)}
  class="focus-visible:ring-ring/50 aria-current:bg-sidebar-accent aria-current:text-sidebar-accent-foreground hover:bg-accent/60 block w-full rounded-lg px-2.5 py-2 text-left outline-none focus-visible:ring-3"
>
  <span class="block truncate text-sm font-semibold">
    {#if entry.title.length === 0}New note{:else}{@render highlighted(entry.title)}{/if}
  </span>
  <span class="flex items-center gap-1.5 text-xs">
    {#if note}
      <span class="shrink-0">{formatWhen(note.changedAt)}</span>
      {#if note.recordings.length > 0}
        <AudioLines class="size-3 shrink-0" aria-label="Has recordings" />
      {/if}
    {/if}
    <span class="truncate opacity-70">{@render highlighted(entry.preview)}</span>
  </span>
</button>
