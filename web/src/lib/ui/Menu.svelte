<!-- A button that opens a list of actions. Closes after one, on Escape and on a click elsewhere. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    readonly label: string;
    readonly icon: Snippet;
    readonly children: Snippet;
  }

  const { label, icon, children }: Props = $props();

  let element = $state.raw<HTMLDetailsElement>();

  function close(event: Event) {
    const isInside = event.target instanceof Node && element?.contains(event.target) === true;
    const isAction = event.target instanceof Element && event.target.closest("menu") !== null;
    if (element && (!isInside || isAction)) {
      element.open = false;
    }
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape" && element?.open === true) {
      element.open = false;
      element.querySelector("summary")?.focus();
    }
  }
</script>

<svelte:document onclick={close} onkeydown={closeOnEscape} />

<details bind:this={element} class="relative">
  <summary
    aria-label={label}
    title={label}
    class="icon-button list-none [&::-webkit-details-marker]:hidden"
  >
    {@render icon()}
  </summary>
  <menu
    class="bg-popover text-popover-foreground absolute top-full right-0 z-20 mt-1 grid min-w-56 gap-0.5 rounded-xl border p-1 text-sm shadow-lg"
  >
    {@render children()}
  </menu>
</details>
