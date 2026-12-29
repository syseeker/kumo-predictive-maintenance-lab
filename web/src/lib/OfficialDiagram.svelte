<script>
  import figures from "./figures.json";
  import { figureGuide } from "./figureGuide.js";
  let { lesson, selected = $bindable() } = $props();
  const info = $derived(figures[selected]);
  const text = $derived(figureGuide[selected]);
  const image = $derived("/api/figures/" + selected);
  let viewer = $state(),
    failed = $state(false),
    zoom = $state(false);
  function choose(id) {
    selected = id;
    failed = false;
  }
</script>

<figure class="official-figure">
  {#if lesson.id === "transaction"}
    <div class="choices" role="group" aria-label="Transaction diagrams">
      {#each [["transaction", "Overview"], ["transaction-detail", "Two-tier architecture"]] as [id, name]}
        <button aria-pressed={id === selected} onclick={() => choose(id)}>
          {name}
        </button>
      {/each}
    </div>
  {/if}
  {#if failed}
    <p role="status">
      The figure is unavailable. Open the NVIDIA guide below to read the
      original.
    </p>
  {:else}
    <button
      class="open"
      aria-label="Enlarge NVIDIA diagram"
      onclick={() => {
        zoom = false;
        viewer.showModal();
      }}
    >
      <img
        src={image}
        alt={text.alt}
        referrerpolicy="no-referrer"
        onerror={() => (failed = true)}
      />
    </button>
  {/if}
  <figcaption>
    <a
      href={lesson.guide + "#" + info.anchor}
      target="_blank"
      rel="noopener noreferrer"
    >
      NVIDIA documentation ↗
    </a>
    {#if !failed}<button
        onclick={() => {
          zoom = false;
          viewer.showModal();
        }}
      >
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M10 2h4v4m0-4-4.5 4.5M6 14H2v-4m0 4 4.5-4.5" />
        </svg>
        Enlarge diagram
      </button>{/if}
  </figcaption>
</figure>
<dialog bind:this={viewer} aria-label={lesson.fullName + " architecture"}>
  <div class="toolbar">
    <strong>{lesson.fullName}</strong>
    <a href={info.url} target="_blank" rel="noopener noreferrer">Original ↗</a>
    <button onclick={() => (zoom = !zoom)}>{zoom ? "Fit" : "Zoom in"}</button>
    <button onclick={() => viewer.close()}>Close ×</button>
  </div>
  <div class="scroll" class:zoom>
    <img src={image} alt={text.alt} referrerpolicy="no-referrer" />
  </div>
</dialog>

<style>
  :global(#kumo-guide) .official-figure button,
  :global(#kumo-guide) .toolbar button {
    color: var(--link);
    font-weight: 540;
  }
  :global(#kumo-guide) .official-figure .open {
    background: white;
    padding: clamp(8px, 1.1cqw, 15px);
    cursor: zoom-in;
    border: 1px solid var(--line);
    border-radius: 6px;
  }
  :global(#kumo-guide) .official-figure .choices [aria-pressed="true"] {
    color: white;
    background: #147671;
  }
  :global(#kumo-guide) .toolbar button,
  :global(#kumo-guide) .choices button {
    border: 1px solid var(--line);
    padding: 6px 10px;
    border-radius: 5px;
  }
  :global(#kumo-guide) dialog {
    color-scheme: light;
  }
  figure {
    margin: 0;
    min-width: 0;
    display: grid;
    gap: 12px;
  }
  .open {
    display: block;
    min-width: 0;
    width: 100%;
  }
  img {
    display: block;
    margin: auto;
    width: 100%;
    object-fit: contain;
    max-height: clamp(320px, 49dvh, 465px);
  }
  figcaption,
  .toolbar,
  .choices {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    font-size: 13px;
  }
  figcaption {
    justify-content: space-between;
    font-size: 12px;
    gap: 6px;
  }
  :global(#kumo-guide) figcaption button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  :global(#kumo-guide) figcaption button:hover {
    color: var(--accent);
    text-decoration: underline;
  }
  dialog {
    width: min(94vw, 1540px);
    max-height: 94dvh;
    background: white;
    color: #173348;
    padding: 0;
    border: 0;
    border-radius: 10px;
    position: fixed;
    margin: auto;
  }
  dialog::backdrop {
    background: #081925ba;
  }
  .toolbar {
    padding: 12px 16px;
    border-bottom: 1px solid var(--line);
  }
  .toolbar strong {
    margin-right: auto;
  }
  .scroll {
    overflow: auto;
    max-height: calc(90dvh - 96px);
    padding: 15px;
  }
  .scroll img {
    max-height: calc(90dvh - 130px);
  }
  .zoom img {
    max-height: none;
    max-width: none;
    width: max(1580px, 160%);
  }
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] {
      animation: reveal 0.18s ease-out;
    }
    @keyframes reveal {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }
  }
</style>
