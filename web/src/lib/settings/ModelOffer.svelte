<!-- Offers to download the speech models, without which nothing is written down. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import DownloadProgress from "./DownloadProgress.svelte";
  import { formatSize } from "./size.ts";

  const { settings } = getApp();

  const isRunning = $derived(
    settings.missing.some(({ model }) => settings.downloads[model]?._tag === "Running"),
  );
  const total = $derived(settings.missing.reduce((sum, { megabytes }) => sum + megabytes, 0));

  async function downloadAll() {
    for (const { model } of settings.missing) {
      // oxlint-disable-next-line no-await-in-loop -- the first is useful before the second is there
      await settings.download(model);
    }
  }
</script>

{#if settings.missing.length > 0}
  <section aria-label="Speech models" class="bg-card mx-3 mb-3 rounded-2xl border p-4 text-sm">
    <p class="font-medium">See your words while you speak</p>
    <p class="text-muted-foreground mt-1 text-xs">
      Speech is transcribed on this computer. That needs {formatSize(total)} of speech models, once.
    </p>
    {#each settings.missing as { model } (model)}<DownloadProgress {model} />{/each}
    {#if !isRunning}
      <button
        type="button"
        class="text-button bg-primary text-primary-foreground hover:bg-primary/90 mt-3"
        onclick={downloadAll}
      >
        Download
      </button>
    {/if}
  </section>
{/if}
