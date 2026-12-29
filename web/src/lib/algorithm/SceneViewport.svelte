<script>
  import {
    Background,
    BackgroundVariant,
    ViewportPortal,
    useSvelteFlow,
  } from "@xyflow/svelte";
  let { children } = $props();

  // Keep the buttons and drag gestures on the same Svelte Flow transform.
  const flow = useSvelteFlow();
  export function fit() {
    flow.setViewport({ x: 0, y: 0, zoom: 1 });
  }
  export function zoomTo(zoom) {
    flow.setZoom(zoom);
  }
</script>

<Background
  variant={BackgroundVariant.Dots}
  gap={20}
  size={1.5}
  bgColor="var(--canvas)"
  patternColor="var(--dots)"
/>
<ViewportPortal target="front">
  {@render children()}
</ViewportPortal>
