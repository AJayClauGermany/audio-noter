<!-- Shows a note as Markdown, with text in place of its recordings, to copy or to save it. -->
<script lang="ts">
  import { Effect, Match } from "effect";

  import { Backend, type Detail, type Document } from "../platform/backend.ts";
  import { type ExportError, Exporter } from "../platform/exporter.ts";
  import { getRuntime } from "../runtime.ts";
  import { contentsOf, type Note } from "./note.ts";

  interface Props {
    readonly note: Note;
    readonly onclose: () => void;
  }

  const { note, onclose }: Props = $props();

  type Outcome =
    | { readonly _tag: "Done"; readonly message: string }
    | { readonly _tag: "Failed"; readonly message: string };

  const DETAILS: readonly { detail: Detail; label: string; description: string }[] = [
    {
      detail: "Summaries",
      label: "Summaries",
      description: "And everything that was said where there is no summary",
    },
    { detail: "Everything", label: "Everything that was said", description: "Word for word" },
  ];

  const runtime = getRuntime();

  let detail = $state<Detail>("Summaries");
  let withSound = $state(false);
  let written = $state.raw<Document>();
  let outcome = $state.raw<Outcome>();

  const hasSound = $derived(note.recordings.some((recording) => recording.hasSound));

  const explain = Match.typeTags<ExportError>()({
    SoundMissing: ({ name }) =>
      `The sound of “${name}” is gone. Export without the sound files instead.`,
    NotExported: ({ message }) => `The note could not be saved: ${message}`,
  });

  $effect(() => {
    const contents = contentsOf(note);
    const outdated = new AbortController();
    void runtime
      .runPromise(Backend.use((backend) => backend.writeOut(contents, detail, withSound)))
      .then((answer) => {
        if (!outdated.signal.aborted) {
          written = answer;
          outcome = undefined;
        }
        return undefined;
      });
    return () => outdated.abort();
  });

  async function copy() {
    await navigator.clipboard.writeText(written?.markdown ?? "");
    outcome = { _tag: "Done", message: "Copied." };
  }

  async function save() {
    if (written === undefined) {
      return;
    }
    const document = written;
    outcome = await runtime.runPromise(
      Exporter.use((exporter) => exporter.save(document)).pipe(
        Effect.match({
          onSuccess: (place): Outcome => ({ _tag: "Done", message: `Saved to ${place}` }),
          onFailure: (error): Outcome => ({ _tag: "Failed", message: explain(error) }),
        }),
      ),
    );
  }
</script>

<dialog {@attach (dialog) => dialog.showModal()} {onclose} class="dialog w-2xl" aria-label="Export">
  <form method="dialog" class="grid gap-4">
    <h2 class="text-lg font-semibold">Export as Markdown</h2>
    {#if note.recordings.length > 0}
      <fieldset class="grid gap-2">
        <legend class="mb-1 text-sm font-medium">In place of recordings</legend>
        {#each DETAILS as { detail: value, label, description } (value)}
          <label class="flex items-start gap-3 text-sm">
            <input type="radio" {value} bind:group={detail} class="accent-primary mt-0.5 size-4" />
            <span class="grid">
              {label}
              <span class="text-muted-foreground text-xs">{description}</span>
            </span>
          </label>
        {/each}
      </fieldset>
      {#if hasSound}
        <label class="flex items-start gap-3 text-sm">
          <input type="checkbox" bind:checked={withSound} class="accent-primary mt-0.5 size-4" />
          <span class="grid">
            Include the sound files
            <span class="text-muted-foreground text-xs">
              Comments in the text say which file belongs where
            </span>
          </span>
        </label>
      {/if}
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (so that the keyboard can scroll it) -->
    <pre
      tabindex="0"
      aria-label="Preview"
      class="bg-muted focus-visible:ring-ring/50 max-h-[40vh] overflow-y-auto rounded-xl p-3 font-mono text-xs whitespace-pre-wrap outline-none focus-visible:ring-3">{written?.markdown}</pre>
    {#if outcome !== undefined}
      <p
        role={outcome._tag === "Failed" ? "alert" : "status"}
        class={["text-sm break-words", outcome._tag === "Failed" && "text-destructive"]}
      >
        {outcome.message}
      </p>
    {/if}
    <div class="flex flex-wrap justify-end gap-2">
      <button class="text-button">Close</button>
      <button type="button" class="text-button" disabled={written === undefined} onclick={copy}>
        Copy
      </button>
      <button
        type="button"
        class="text-button bg-primary text-primary-foreground hover:bg-primary/90"
        disabled={written === undefined}
        onclick={save}
      >
        Save {withSound ? "files" : "file"}
      </button>
    </div>
  </form>
</dialog>
