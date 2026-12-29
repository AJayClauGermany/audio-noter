<!-- One note: its recordings, its text and what can be done with them. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import RecordingCard from "../recording/RecordingCard.svelte";
  import Rewriter from "../rewriting/Rewriter.svelte";
  import { formatMoment } from "../ui/format.ts";
  import {
    ChevronLeft,
    CornerLeftUp,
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
  import { type Note, outsideText } from "./note.ts";
  import NoteEditor from "./NoteEditor.svelte";

  interface Props {
    readonly note: Note;
    readonly onclose: () => void;
  }

  const { note, onclose }: Props = $props();

  const { library, session } = getApp();

  let files = $state<FileList>();
  let picker = $state.raw<HTMLInputElement>();
  let deleting = $state.raw<HTMLDialogElement>();
  let moving = $state.raw<HTMLDialogElement>();
  let newFolder = $state("");
  let isExporting = $state(false);

  const outside = $derived(outsideText(note));

  async function addFiles() {
    for (const file of files ?? []) {
      // oxlint-disable-next-line no-await-in-loop -- in the order in which they were chosen
      await session.add(note.id, file);
    }
    files = undefined;
  }

  const move = (folder: string | null) => library.move(note.id, folder);

  function moveToNew() {
    if (newFolder.trim() !== "") {
      void move(newFolder.trim());
      newFolder = "";
    }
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
    <MenuItem onclick={() => moving?.showModal()}><Folder /> Move to a folder…</MenuItem>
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

<div class="min-h-0 flex-1 overflow-y-auto">
  <article class="mx-auto max-w-2xl px-6 pb-6">
    <p class="text-muted-foreground mb-4 text-center text-xs">
      {formatMoment(note.createdAt)} ·
      <button
        type="button"
        class="hover:text-foreground underline-offset-2 hover:underline"
        title="Move to a folder"
        onclick={() => moving?.showModal()}
      >
        {note.folder ?? "Add to a folder"}
      </button>
    </p>
    <NoteEditor {note} />
    {#if outside.length > 0}
      <section aria-label="Recordings outside the text" class="mt-6 grid gap-2 border-t pt-4">
        <h2 class="text-muted-foreground text-xs font-semibold">Recordings outside the text</h2>
        {#each outside as recording (recording.id)}
          <RecordingCard noteId={note.id} {recording} />
          <button
            type="button"
            class="text-button justify-self-start bg-transparent"
            onclick={() => library.insertRecording(note.id, recording.id)}
          >
            <CornerLeftUp /> Put back into the text
          </button>
        {/each}
      </section>
    {/if}
  </article>
</div>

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

<dialog bind:this={moving} class="dialog" aria-label="Move to a folder">
  <form method="dialog" class="grid gap-1" onsubmit={moveToNew}>
    <button type="button" class="folder-choice" onclick={() => (move(null), moving?.close())}>
      No folder
    </button>
    {#each library.folders as folder (folder)}
      <button type="button" class="folder-choice" onclick={() => (move(folder), moving?.close())}>
        {folder}
      </button>
    {/each}
    <div class="mt-2 flex gap-2">
      <input
        bind:value={newFolder}
        aria-label="New folder"
        placeholder="New folder"
        class="field"
      />
      <button class="text-button h-9">Move</button>
    </div>
  </form>
</dialog>
