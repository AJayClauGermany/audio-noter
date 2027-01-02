<!-- Offers to download the speech models, without which nothing is written down. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import MissingModels from "./MissingModels.svelte";

  const { settings } = getApp();

  const isLive = $derived(settings.missing.some(({ purposes }) => purposes.includes("Live")));
</script>

{#if settings.missing.length > 0}
  <section aria-label="Get speech models" class="bg-card mx-3 mb-3 rounded-2xl border p-4 text-sm">
    <p class="font-medium">{isLive ? "See your words while you speak" : "Read what you said"}</p>
    <p class="text-muted-foreground mt-1 text-xs">
      Speech is transcribed on this device. That needs speech models, once.
    </p>
    <MissingModels />
  </section>
{/if}
