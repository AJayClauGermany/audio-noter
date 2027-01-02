<!-- What the microphone hears now, and the words as they are recognised. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import { formatDuration } from "../ui/format.ts";
  import { Square } from "../ui/icons.ts";
  import Waveform from "../ui/Waveform.svelte";

  const { session, settings } = getApp();

  let now = $state(Date.now());
  let words = $state.raw<HTMLElement>();
  const { state: current } = $derived(session);
  const elapsed = $derived(current._tag === "Recording" ? Math.max(0, now - current.startedAt) : 0);

  $effect(() => {
    const timer = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(timer);
  });

  // Keeps the newest words in view.
  $effect(() => {
    void session.text;
    words?.scrollTo({ top: words.scrollHeight });
  });
</script>

{#if current._tag !== "Idle"}
  <section
    aria-label="Now recording"
    class="bg-card mx-3 mb-3 grid gap-3 rounded-2xl border p-4 shadow-lg"
  >
    {#if session.text.committed !== "" || session.text.tentative !== ""}
      <p bind:this={words} class="max-h-32 overflow-y-auto text-lg leading-relaxed" aria-live="off">
        {session.text.committed}
        <span class="text-muted-foreground">{session.text.tentative}</span>
      </p>
    {:else}
      <p class="text-muted-foreground text-sm">
        {#if current._tag === "Starting"}
          Getting ready…
        {:else if current._tag === "Stopping"}
          Finishing…
        {:else if current._tag === "Recording" && current.isLive}
          Listening…
        {:else if settings.installed("Checking") === null}
          Recording. Without a speech model, only the sound is kept.
        {:else}
          Recording. The text follows when you stop.
        {/if}
      </p>
    {/if}
    <div class="flex items-center gap-3">
      <button
        type="button"
        aria-label="Stop"
        title="Stop"
        disabled={current._tag !== "Recording"}
        onclick={() => session.stop()}
        class="bg-recording focus-visible:ring-recording/50 flex size-11 shrink-0 items-center justify-center rounded-full text-white outline-none focus-visible:ring-3 disabled:opacity-50"
      >
        <Square class="size-4 fill-current" />
      </button>
      <span class="w-14 shrink-0 text-sm tabular-nums" role="timer">{formatDuration(elapsed)}</span>
      <div class="text-recording h-10 min-w-0 flex-1">
        <Waveform levels={session.levels} capacity={96} />
      </div>
      <button
        type="button"
        class="text-button bg-transparent"
        disabled={current._tag !== "Recording"}
        onclick={() => session.discard()}
      >
        Discard
      </button>
    </div>
  </section>
{/if}
