<!-- How far the download of a speech model is, or why it failed. -->
<script lang="ts">
  import { Match } from "effect";

  import { getApp } from "../app.svelte.ts";
  import type { DownloadError, Model } from "../platform/transcriber.ts";

  interface Props {
    readonly model: Model;
  }

  const { model }: Props = $props();

  const { settings } = getApp();
  const download = $derived(settings.downloads[model]);

  const explain = Match.typeTags<DownloadError>()({
    DownloadFailed: ({ message }) => `The download failed: ${message}`,
    DownloadDamaged: () => "The download was damaged. Try again.",
    ModelNotSaved: ({ message }) => `The model could not be saved: ${message}`,
  });
</script>

{#if download?._tag === "Running"}
  <progress
    value={download.percent}
    max="100"
    aria-label="Download"
    class="[&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary mt-1.5 h-1.5 w-full appearance-none overflow-hidden rounded-full"
  ></progress>
{:else if download?._tag === "Failed"}
  <span role="alert" class="text-destructive text-xs">{explain(download.error)}</span>
{/if}
