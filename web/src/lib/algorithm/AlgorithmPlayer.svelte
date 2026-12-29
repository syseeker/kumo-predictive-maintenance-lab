<script>
  import { SvelteFlow } from "@xyflow/svelte";
  import SceneViewport from "./SceneViewport.svelte";
  import RowScenes from "./RowScenes.svelte";
  import GraphScenes from "./GraphScenes.svelte";
  import SignalScenes from "./SignalScenes.svelte";
  import TransactionScenes from "./TransactionScenes.svelte";

  let {
    id,
    current,
    scenes,
    frame = $bindable(),
    playing = $bindable(),
  } = $props();
  let replay = $state(0);
  let paused = $state(false);
  let elapsed = 0;
  let started = 0;
  let sensors = $state.raw(null);
  let failed = $state(false);
  let attempt = $state(0);
  const waiting = $derived(id === "anomaly" && !sensors);
  const last = $derived(frame === scenes.length - 1);
  const scene = $derived(scenes[frame]);
  let view = $state();
  let viewport = $state({ x: 0, y: 0, zoom: 1 });
  const zoomed = $derived(viewport.zoom > 1);
  function fit() {
    view?.fit();
  }
  function scale(factor) {
    const zoom = Math.min(3, viewport.zoom * factor);
    if (zoom <= 1) return fit();
    view?.zoomTo(zoom);
  }
  const sample = $derived(sensors ? { ...current, sensors } : current);
  const duration = $derived(
    Math.max(
      10,
      Math.ceil((scene.explain + " " + scene.apply).split(/\s+/).length / 3.5),
    ),
  );

  $effect(() => {
    if (id !== "anomaly") return;
    const controller = new AbortController();
    attempt;
    failed = false;
    fetch("/api/hourly/" + current.id + "?history=1", {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const rows = (await response.text())
          .trim()
          .split("\n")
          .slice(-100)
          .map((line) => line.split(",").map(Number));
        if (
          rows.length !== 100 ||
          rows.some((row) => row.length !== 4 || !row.every(Number.isFinite))
        )
          throw new Error();
        if (!controller.signal.aborted) sensors = rows;
      })
      .catch(() => {
        if (!controller.signal.aborted) failed = true;
      });
    return () => controller.abort();
  });

  $effect(() => {
    if (!playing || waiting) return;
    const next = frame + 1;
    started = performance.now();
    const timer = setTimeout(
      () => {
        elapsed = 0;
        if (next < scenes.length) {
          fit();
          frame = next;
        } else playing = false;
      },
      duration * 1000 - elapsed,
    );
    return () => clearTimeout(timer);
  });

  function select(index) {
    if (frame !== index) fit();
    playing = false;
    paused = false;
    elapsed = 0;
    frame = index;
    replay++;
  }

  function toggle() {
    if (playing) {
      elapsed += performance.now() - started;
      paused = true;
      playing = false;
    } else {
      if (!paused) select(last ? 0 : frame);
      paused = false;
      playing = true;
    }
  }
</script>

<svelte:document
  onvisibilitychange={() => {
    if (document.hidden && playing) toggle();
  }}
/>

<div class="player" role="group" aria-label="Algorithm animation">
  <div class="canvas" class:paused class:waiting class:zoomed>
    {#if waiting}
      {#if failed}
        <span role="alert">
          Couldn’t load Machine {current.id}’s sensor history.
        </span>
        <button class="secondary" onclick={() => attempt++}>Try again</button>
      {:else}
        <span role="status">Loading the last 100 sensor readings…</span>
      {/if}
    {:else}
      <SvelteFlow
        bind:viewport
        minZoom={1}
        maxZoom={3}
        panOnDrag={zoomed}
        zoomOnScroll={false}
        preventScrolling={false}
        zoomOnDoubleClick={false}
        deleteKey={null}
        selectionKey={null}
        panActivationKey={null}
        attributionPosition="top-right"
      >
        <SceneViewport bind:this={view}>
          <div class="art">
            {#key frame + "-" + replay}
              {#if id === "tabular" || id === "tabular-language-predictor"}
                <RowScenes {id} {current} {frame} />
              {:else if id === "anomaly" || id === "forecast"}
                <SignalScenes {id} current={sample} {frame} />
              {:else if id === "transaction"}
                <TransactionScenes {current} {frame} />
              {:else}
                <GraphScenes {id} {current} {frame} />
              {/if}
            {/key}
          </div>
        </SceneViewport>
      </SvelteFlow>
    {/if}
  </div>
  <div class="controls">
    <button class="play" disabled={waiting} onclick={toggle}>
      <svg
        aria-hidden="true"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="currentColor"
      >
        {#if playing}<path d="M3 2h4v12H3zm6 0h4v12H9z" />
        {:else}<path d="M3 1L15 8 3 15Z" />{/if}
      </svg>
      {playing
        ? "Pause"
        : paused
          ? "Resume"
          : last
            ? "Play again"
            : frame
              ? "Play"
              : "Play all"}
    </button>
    <button
      class="replay"
      disabled={waiting}
      aria-label="Replay this scene"
      title="Replay this scene"
      onclick={() => select(frame)}
    >
      <svg
        aria-hidden="true"
        width="17"
        height="17"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M3 3v5h5M3.4 7.6A7 7 0 1 1 4 14" />
      </svg>
    </button>
    <span class="spacer"></span>
    <div class="zoom" role="group" aria-label="Scene zoom">
      <button
        aria-label="Zoom out of scene"
        title="Zoom out"
        disabled={!zoomed}
        onclick={() => scale(1 / 1.5)}
      >
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 16 16"
          stroke="currentColor"
          stroke-width="1.4"
        >
          <path d="M2 8h12" />
        </svg>
      </button>
      <button
        class="fit"
        aria-label="Fit scene"
        title="Fit scene"
        disabled={!zoomed && !viewport.x && !viewport.y}
        onclick={fit}
      >
        {Math.round(viewport.zoom * 100)}%
      </button>
      <button
        aria-label="Zoom in on scene"
        title="Zoom in, then drag to move"
        disabled={waiting || viewport.zoom >= 3}
        onclick={() => scale(1.5)}
      >
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 16 16"
          stroke="currentColor"
          stroke-width="1.4"
        >
          <path d="M2 8h12M8 2v12" />
        </svg>
      </button>
    </div>
    <span class="spacer"></span>
    <button
      aria-label="Previous scene"
      title="Previous scene"
      disabled={!frame}
      onclick={() => select(frame - 1)}
    >
      ←
    </button>
    <span class="counter">Scene {frame + 1} of {scenes.length}</span>
    <button
      aria-label="Next scene"
      title="Next scene"
      disabled={last}
      onclick={() => select(frame + 1)}
    >
      →
    </button>
  </div>
  <div class="chapters" role="group" aria-label="Animation chapters">
    {#each scenes as item, i}
      <button
        class:past={frame > i}
        aria-current={frame === i ? "step" : undefined}
        aria-label={"Scene " + (i + 1) + " · " + item.label}
        title={item.title}
        onclick={() => select(i)}
      >
        <span class="track">
          {#if frame === i && (playing || paused)}<span
              class="progress"
              style:animation-duration={duration + "s"}
              style:animation-play-state={paused ? "paused" : "running"}
            ></span>{/if}
        </span>
        <span class="number">{i + 1}</span><span class="chapter-name">
          {item.label}
        </span>
      </button>
    {/each}
  </div>
</div>

<style>
  .player {
    display: grid;
    align-self: start;
    color: var(--ink);
    container: player / inline-size;
    position: relative;
  }
  .canvas {
    --plot-blue: light-dark(#3267ae, #94bff6);
    --plot-sky: light-dark(#edf3fb, #223b54);
    --plot-sky-line: light-dark(#bdd3f2, #406389);
    --plot-amber-line: light-dark(#e2b67d, #80623c);

    background: var(--canvas);
    color: var(--ink);
    width: 100%;
    aspect-ratio: 560/310;
    min-height: 180px;
    position: relative;
  }
  .canvas.waiting {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 8px;
  }
  .canvas :global(.svelte-flow) {
    color-scheme: inherit;
  }
  .canvas:not(.zoomed) :global(.svelte-flow__pane) {
    touch-action: pan-y;
  }
  :global(#kumo-guide) .canvas :global(.svelte-flow__attribution a) {
    font-size: 10px;
    font-weight: 450;
    color: var(--mut);
    min-height: 0;
  }
  .art {
    position: absolute;
    inset: 0;
    padding: 2% 2.5%;
  }
  .canvas :global(svg[role="img"]) {
    width: 100%;
    height: 100%;
    display: block;
    font: 490 13.5px var(--f);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.012em;
    text-anchor: middle;
    fill: var(--ink);
  }
  .paused :global(*) {
    animation-play-state: paused !important;
  }
  .controls {
    display: flex;
    align-items: center;
    padding: 10px 14px 12px;
    gap: 7px;
    color: var(--mut);
    font-size: 12px;
    border-top: 1px solid var(--line);
    background: var(--bg);
  }
  .spacer {
    flex: 1;
  }
  .counter {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .zoom {
    display: flex;
    align-items: center;
    border-radius: 5px;
    border: 1px solid var(--line);
  }
  :global(#kumo-guide) .controls button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 1px solid var(--line);
    background: var(--bg);
    border-radius: 5px;
    font-size: 17px;
    line-height: 1;
    font-weight: 550;
    min-width: 32px;
    height: 32px;
    color: var(--ink);
  }
  :global(#kumo-guide) .controls .play {
    font-size: 12.5px;
    color: white;
    background: #207974;
    border-color: #207974;
    padding: 0 11px;
  }
  :global(#kumo-guide) .controls .zoom button {
    border: 0;
    height: 30px;
    min-width: 29px;
    color: var(--mut);
  }
  :global(#kumo-guide) .controls .zoom .fit {
    font: 11px var(--mono);
    min-width: 42px;
    opacity: 1;
  }
  :global(#kumo-guide) .controls .zoom button:enabled:hover {
    background: var(--tone);
    color: var(--accent);
  }
  :global(#kumo-guide) .controls button:enabled:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  :global(#kumo-guide) .controls .play:enabled:hover {
    background: #095651;
    color: white;
  }
  .chapters {
    display: flex;
    gap: 4px;
    background: var(--bg);
    padding: 0 12px 9px;
  }
  :global(#kumo-guide) .chapters button {
    flex: 1;
    display: flex;
    flex-direction: column;
    text-align: center;
    align-items: center;
    font-size: 11.5px;
    line-height: 1.24;
    color: var(--mut);
    font-weight: 500;
    gap: 6px;
    padding: 0 0 4px;
    text-wrap: balance;
  }
  .track {
    background: var(--line);
    height: 3px;
    width: 100%;
    position: relative;
  }
  .past .track {
    background: var(--edge);
  }
  [aria-current] .track {
    background: var(--green);
  }
  .progress {
    display: block;
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform-origin: left;
    animation: progress linear both;
  }
  @keyframes progress {
    from {
      transform: scaleX(0);
    }
  }
  .number {
    display: none;
  }
  :global(#kumo-guide) .chapters button:is(:hover, [aria-current]) {
    color: var(--accent);
    font-weight: 650;
  }
  @container player (max-width:575px) {
    .art {
      padding: 16px 0 0;
    }
    .canvas :global(svg[role="img"]) {
      font-size: 15px;
    }
    .chapter-name {
      display: none;
    }
    .number {
      display: inline;
    }
    .chapters {
      padding-bottom: 2px;
    }
    .controls {
      padding: 7px;
      gap: 4px;
      font-size: 12px;
    }
    :global(#kumo-guide) .controls .play {
      font-size: 12px;
      padding: 0 6px;
    }
  }
  @container player (max-width:445px) {
    .zoom {
      position: absolute;
      top: 4px;
      left: 5px;
      z-index: 5;
    }
    :global(#kumo-guide) .controls .zoom button {
      min-width: 32px;
      height: 30px;
      min-height: 30px;
    }
    .canvas {
      aspect-ratio: 560/405;
    }
    .art {
      padding-top: 38px;
    }
  }
  @container player (max-width:365px) {
    :global(#kumo-guide) .controls .play svg {
      display: none;
    }
    .counter {
      font-size: 11px;
    }
    :global(#kumo-guide) .controls button {
      min-width: 28px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .canvas :global(*),
    .progress {
      animation: none !important;
      transition: none !important;
    }
  }
</style>
