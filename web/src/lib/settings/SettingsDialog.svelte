<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import type { ModelInfo, Purpose } from "../platform/transcriber.ts";
  import { STYLES } from "../rewriting/styles.ts";
  import { Download, Settings as SettingsIcon, Trash, X } from "../ui/icons.ts";
  import DownloadProgress from "./DownloadProgress.svelte";
  import { formatSize } from "./size.ts";

  const { settings } = getApp();

  let dialog = $state.raw<HTMLDialogElement>();

  const PURPOSES: readonly { purpose: Purpose; title: string; description: string }[] = [
    {
      purpose: "Live",
      title: "While you speak",
      description: "Shows the words at once.",
    },
    {
      purpose: "Checking",
      title: "When you stop",
      description: "Listens again, more carefully, and marks what the two disagree on.",
    },
  ];
</script>

{#snippet choice(info: ModelInfo)}
  <li class="flex items-start gap-3 py-2">
    <input
      type="radio"
      name={info.purpose}
      id={info.model}
      checked={settings.choices[info.purpose] === info.model}
      onchange={() => settings.change({ [info.purpose]: info.model })}
      class="accent-primary mt-1 size-4"
    />
    <label for={info.model} class="grid min-w-0 flex-1">
      <span class="text-sm font-medium">{info.name}</span>
      <span class="text-muted-foreground text-xs">
        {info.description}
        {formatSize(info.megabytes)}
      </span>
      <DownloadProgress model={info.model} />
    </label>
    {#if info.isInstalled}
      <button
        type="button"
        class="icon-button"
        aria-label="Remove {info.name}"
        title="Remove"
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

<button
  type="button"
  class="icon-button"
  aria-label="Settings"
  title="Settings"
  onclick={() => dialog?.showModal()}
>
  <SettingsIcon />
</button>

<dialog bind:this={dialog} class="dialog w-xl" aria-label="Settings">
  <div class="grid gap-6">
    <header class="flex items-center justify-between">
      <h2 class="text-lg font-semibold">Settings</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close settings"
        onclick={() => dialog?.close()}
      >
        <X />
      </button>
    </header>

    {#if settings.models.length === 0}
      <p class="text-muted-foreground text-sm">
        Transcribing needs the desktop app. Browsers cannot run the speech models.
      </p>
    {:else}
      {#each PURPOSES as { purpose, title, description } (purpose)}
        <fieldset>
          <legend class="font-medium">{title}</legend>
          <p class="text-muted-foreground text-xs">{description}</p>
          <ul class="mt-1">
            {#each settings.models.filter((info) => info.purpose === purpose) as info (info.model)}
              {@render choice(info)}
            {/each}
            <li class="flex items-center gap-3 py-2">
              <input
                type="radio"
                name={purpose}
                id="no-{purpose}"
                checked={settings.choices[purpose] === null}
                onchange={() => settings.change({ [purpose]: null })}
                class="accent-primary size-4"
              />
              <label for="no-{purpose}" class="text-sm">Nothing</label>
            </li>
          </ul>
        </fieldset>
      {/each}

      <label class="grid gap-1.5">
        <span class="font-medium">Text of new recordings</span>
        <select
          class="field"
          value={settings.choices.afterRecording}
          onchange={({ currentTarget }) => {
            const chosen = STYLES.find(({ name }) => name === currentTarget.value);
            void settings.change({ afterRecording: chosen?.name ?? "Unchanged" });
          }}
        >
          <option value="Unchanged">Leave as it was said</option>
          {#each STYLES as { name, label, description } (name)}
            <option value={name}>{label}: {description}</option>
          {/each}
        </select>
        <span class="text-muted-foreground text-xs">
          What was said stays available with each recording.
        </span>
      </label>
    {/if}

    <fieldset class="grid gap-3">
      <legend class="font-medium">Language model for rewriting</legend>
      <p class="text-muted-foreground text-xs">
        Runs on this computer, for example with Ollama. Notes are sent nowhere else.
      </p>
      <label class="grid gap-1 text-sm">
        Address
        <input
          class="field"
          type="url"
          value={settings.choices.assistant.address}
          onchange={({ currentTarget }) =>
            settings.change({
              assistant: { ...settings.choices.assistant, address: currentTarget.value },
            })}
        />
      </label>
      <label class="grid gap-1 text-sm">
        Model
        <input
          class="field"
          placeholder="Such as qwen3:4b"
          value={settings.choices.assistant.model}
          onchange={({ currentTarget }) =>
            settings.change({
              assistant: { ...settings.choices.assistant, model: currentTarget.value.trim() },
            })}
        />
      </label>
    </fieldset>
  </div>
</dialog>
