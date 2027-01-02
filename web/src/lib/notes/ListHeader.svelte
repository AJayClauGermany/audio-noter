<!-- Above the list: which folder it shows, and what can be done there. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import SettingsDialog from "../settings/SettingsDialog.svelte";
  import { FileInput, PanelLeft, SquarePen, Trash } from "../ui/icons.ts";

  interface Props {
    /** All notes if null. */
    readonly folder: string | null;
    readonly onchoose: (folder: string | null) => void;
    readonly onaddfolder: () => void;
    readonly onwrite: () => void;
    readonly onbringin: (files: readonly File[]) => void;
  }

  const { folder, onchoose, onaddfolder, onwrite, onbringin }: Props = $props();

  const { library, settings } = getApp();

  let deletingFolder = $state.raw<HTMLDialogElement>();
  let picker = $state.raw<HTMLInputElement>();

  const { hasSidebar } = $derived(settings.choices);
  const inFolder = $derived(library.notes.filter((it) => it.folder === folder).length);

  function bringIn({ currentTarget }: { readonly currentTarget: HTMLInputElement }) {
    onbringin([...(currentTarget.files ?? [])]);
    // So that the same files can be chosen again.
    currentTarget.value = "";
  }

  /** The options of a `select` are texts, and a folder can have any name. */
  const FOLDER = "folder:";
  function chooseOption(option: string) {
    if (option === "new") {
      onaddfolder();
    } else {
      onchoose(option.startsWith(FOLDER) ? option.slice(FOLDER.length) : null);
    }
  }
</script>

<header class="flex items-center gap-1 px-3 py-2">
  {#if !hasSidebar}
    <button
      type="button"
      class="icon-button hidden lg:inline-flex"
      aria-label="Show the folders"
      title="Show the folders"
      onclick={() => settings.change({ hasSidebar: true })}
    >
      <PanelLeft />
    </button>
  {/if}
  <select
    aria-label="Folder"
    class={[
      "min-w-0 flex-1 truncate bg-transparent px-1 text-lg font-bold",
      hasSidebar && "lg:hidden",
    ]}
    bind:value={() => (folder === null ? "all" : `${FOLDER}${folder}`), chooseOption}
  >
    <option value="all">All notes</option>
    {#each library.folders as name (name)}<option value="{FOLDER}{name}">{name}</option>{/each}
    <option value="new">New folder…</option>
  </select>
  {#if hasSidebar}
    <h2 class="hidden min-w-0 flex-1 truncate px-2 text-lg font-bold lg:block">
      {folder ?? "All notes"}
    </h2>
  {/if}
  {#if folder !== null}
    <button
      type="button"
      class="icon-button"
      aria-label="Delete this folder"
      title="Delete this folder"
      onclick={() => deletingFolder?.showModal()}
    >
      <Trash />
    </button>
  {/if}
  <SettingsDialog />
  <button
    type="button"
    class="icon-button"
    aria-label="Bring in files"
    title="Bring in notes and recordings from files"
    onclick={() => picker?.click()}
  >
    <FileInput />
  </button>
  <input
    bind:this={picker}
    type="file"
    accept="audio/*,.md,.txt"
    multiple
    hidden
    aria-label="Notes and recordings"
    onchange={bringIn}
  />
  <button
    type="button"
    class="icon-button"
    aria-label="New note without recording"
    title="New note without recording"
    onclick={onwrite}
  >
    <SquarePen />
  </button>
</header>

<dialog bind:this={deletingFolder} class="dialog" aria-label="Delete folder">
  <form method="dialog" class="grid gap-4">
    <p>
      Delete the folder “{folder}”?
      {#if inFolder > 0}Its {inFolder === 1 ? "note stays" : `${inFolder} notes stay`}, in “All
        notes”.{/if}
    </p>
    <div class="flex justify-end gap-2">
      <button class="text-button">Keep</button>
      <button
        class="text-button text-destructive"
        onclick={() => folder !== null && library.removeFolder(folder)}
      >
        Delete the folder
      </button>
    </div>
  </form>
</dialog>
