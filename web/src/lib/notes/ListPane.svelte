<!-- The list of notes, with what belongs above and below it. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import Problem from "../recording/Problem.svelte";
  import RecordButton from "../recording/RecordButton.svelte";
  import RecordingPanel from "../recording/RecordingPanel.svelte";
  import ModelOffer from "../settings/ModelOffer.svelte";
  import ListHeader from "./ListHeader.svelte";
  import NoteList from "./NoteList.svelte";

  interface Props {
    /** Only the notes of this folder are listed. All of them if null. */
    readonly folder: string | null;
    /** The note that is open. */
    readonly selected: string | undefined;
    readonly onchoose: (folder: string | null) => void;
    readonly onaddfolder: () => void;
    readonly onopen: (id: string) => void;
    readonly onwrite: () => void;
    readonly onbringin: (files: readonly File[]) => void;
    readonly onrecord: () => void;
  }

  const { folder, selected, onchoose, onaddfolder, onopen, onwrite, onbringin, onrecord }: Props =
    $props();

  const { session } = getApp();
  const isRecording = $derived(session.state._tag !== "Idle");
</script>

<section
  aria-label="All notes"
  class={["min-h-0 flex-col border-r md:flex", selected === undefined ? "flex" : "hidden"]}
>
  <ListHeader {folder} {onchoose} {onaddfolder} {onwrite} {onbringin} />
  <NoteList {folder} {selected} onselect={onopen} />
  <ModelOffer />
  <!-- Phones show the list or the note. Going back to the list must not hide the way to stop. -->
  <div class="md:hidden">
    <Problem />
    <RecordingPanel />
  </div>
  <div class={["justify-center border-t p-4 md:flex", isRecording ? "hidden" : "flex"]}>
    <RecordButton hasNote={selected !== undefined} {onrecord} />
  </div>
</section>
