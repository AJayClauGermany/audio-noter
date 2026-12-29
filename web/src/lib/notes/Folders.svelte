<!-- The folders, next to the list of notes. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import { Folder, FolderPlus, NotebookText, PanelLeft } from "../ui/icons.ts";

  interface Props {
    /** All notes if null. */
    readonly chosen: string | null;
    readonly onchoose: (folder: string | null) => void;
    readonly onadd: () => void;
  }

  const { chosen, onchoose, onadd }: Props = $props();

  const { library, settings } = getApp();
</script>

{#snippet folderButton(name: string | null, count: number)}
  <button
    type="button"
    aria-current={chosen === name}
    onclick={() => onchoose(name)}
    class="aria-current:bg-sidebar-accent aria-current:text-sidebar-accent-foreground hover:bg-accent/60 focus-visible:ring-ring/50 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-3"
  >
    {#if name === null}<NotebookText class="size-4" />{:else}<Folder class="size-4" />{/if}
    <span class="min-w-0 flex-1 truncate">{name ?? "All notes"}</span>
    <span class="text-xs opacity-60">{count}</span>
  </button>
{/snippet}

<aside class="bg-sidebar hidden min-h-0 flex-col border-r p-3 lg:flex">
  <header class="flex items-center pb-2">
    <h1 class="flex-1 px-2 text-lg font-bold tracking-tight">Notes</h1>
    <button
      type="button"
      class="icon-button"
      aria-label="Hide the folders"
      title="Hide the folders"
      onclick={() => settings.change({ hasSidebar: false })}
    >
      <PanelLeft />
    </button>
  </header>
  <nav aria-label="Folders" class="grid min-h-0 flex-1 content-start gap-0.5 overflow-y-auto">
    {@render folderButton(null, library.notes.length)}
    {#each library.folders as name (name)}
      {@render folderButton(name, library.notes.filter((it) => it.folder === name).length)}
    {/each}
  </nav>
  <button type="button" class="text-button mt-2 bg-transparent" onclick={onadd}>
    <FolderPlus /> New folder
  </button>
</aside>
