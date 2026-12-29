<!-- What can be done with a recording, apart from playing it. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import { type NoteRecording, spokenIn } from "../notes/note.ts";
  import { Ellipsis, FileText, ListX, Trash, VolumeX, WandSparkles } from "../ui/icons.ts";
  import Menu from "../ui/Menu.svelte";
  import MenuItem from "../ui/MenuItem.svelte";

  interface Props {
    readonly noteId: string;
    readonly recording: NoteRecording;
  }

  const { noteId, recording }: Props = $props();

  const { library, pipeline } = getApp();

  let deleting = $state.raw<HTMLDialogElement>();
  let silencing = $state.raw<HTMLDialogElement>();

  const hasWords = $derived(spokenIn(recording) !== "");
  /** The models still need the sound, and the text may change. */
  const isBusy = $derived((pipeline.progress.get(recording.id)?._tag ?? "Failed") !== "Failed");
</script>

<Menu label="More about this recording">
  {#snippet icon()}<Ellipsis />{/snippet}
  {#if hasWords && !isBusy}
    <MenuItem onclick={() => pipeline.add(noteId, recording.id, "Summarized")}>
      <WandSparkles /> Summarise
    </MenuItem>
    {#if recording.summary !== null}
      <MenuItem
        onclick={() => library.updateRecording(noteId, recording.id, () => ({ summary: null }))}
      >
        <ListX /> Remove the summary
      </MenuItem>
    {/if}
    <MenuItem onclick={() => library.addAsText(noteId, recording.id)}>
      <FileText /> Add as text below
    </MenuItem>
    {#if recording.hasSound}
      <MenuItem isDestructive onclick={() => silencing?.showModal()}>
        <VolumeX /> Delete only the sound…
      </MenuItem>
    {/if}
  {/if}
  <MenuItem isDestructive onclick={() => deleting?.showModal()}>
    <Trash /> Delete recording…
  </MenuItem>
</Menu>

<dialog bind:this={silencing} class="dialog" aria-label="Delete the sound">
  <form method="dialog" class="grid gap-4">
    <p>Delete the sound? What was said stays. This cannot be undone.</p>
    <div class="flex justify-end gap-2">
      <button class="text-button">Keep</button>
      <button
        class="text-button text-destructive"
        onclick={() => library.removeSound(noteId, recording.id)}
      >
        Delete the sound
      </button>
    </div>
  </form>
</dialog>

<dialog bind:this={deleting} class="dialog" aria-label="Delete recording">
  <form method="dialog" class="grid gap-4">
    <p>Delete this recording and what was said in it? This cannot be undone.</p>
    <div class="flex justify-end gap-2">
      <button class="text-button">Keep</button>
      <!-- Not a submission: this dialog is gone as soon as its recording is. -->
      <button
        type="button"
        class="text-button text-destructive"
        onclick={() => library.removeRecording(noteId, recording.id)}
      >
        Delete
      </button>
    </div>
  </form>
</dialog>
