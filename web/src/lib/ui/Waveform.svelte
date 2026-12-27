<!--
  Shows how loud something is, as bars in the colour of the text.
  From https://github.com/flo-bit/svelte-audio-visualizations, © 2024 flo-bit, MIT licence.
-->
<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";

  import { canvasSurface } from "./canvas.svelte.ts";

  interface Props {
    /** From 0 to 100. */
    readonly levels: readonly number[];
    /** How many bars fit, if there are not that many yet. They then grow from the right. */
    readonly capacity?: number;
    /** How much is played already, from 0 to 1. The rest is paler. */
    readonly progress?: number;
  }

  const { levels, capacity = levels.length, progress = 1 }: Props = $props();

  const SPACING = 2;
  const dark = new MediaQuery("prefers-color-scheme: dark");
  let canvas = $state.raw<HTMLCanvasElement>();
  const surface = canvasSurface(() => canvas);

  $effect(() => {
    // Read so that the bars change with the colour scheme.
    void dark.current;
    surface.draw((context, width, height) => {
      const step = width / Math.max(capacity, 1);
      const bar = Math.max(step - SPACING, 1);
      const first = capacity - levels.length;
      // Browsers disagree on what `currentColor` is in a canvas.
      context.fillStyle = getComputedStyle(context.canvas).color;
      for (const [index, level] of levels.entries()) {
        const barHeight = Math.max(2, (level / 100) ** 2 * height);
        const x = (first + index) * step;
        context.globalAlpha = x < progress * width ? 1 : 0.3;
        context.beginPath();
        context.roundRect(x, (height - barHeight) / 2, bar, barHeight, bar / 2);
        context.fill();
      }
    });
  });
</script>

<canvas bind:this={canvas} aria-hidden="true" class="block size-full"></canvas>
