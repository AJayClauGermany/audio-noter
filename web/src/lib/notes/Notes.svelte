<!-- The app: folders, the list of notes and the open note, side by side or one at a time. -->
<script lang="ts">
  import { onMount } from "svelte";

  import { App, setApp } from "../app.svelte.ts";
  import Problem from "../recording/Problem.svelte";
  import RecordingPanel from "../recording/RecordingPanel.svelte";
  import { getRuntime } from "../runtime.ts";
  import Folders from "./Folders.svelte";
  import ListPane from "./ListPane.svelte";
  import NewFolder from "./NewFolder.svelte";
  import { isEmpty } from "./note.ts";
  import NoteView from "./NoteView.svelte";

  const app = new App(getRuntime());
  setApp(app);
  const { library, session, settings } = app;

  /** Only the notes of this folder are listed. All of them if null. */
  let chosenFolder = $state<string | null>(null);
  let selected = $state<string>();
  let isAddingFolder = $state(false);

  const note = $derived(selected === undefined ? undefined : library.get(selected));
  const folder = $derived(
    chosenFolder !== null && library.folders.includes(chosenFolder) ? chosenFolder : null,
  );
  const { hasSidebar } = $derived(settings.choices);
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
    if (note !== undefined && settings.choices.recordInto === "OpenNote") {
      await session.start(note.id);
      return;
    }
    const created = library.create(folder);
    open(created.id);
    await session.start(created.id);
  }

  async function bringIn(files: readonly File[]) {
    const [first] = await session.bringIn(files, folder);
    if (first !== undefined) {
      open(first);
    }
  }

  async function addFolder(name: string) {
    await library.addFolder(name);
    chosenFolder = name;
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

<div
  class={[
    "grid h-dvh grid-cols-[minmax(0,1fr)] md:grid-cols-[18rem_minmax(0,1fr)]",
    hasSidebar && "lg:grid-cols-[13rem_18rem_minmax(0,1fr)]",
  ]}
>
  {#if hasSidebar}
    <Folders
      chosen={folder}
      onchoose={(name) => (chosenFolder = name)}
      onadd={() => (isAddingFolder = true)}
    />
  {/if}

  <ListPane
    {folder}
    selected={note?.id}
    onchoose={(name) => (chosenFolder = name)}
    onaddfolder={() => (isAddingFolder = true)}
    onopen={open}
    onwrite={write}
    onbringin={bringIn}
    onrecord={record}
  />

  <main class={["min-h-0 min-w-0 flex-col md:flex", note === undefined ? "hidden" : "flex"]}>
    {#if !library.isSaved}
      <p role="alert" class="bg-destructive px-4 py-2 text-sm text-white">
        Your last change could not be saved. Copy it somewhere safe before you close the app.
      </p>
    {/if}
    {#if note !== undefined}
      {#key note.id}
        <NoteView {note} onclose={() => open(undefined)} />
      {/key}
    {:else}
      <div class="text-muted-foreground m-auto max-w-xs p-6 text-center text-sm">
        <p class="text-foreground mb-1 text-base font-medium">Say it, find it later</p>
        <p>Press the red button and speak. Everything you say can be searched.</p>
      </div>
    {/if}
    <Problem />
    <RecordingPanel />
  </main>
</div>

{#if isAddingFolder}
  <NewFolder onadd={addFolder} onclose={() => (isAddingFolder = false)} />
{/if}
