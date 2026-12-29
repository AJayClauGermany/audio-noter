<!-- Downloads the chosen speech models that are not here yet, or shows how far that is. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import DownloadProgress from "./DownloadProgress.svelte";
  import { formatSize } from "./size.ts";

  const { settings } = getApp();

  const isRunning = $derived(
    settings.missing.some(({ model }) => settings.downloads[model]?._tag === "Running"),
  );
  const total = $derived(settings.missing.reduce((sum, { megabytes }) => sum + megabytes, 0));
</script>

{#each settings.missing as { model } (model)}<DownloadProgress {model} />{/each}
{#if settings.missing.length > 0 && !isRunning}
  <button
    type="button"
    class="text-button bg-primary text-primary-foreground hover:bg-primary/90 mt-3"
    onclick={() => settings.downloadMissing()}
  >
    Download {formatSize(total)}
  </button>
{/if}
