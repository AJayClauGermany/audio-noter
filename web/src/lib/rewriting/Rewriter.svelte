<!-- Offers other ways to say what a note says. Nothing changes until the person accepts it. -->
<script lang="ts">
  import { Effect } from "effect";

  import { getApp } from "../app.svelte.ts";
  import { contentsOf, type Note } from "../notes/note.ts";
  import NotePreview from "../notes/NotePreview.svelte";
  import { Backend } from "../platform/backend.ts";
  import { getRuntime } from "../runtime.ts";
  import { explainProblem, rewrite } from "./rewrite.ts";
  import RewriteMenu from "./RewriteMenu.svelte";
  import { type RewriteName, STYLES } from "./styles.ts";

  interface Props {
    readonly note: Note;
    readonly onreplace: (markdown: string) => void;
    readonly onadd: (markdown: string) => void;
  }

  const { note, onreplace, onadd }: Props = $props();

  type State =
    | { readonly _tag: "Idle" }
    | { readonly _tag: "Running"; readonly stop: AbortController }
    | { readonly _tag: "Done"; readonly text: string }
    | { readonly _tag: "Failed"; readonly message: string };

  const { settings } = getApp();
  const runtime = getRuntime();

  let current = $state.raw<State>({ _tag: "Idle" });
  let name = $state<RewriteName>("Tidied");
  let dialog = $state.raw<HTMLDialogElement>();

  async function start(chosen: RewriteName) {
    const stop = new AbortController();
    name = chosen;
    current = { _tag: "Running", stop };
    dialog?.showModal();
    const result = await runtime.runPromise(
      Effect.gen(function* () {
        const backend = yield* Backend;
        // Its recordings are part of what a note says.
        const { markdown } = yield* backend.writeOut(contentsOf(note), "Everything", false);
        return yield* chosen === "Tidied"
          ? backend.tidy(markdown)
          : rewrite(markdown, chosen, settings.choices.assistant);
      }).pipe(
        Effect.match({
          onSuccess: (text): State => ({ _tag: "Done", text }),
          onFailure: (problem): State => ({ _tag: "Failed", message: explainProblem(problem) }),
        }),
      ),
    );
    if (!stop.signal.aborted) {
      current = result;
    }
  }

  function close() {
    if (current._tag === "Running") {
      current.stop.abort();
    }
    current = { _tag: "Idle" };
  }

  function accept(use: (text: string) => void) {
    if (current._tag === "Done") {
      use(current.text);
    }
    dialog?.close();
  }
</script>

<RewriteMenu onchoose={start} />

<dialog bind:this={dialog} onclose={close} class="dialog w-xl" aria-label="Rewritten note">
  <div class="grid gap-4">
    <h2 class="font-semibold">{STYLES.find((style) => style.name === name)?.label}</h2>
    {#if current._tag === "Running"}
      <p role="status" class="text-muted-foreground animate-pulse text-sm">Rewriting…</p>
    {:else if current._tag === "Failed"}
      <p role="alert" class="text-destructive text-sm">{current.message}</p>
    {:else if current._tag === "Done"}
      <div class="max-h-[55vh] overflow-y-auto rounded-xl border p-4">
        <NotePreview markdown={current.text} />
      </div>
    {/if}
    <div class="flex justify-end gap-2">
      <button type="button" class="text-button" onclick={() => dialog?.close()}>
        {current._tag === "Done" ? "Keep the original" : "Close"}
      </button>
      {#if current._tag === "Done"}
        <button type="button" class="text-button" onclick={() => accept(onadd)}>Add below</button>
        <button
          type="button"
          class="text-button bg-primary text-primary-foreground hover:bg-primary/90"
          onclick={() => accept(onreplace)}
        >
          Replace the note
        </button>
      {/if}
    </div>
  </div>
</dialog>
