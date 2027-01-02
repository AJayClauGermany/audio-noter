<!-- Hands a note with its sound to another app or device, where the system has a menu for that. -->
<script lang="ts">
  import { Effect, Match } from "effect";
  import { onMount } from "svelte";

  import { getApp } from "../app.svelte.ts";
  import { Backend } from "../platform/backend.ts";
  import { type ExportError, Exporter } from "../platform/exporter.ts";
  import { getRuntime } from "../runtime.ts";
  import { formatForFile } from "../ui/format.ts";
  import { Share } from "../ui/icons.ts";
  import { contentsOf, type Note } from "./note.ts";

  interface Props {
    readonly note: Note;
  }

  const { note }: Props = $props();

  const { session } = getApp();
  const runtime = getRuntime();

  let share = $state.raw<(typeof Exporter.Service)["share"]>(null);
  onMount(async () => {
    share = await runtime.runPromise(Exporter.use((exporter) => Effect.succeed(exporter.share)));
  });

  const explain = Match.typeTags<ExportError>()({
    SoundMissing: ({ name }) =>
      `The sound of “${name}” is gone. Export the note without it instead.`,
    NotExported: ({ message }) => `The note could not be sent: ${message}`,
  });

  /** Files from several notes end up in one folder, where each needs a name of its own. */
  const named = ({ body, recordings, createdAt }: Note) => ({
    body,
    recordings: recordings.map((recording) => ({
      ...recording,
      name: recording.name.trim() || `Recording ${formatForFile(recording.addedAt ?? createdAt)}`,
    })),
  });

  async function send() {
    if (share === null) {
      return;
    }
    session.problem = await runtime.runPromise(
      // Whoever receives it transcribes it with better models.
      Backend.use((backend) => backend.writeOut(contentsOf(named(note)), "SoundOnly", true)).pipe(
        Effect.flatMap(share),
        Effect.match({ onSuccess: () => undefined, onFailure: explain }),
      ),
    );
  }
</script>

{#if share !== null}
  <button
    type="button"
    class="icon-button"
    aria-label="Send"
    title="Send with its sound to another device or app"
    disabled={session.state._tag !== "Idle"}
    onclick={send}
  >
    <Share />
  </button>
{/if}
