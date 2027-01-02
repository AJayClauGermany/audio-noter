<!-- What can be done with a note. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import Rewriter from "../rewriting/Rewriter.svelte";
  import {
    ChevronLeft,
    Ellipsis,
    FileMusic,
    FileText,
    Folder,
    Mic,
    Pin,
    PinOff,
    Trash,
  } from "../ui/icons.ts";
  import Menu from "../ui/Menu.svelte";
  import MenuItem from "../ui/MenuItem.svelte";
  import ExportDialog from "./ExportDialog.svelte";
  import type { Note } from "./note.ts";
  import SendButton from "./SendButton.svelte";

  interface Props {
    readonly note: Note;
    readonly onclose: () => void;
    readonly onmove: () => void;
  }

  const { note, onclose, onmove }: Props = $props();

  const { library, session } = getApp();

  let files = $state<FileList>();
  let picker = $state.raw<HTMLInputElement>();
  let deleting = $state.raw<HTMLDialogElement>();
  let isExporting = $state(false);

  async function addFiles() {
    for (const file of files ?? []) {
      // oxlint-disable-next-line no-await-in-loop -- in the order in which they were chosen
      await session.add(note.id, file);
    }
    files = undefined;
  }

  async function remove() {
    onclose();
    await library.remove(note.id);
  }
</script>

<header class="flex items-center gap-1 px-3 py-2">
  <button type="button" class="icon-button md:hidden" aria-label="Back" onclick={onclose}>
    <ChevronLeft />
  </button>
  <span class="flex-1"></span>
  <button
    type="button"
    class="icon-button"
    aria-label="Record into this note"
    title="Record into this note"
    disabled={session.state._tag !== "Idle"}
    onclick={() => session.start(note.id)}
  >
    <Mic />
  </button>
  <SendButton {note} />
  <Rewriter
    {note}
    onreplace={(body) => library.write(note.id, body)}
    onadd={(text) => library.write(note.id, `${note.body}\n\n${text}`)}
  />
  <Menu label="More">
    {#snippet icon()}<Ellipsis />{/snippet}
    <MenuItem onclick={() => library.update(note.id, () => ({ isPinned: !note.isPinned }))}>
      {#if note.isPinned}<PinOff /> Unpin{:else}<Pin /> Pin to the top{/if}
    </MenuItem>
    <MenuItem onclick={onmove}><Folder /> Move to a folder…</MenuItem>
    <MenuItem onclick={() => picker?.click()}><FileMusic /> Add a sound file…</MenuItem>
    <MenuItem onclick={() => (isExporting = true)}><FileText /> Export as Markdown…</MenuItem>
    <MenuItem isDestructive onclick={() => deleting?.showModal()}><Trash /> Delete…</MenuItem>
  </Menu>
  <input
    bind:this={picker}
    bind:files
    type="file"
    accept="audio/*"
    multiple
    hidden
    aria-label="Sound files"
    onchange={addFiles}
  />
</header>

{#if isExporting}
  <ExportDialog {note} onclose={() => (isExporting = false)} />
{/if}

<dialog bind:this={deleting} class="dialog" aria-label="Delete note">
  <form method="dialog" class="grid gap-4">
    <p>
      Delete this note{note.recordings.length > 0 ? " and its recordings" : ""}? This cannot be
      undone.
    </p>
    <div class="flex justify-end gap-2">
      <button class="text-button">Keep</button>
      <button class="text-button text-destructive" onclick={remove}>Delete</button>
    </div>
  </form>
</dialog>
