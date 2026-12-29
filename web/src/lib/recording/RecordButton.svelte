<!-- Starts a recording, and says and decides where it goes. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";

  interface Props {
    /** Whether a note is open that could be recorded into. */
    readonly hasNote: boolean;
    readonly onrecord: () => void;
  }

  const { hasNote, onrecord }: Props = $props();

  const { session, settings } = getApp();

  const PLACES = [
    { place: "OpenNote", label: "This note" },
    { place: "NewNote", label: "New note" },
  ] as const;

  const chosen = $derived(hasNote ? settings.choices.recordInto : "NewNote");
</script>

<div class="grid justify-items-center gap-3">
  <button
    type="button"
    aria-label="Record"
    title="Record into {chosen === 'OpenNote'
      ? 'this note'
      : 'a new note'} (Ctrl or ⌘ + Shift + Space)"
    disabled={session.state._tag !== "Idle"}
    onclick={onrecord}
    class="focus-visible:ring-recording/50 border-muted-foreground/40 flex size-16 items-center justify-center rounded-full border-3 outline-none focus-visible:ring-3 disabled:opacity-40"
  >
    <span class="bg-recording size-12 rounded-full"></span>
  </button>
  {#if hasNote}
    <div
      role="radiogroup"
      aria-label="Record into"
      class="bg-muted flex rounded-lg p-0.5 text-xs font-medium"
    >
      {#each PLACES as { place, label } (place)}
        <label
          class="has-checked:bg-background text-muted-foreground has-checked:text-foreground has-focus-visible:ring-ring/50 cursor-pointer rounded-md px-3 py-1 has-checked:shadow-sm has-focus-visible:ring-3"
        >
          <input
            type="radio"
            name="record-into"
            class="sr-only"
            checked={chosen === place}
            onchange={() => settings.change({ recordInto: place })}
          />
          {label}
        </label>
      {/each}
    </div>
  {/if}
</div>
