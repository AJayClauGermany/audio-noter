<!-- Which models write down what is said. The recommended ones need no choice. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import type { ModelInfo, Purpose } from "../platform/transcriber.ts";
  import { ChevronDown, Download, Trash } from "../ui/icons.ts";
  import DownloadProgress from "./DownloadProgress.svelte";
  import MissingModels from "./MissingModels.svelte";
  import { formatSize } from "./size.ts";

  const { settings } = getApp();

  const PURPOSES: readonly { purpose: Purpose; label: string }[] = [
    { purpose: "Live", label: "While you speak" },
    { purpose: "Checking", label: "When you stop" },
  ];

  const possible = $derived(
    PURPOSES.filter(({ purpose }) => settings.models.some((it) => it.purposes.includes(purpose))),
  );

  const find = (purpose: Purpose) =>
    settings.models.find(({ model }) => model === settings.choices[purpose]);
  const live = $derived(find("Live"));
  const checking = $derived(find("Checking"));

  const explanation = $derived.by(() => {
    if (live === undefined) {
      return checking === undefined
        ? "Nothing is written down."
        : `${checking.name} writes everything down when you stop.`;
    }
    const first = `${live.name} writes along while you speak.`;
    return checking === undefined
      ? `${first} Nothing checks it afterwards.`
      : `${first} ${checking.name} listens again when you stop, and marks where the two disagree.`;
  });

  const choose = (purpose: Purpose, name: string) =>
    settings.change({
      [purpose]: settings.models.find(({ model }) => model === name)?.model ?? null,
    });
</script>

{#snippet row(info: ModelInfo)}
  <li class="flex items-start gap-3 py-2">
    <div class="grid min-w-0 flex-1">
      <span class="text-sm font-medium">{info.name}</span>
      <span class="text-muted-foreground text-xs">
        {info.description}
        {formatSize(info.megabytes)}
      </span>
      {#if !settings.missing.includes(info)}<DownloadProgress model={info.model} />{/if}
    </div>
    {#if info.isInstalled}
      <button
        type="button"
        class="icon-button"
        aria-label="Remove {info.name}"
        title="Remove from this device"
        onclick={() => settings.remove(info.model)}
      >
        <Trash />
      </button>
    {:else if settings.downloads[info.model]?._tag !== "Running"}
      <button
        type="button"
        class="icon-button"
        aria-label="Download {info.name}"
        title="Download"
        onclick={() => settings.download(info.model)}
      >
        <Download />
      </button>
    {/if}
  </li>
{/snippet}

<section aria-label="Speech models" class="grid gap-1">
  <h3 class="font-medium">Speech models</h3>
  <p class="text-muted-foreground text-xs">{explanation}</p>
  <div><MissingModels /></div>
  <details class="group mt-1">
    <summary
      class="focus-visible:ring-ring/50 flex w-fit cursor-pointer list-none items-center gap-1 rounded-md text-sm outline-none focus-visible:ring-3 [&::-webkit-details-marker]:hidden"
    >
      <ChevronDown class="size-4 -rotate-90 group-open:rotate-0" /> Choose models yourself
    </summary>
    <div class="mt-3 grid gap-3">
      <div class="grid gap-3 sm:grid-cols-2">
        {#each possible as { purpose, label } (purpose)}
          <label class="grid min-w-0 gap-1 text-sm">
            {label}
            <select
              class="field w-full min-w-0"
              bind:value={() => find(purpose)?.model ?? "", (name) => choose(purpose, name)}
            >
              {#each settings.models.filter( (it) => it.purposes.includes(purpose) ) as { model, name } (model)}
                <option value={model}>{name}</option>
              {/each}
              <option value="">Nothing</option>
            </select>
          </label>
        {/each}
      </div>
      {#if live !== undefined && live.family === checking?.family}
        <p role="note" class="text-xs">
          Both come from the same maker, and tend to make the same mistakes. Models from different
          makers find more of them.
        </p>
      {/if}
      {#if !settings.isRecommended}
        <button
          type="button"
          class="text-button justify-self-start"
          onclick={() => settings.useRecommended()}
        >
          Use the recommended models
        </button>
      {/if}
      <ul aria-label="All models" class="divide-y border-y">
        {#each settings.models as info (info.model)}{@render row(info)}{/each}
      </ul>
    </div>
  </details>
</section>
