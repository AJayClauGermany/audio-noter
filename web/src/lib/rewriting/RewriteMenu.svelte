<!-- The ways to rewrite a note. -->
<script lang="ts">
  import { WandSparkles } from "../ui/icons.ts";
  import Menu from "../ui/Menu.svelte";
  import MenuItem from "../ui/MenuItem.svelte";
  import { type RewriteName, STYLES } from "./styles.ts";

  interface Props {
    readonly onchoose: (name: RewriteName) => void;
  }

  const { onchoose }: Props = $props();
</script>

<Menu label="Rewrite">
  {#snippet icon()}<WandSparkles />{/snippet}
  {#each STYLES as style (style.name)}
    <MenuItem onclick={() => onchoose(style.name)}>
      <span class="grid">
        {style.label}
        <span class="text-muted-foreground text-xs">{style.description}</span>
      </span>
    </MenuItem>
  {/each}
</Menu>
