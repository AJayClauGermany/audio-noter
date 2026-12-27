<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    readonly onclick: () => void;
    readonly isDestructive?: boolean;
    readonly children: Snippet;
  }

  const { onclick, isDestructive = false, children }: Props = $props();
</script>

<li class="contents">
  <button
    type="button"
    {onclick}
    class={[
      "hover:bg-accent focus-visible:bg-accent flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left outline-none [&_svg]:size-4",
      isDestructive && "text-destructive",
    ]}
  >
    {@render children()}
  </button>
</li>
