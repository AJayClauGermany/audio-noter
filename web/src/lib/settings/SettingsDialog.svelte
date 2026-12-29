<script lang="ts">
  import { getApp } from "../app.svelte.ts";
  import { STYLES } from "../rewriting/styles.ts";
  import { Settings as SettingsIcon, X } from "../ui/icons.ts";
  import KeptPlaces from "./KeptPlaces.svelte";
  import SpeechModels from "./SpeechModels.svelte";

  const { settings } = getApp();

  let dialog = $state.raw<HTMLDialogElement>();
</script>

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
  <div class="grid grid-cols-[minmax(0,1fr)] gap-6">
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
      <SpeechModels />

      <label class="grid min-w-0 gap-1.5">
        <span class="font-medium">What new recordings show</span>
        <select
          class="field w-full min-w-0"
          value={settings.choices.afterRecording}
          onchange={({ currentTarget }) => {
            const chosen = STYLES.find(({ name }) => name === currentTarget.value);
            void settings.change({ afterRecording: chosen?.name ?? "Unchanged" });
          }}
        >
          <option value="Unchanged">What was said</option>
          {#each STYLES as { name, label, description } (name)}
            <option value={name}>{label}: {description}</option>
          {/each}
        </select>
        <span class="text-muted-foreground text-xs">
          Everything that was said stays one click away.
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

    <KeptPlaces />
  </div>
</dialog>
