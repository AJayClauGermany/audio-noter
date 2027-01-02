<!-- What went wrong last with a recording. -->
<script lang="ts">
  import { getApp } from "../app.svelte.ts";

  const { session } = getApp();
</script>

{#if session.problem !== undefined}
  <p
    role="alert"
    class="border-destructive/40 text-destructive mx-3 mb-3 rounded-xl border px-4 py-2 text-sm"
  >
    {session.problem}
  </p>
{/if}
