<!-- Where notes, recordings and models are, and a way to get there. -->
<script lang="ts">
  import { Effect } from "effect";

  import { type Place, Places } from "../platform/places.ts";
  import { getRuntime } from "../runtime.ts";
  import { Folder } from "../ui/icons.ts";

  const runtime = getRuntime();

  const LABELS = {
    Notes: "Notes and settings",
    Recordings: "Recordings",
    Models: "Speech models",
  } satisfies Record<Place["kept"], string>;

  let problem = $state<string>();

  const places = runtime.runPromise(
    Places.use(({ all }) => all).pipe(
      Effect.catch((error) =>
        Effect.logWarning("The folders are unknown", error).pipe(Effect.as([])),
      ),
    ),
  );

  async function show(kept: Place["kept"]) {
    problem = await runtime.runPromise(
      Places.use(({ open }) => open(kept)).pipe(
        Effect.match({
          onSuccess: () => undefined,
          onFailure: ({ message }) => `The folder could not be opened: ${message}`,
        }),
      ),
    );
  }
</script>

<section aria-label="Where everything is" class="grid gap-1">
  <h3 class="font-medium">Where everything is</h3>
  {#await places then all}
    {#if all.length === 0}
      <p class="text-muted-foreground text-xs">
        In this browser. Deleting its data for this website also deletes your notes and recordings.
      </p>
    {:else}
      <ul>
        {#each all as { kept, path } (kept)}
          <li class="flex items-center gap-3 py-1">
            <div class="grid min-w-0 flex-1">
              <span class="text-sm">{LABELS[kept]}</span>
              <span class="text-muted-foreground text-xs break-all select-text">{path}</span>
            </div>
            <button
              type="button"
              class="icon-button"
              aria-label="Open the folder: {LABELS[kept]}"
              title="Open the folder"
              onclick={() => show(kept)}
            >
              <Folder />
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {/await}
  {#if problem !== undefined}<p role="alert" class="text-destructive text-xs">{problem}</p>{/if}
</section>
