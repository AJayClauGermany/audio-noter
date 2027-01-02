<!-- One note: its recordings, its text and what can be done with them. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import RecordingCard from "../recording/RecordingCard.svelte";
  import { formatMoment } from "../ui/format.ts";
  import { CornerLeftUp } from "../ui/icons.ts";
  import { type Note, outsideText } from "./note.ts";
  import NoteEditor from "./NoteEditor.svelte";
  import NoteHeader from "./NoteHeader.svelte";

  interface Props {
    readonly note: Note;
    readonly onclose: () => void;
  }

  const { note, onclose }: Props = $props();

  const { library } = getApp();

  let moving = $state.raw<HTMLDialogElement>();
  let newFolder = $state("");

  const outside = $derived(outsideText(note));

  const move = (folder: string | null) => library.move(note.id, folder);

  function moveToNew() {
    if (newFolder.trim() !== "") {
      void move(newFolder.trim());
      newFolder = "";
    }
  }
</script>

<NoteHeader {note} {onclose} onmove={() => moving?.showModal()} />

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
