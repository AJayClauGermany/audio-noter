<!-- Asks for the name of a new folder. -->
<script lang="ts">
  interface Props {
    readonly onadd: (name: string) => void;
    readonly onclose: () => void;
  }

  const { onadd, onclose }: Props = $props();

  let name = $state("");

  function add() {
    if (name.trim() !== "") {
      onadd(name.trim());
    }
  }
</script>

<dialog {@attach (dialog) => dialog.showModal()} {onclose} class="dialog" aria-label="New folder">
  <form method="dialog" class="grid gap-4" onsubmit={add}>
    <label class="grid gap-2 font-medium">
      New folder
      <input bind:value={name} placeholder="Name" class="field font-normal" />
    </label>
    <div class="flex justify-end gap-2">
      <button type="button" class="text-button" onclick={onclose}>Cancel</button>
      <button class="text-button bg-primary text-primary-foreground hover:bg-primary/90">
        Create
      </button>
    </div>
  </form>
</dialog>
