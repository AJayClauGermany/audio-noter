<!-- The app: folders, the list of notes and the open note, side by side or one at a time. -->
<script lang="ts">
  import { onMount } from "svelte";

  import { App, setApp } from "../app.svelte.ts";
  import RecordingPanel from "../recording/RecordingPanel.svelte";
  import { getRuntime } from "../runtime.ts";
  import ModelOffer from "../settings/ModelOffer.svelte";
  import SettingsDialog from "../settings/SettingsDialog.svelte";
  import { Folder, NotebookText, SquarePen } from "../ui/icons.ts";
  import { isEmpty } from "./note.ts";
  import NoteList from "./NoteList.svelte";
  import NoteView from "./NoteView.svelte";

  const app = new App(getRuntime());
  setApp(app);
  const { library, session } = app;

  /** Only the notes of this folder are listed. All of them if null. */
  let chosenFolder = $state<string | null>(null);
  let selected = $state<string>();

  const note = $derived(selected === undefined ? undefined : library.get(selected));
  const folders = $derived(
    [...new Set(library.notes.map((it) => it.folder).filter((it) => it !== null))].toSorted(
      (a, b) => a.localeCompare(b),
    ),
  );
  // It is gone once its last note has left.
  const folder = $derived(
    chosenFolder !== null && folders.includes(chosenFolder) ? chosenFolder : null,
  );
  const isRecording = $derived(session.state._tag !== "Idle");

  onMount(() => void app.load());

  function open(id: string | undefined) {
    // A note that was opened and left without a word is not worth keeping.
    if (note !== undefined && note.id !== id && isEmpty(note) && !isRecording) {
      void library.remove(note.id);
    }
    selected = id;
  }

  function write() {
    open(library.create(folder).id);
  }

  async function record() {
    if (isRecording) {
      return;
    }
    const created = library.create(folder);
    open(created.id);
    await session.start(created.id);
  }

  function handleShortcut(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.code === "Space") {
      event.preventDefault();
      void (isRecording ? session.stop() : record());
    }
  }

  const flush = () => void library.flush();
</script>

<svelte:window onkeydown={handleShortcut} onpagehide={flush} onblur={flush} />

{#snippet folderButton(name: string | null, count: number)}
  <button
    type="button"
    aria-current={folder === name}
    onclick={() => (chosenFolder = name)}
    class="aria-current:bg-sidebar-accent aria-current:text-sidebar-accent-foreground hover:bg-accent/60 focus-visible:ring-ring/50 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-3"
  >
    {#if name === null}<NotebookText class="size-4" />{:else}<Folder class="size-4" />{/if}
    <span class="min-w-0 flex-1 truncate">{name ?? "All notes"}</span>
    <span class="text-xs opacity-60">{count}</span>
  </button>
{/snippet}

<div
  class="grid h-dvh grid-cols-[minmax(0,1fr)] md:grid-cols-[18rem_minmax(0,1fr)] lg:grid-cols-[12rem_18rem_minmax(0,1fr)]"
>
  <aside class="bg-sidebar hidden border-r p-3 lg:block">
    <h1 class="px-2 pt-1 pb-3 text-lg font-bold tracking-tight">Notes</h1>
    <nav aria-label="Folders" class="grid gap-0.5">
      {@render folderButton(null, library.notes.length)}
      {#each folders as name (name)}
        {@render folderButton(name, library.notes.filter((it) => it.folder === name).length)}
      {/each}
    </nav>
  </aside>

  <section
    aria-label="All notes"
    class={["min-h-0 flex-col border-r md:flex", note === undefined ? "flex" : "hidden"]}
  >
    <header class="flex items-center gap-1 px-3 py-2">
      <select
        aria-label="Folder"
        class="min-w-0 flex-1 truncate bg-transparent px-1 text-lg font-bold lg:hidden"
        value={folder ?? ""}
        onchange={({ currentTarget }) => (chosenFolder = currentTarget.value || null)}
      >
        <option value="">All notes</option>
        {#each folders as name (name)}<option value={name}>{name}</option>{/each}
      </select>
      <h2 class="hidden min-w-0 flex-1 truncate px-2 text-lg font-bold lg:block">
        {folder ?? "All notes"}
      </h2>
      <SettingsDialog />
      <button
        type="button"
        class="icon-button"
        aria-label="New note without recording"
        title="New note without recording"
        onclick={write}
      >
        <SquarePen />
      </button>
    </header>
    <NoteList {folder} {selected} onselect={open} />
    <ModelOffer />
    {#if isRecording}
      <!-- Phones show the list or the note. Going back to the list must not hide the way to stop. -->
      <div class="md:hidden"><RecordingPanel /></div>
    {/if}
    <div class={["justify-center border-t p-4 md:flex", isRecording ? "hidden" : "flex"]}>
      <button
        type="button"
        aria-label="Record"
        title="Record a new note (Ctrl or ⌘ + Shift + Space)"
        disabled={isRecording}
        onclick={record}
        class="focus-visible:ring-recording/50 border-muted-foreground/40 flex size-16 items-center justify-center rounded-full border-3 outline-none focus-visible:ring-3 disabled:opacity-40"
      >
        <span class="bg-recording size-12 rounded-full"></span>
      </button>
    </div>
  </section>

  <main class={["min-h-0 min-w-0 flex-col md:flex", note === undefined ? "hidden" : "flex"]}>
    {#if !library.isSaved}
      <p role="alert" class="bg-destructive px-4 py-2 text-sm text-white">
        Your last change could not be saved. Copy it somewhere safe before you close the app.
      </p>
    {/if}
    {#if note !== undefined}
      {#key note.id}
        <NoteView {note} {folders} onclose={() => open(undefined)} />
      {/key}
    {:else}
      <div class="text-muted-foreground m-auto max-w-xs p-6 text-center text-sm">
        <p class="text-foreground mb-1 text-base font-medium">Say it, find it later</p>
        <p>Press the red button and speak. Everything you say can be searched.</p>
      </div>
    {/if}
    {#if session.problem !== undefined}
      <p
        role="alert"
        class="border-destructive/40 text-destructive mx-3 mb-3 rounded-xl border px-4 py-2 text-sm"
      >
        {session.problem}
      </p>
    {/if}
    <RecordingPanel />
  </main>
</div>
