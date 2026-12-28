// From https://github.com/flo-bit/svelte-audio-visualizations, © 2024 flo-bit, MIT licence.

/** Keeps a canvas as sharp as the screen. `draw` uses CSS pixels, and runs again when sizes change. */
export const canvasSurface = (getCanvas: () => HTMLCanvasElement | undefined) => {
  let size = $state.raw({ width: 0, height: 0, ratio: 1 });

  $effect(() => {
    const canvas = getCanvas();
    if (canvas === undefined) {
      return undefined;
    }
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      size = { width, height, ratio };
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  });

  return {
    draw(render: (context: CanvasRenderingContext2D, width: number, height: number) => void) {
      const { width, height, ratio } = size;
      const context = width > 0 && height > 0 ? getCanvas()?.getContext("2d") : null;
      if (context) {
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, width, height);
        render(context, width, height);
      }
    },
  };
};
