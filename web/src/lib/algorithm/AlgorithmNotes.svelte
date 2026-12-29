<script>
  import figures from "../figures.json";
  import { implementation } from "../implementation.js";
  let { lesson, scene, playing = $bindable() } = $props();
  const code = $derived(implementation[lesson.id].references[scene.ref]);
  const guide = $derived(
    lesson.guide +
      "#" +
      (scene.anchor ??
        (lesson.id === "engine" ? "how-it-works" : figures[lesson.id].anchor)),
  );
</script>

<div class="context">
  <span>{scene.label}</span>
  <span>
    {lesson.id === "transaction" || lesson.id === "engine"
      ? "Proposed training example"
      : "Illustration · No model run"}
  </span>
</div>
<h2>{scene.title}</h2>
<p>{scene.explain}</p>
<div class="takeaway">{scene.apply}</div>
{#key scene}
  <details
    ontoggle={(event) => {
      if (event.currentTarget.open) playing = false;
    }}
  >
    <summary>
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="m4.5 4-3 4 3 4M11.5 4l3 4-3 4M9.5 2.5l-3 11" />
      </svg>
      How it’s implemented
    </summary>
    <p>{scene.detail}</p>
    {#if code}
      <a href={code.url} target="_blank" rel="noopener noreferrer">
        {code.symbol} ↗
      </a>
    {/if}
    {#if scene.resource}
      <a href={scene.resource[1]} target="_blank" rel="noopener noreferrer">
        {scene.resource[0]} ↗
      </a>
    {/if}
  </details>
{/key}
<a class="source" href={guide} target="_blank" rel="noopener noreferrer">
  How it works in the NVIDIA guide ↗
</a>

<style>
  .context {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 14px;
    justify-content: space-between;
    color: var(--mut);
    font-size: 11.5px;
  }
  .context span:first-child {
    color: var(--accent);
    font: 550 11px/1.4 var(--mono);
    text-transform: uppercase;
    letter-spacing: 0.07em;
  }
  details {
    font-size: 13px;
    border-block: 1px solid var(--line);
    padding: 0;
  }
  summary {
    cursor: pointer;
    display: flex;
    gap: 9px;
    align-items: center;
    list-style: none;
    padding: 12px 2px;
    color: var(--ink);
    font-weight: 600;
    line-height: 1.5;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary svg,
  summary:hover {
    color: var(--accent);
  }
  summary::after {
    content: "";
    width: 6px;
    height: 6px;
    margin: 0 4px 3px auto;
    border: solid var(--mut);
    border-width: 0 1.5px 1.5px 0;
    transform: rotate(45deg);
  }
  details[open] summary::after {
    transform: rotate(225deg);
    margin-bottom: -3px;
  }
  details[open] {
    padding-bottom: 12px;
  }
  :global(#kumo-guide) details p {
    line-height: 1.65;
    color: var(--mut);
  }
  :global(#kumo-guide) details a {
    font:
      600 12px/1.5 ui-monospace,
      monospace;
    margin-top: 8px;
    display: block;
  }
  :global(#kumo-guide) .source {
    font-size: 12.5px;
    align-self: flex-start;
  }
</style>
