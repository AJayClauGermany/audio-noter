<!-- The notes of a folder, grouped by when they changed, and a search over everything said. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import { Backend, type Listing, type Period } from "../platform/backend.ts";
  import { getRuntime } from "../runtime.ts";
  import { Search } from "../ui/icons.ts";
  import { now, summarize } from "./note.ts";
  import NoteRow from "./NoteRow.svelte";

  interface Props {
    readonly folder: string | null;
    readonly selected: string | undefined;
    readonly onselect: (id: string) => void;
  }

  const { folder, selected, onselect }: Props = $props();

  const PERIODS: Record<Period, string> = {
    Pinned: "Pinned",
    Today: "Today",
    Yesterday: "Yesterday",
    LastWeek: "Previous 7 days",
    LastMonth: "Previous 30 days",
    Earlier: "Earlier",
  };

  const { library } = getApp();
  const runtime = getRuntime();

  let search = $state("");
  let listing = $state.raw<Listing>({ sections: [] });
  const notes = $derived(new Map(library.notes.map((note) => [note.id, note])));
  const summaries = $derived(library.notes.map(summarize));

  $effect(() => {
    const request = {
      notes: summaries,
      folder,
      search,
      now: now(),
      utcOffsetMinutes: -new Date().getTimezoneOffset(),
    };
    // Aborted when something changed meanwhile, so that an old answer never replaces a new one.
    const outdated = new AbortController();
    void runtime.runPromise(Backend.use((backend) => backend.browse(request))).then((answer) => {
      if (!outdated.signal.aborted) {
        listing = answer;
      }
      return undefined;
    });
    return () => outdated.abort();
  });
</script>

<label class="relative mx-3 mb-2 block">
  <span class="sr-only">Search</span>
  <Search class="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
  <input
    type="search"
    bind:value={search}
    placeholder="Search what was said"
    class="field w-full pl-8"
  />
</label>

<nav aria-label="Notes" class="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
  {#each listing.sections as { period, entries } (period)}
    <h2 class="text-muted-foreground px-2 pt-3 pb-1 text-xs font-semibold">{PERIODS[period]}</h2>
    <ul>
      {#each entries as entry (entry.id)}
        <li>
          <NoteRow {entry} note={notes.get(entry.id)} isOpen={entry.id === selected} {onselect} />
        </li>
      {/each}
    </ul>
  {:else}
    <p class="text-muted-foreground px-2 py-8 text-center text-sm">
      {search.trim() === "" ? "No notes yet" : "Nothing found"}
    </p>
  {/each}
</nav>
