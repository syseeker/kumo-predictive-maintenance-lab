<script>
  import { serviceGroups } from "./transaction.js";
  let { current, frame } = $props();
  const groups = $derived(serviceGroups(current).slice(-3));
  const latest = $derived(groups[2]);
  const gap = $derived(latest.hour - groups[1].hour);
  const descriptions = [
    "Three observed event times with the gap between them. Each column keeps simultaneous records together.",
    "The time, gap and codes in the latest group become separate tokens.",
    "A causal decoder sees earlier tokens, predicts the hidden code set and then checks the actual entry.",
    "The last hidden state summarizes the three visible event groups in a single illustrative vector.",
    "One frozen embedding branches into separate failure and warning classifiers.",
    "The same three hours take nine field positions in a flat sequence or three summary positions in a two-tier design.",
    "A proposed link through model type adds a summary of neighboring machines to the event sequence.",
    "Compare XGBoost on ordinary fields with the same classifier using fields plus history on a common test set.",
  ];
  const x = (i) => 100 + i * 180;
</script>

{#snippet box(cx, cy, caption, kind = "teal", width = 148)}
  <g class={kind}>
    <rect x={cx - width / 2} y={cy - 21} {width} height="42" rx="5" />
    <text x={cx} y={cy + 5} class="strong">{caption}</text>
  </g>
{/snippet}
{#snippet vector(cx, cy)}
  <g transform={"translate(" + (cx - 77) + "," + (cy - 15) + ")"}>
    {#each [2, 6, 4, 1, 7, 5, 3, 6, 2, 4] as v, i}
      <rect
        class="appear"
        x={i * 16}
        width="12"
        height="30"
        rx="3"
        fill="var(--accent)"
        fill-opacity={0.16 + v / 9}
        style:--wait={1.3 + i * 0.07 + "s"}
      />
    {/each}
  </g>
{/snippet}
{#snippet codes(group, cx, cy)}
  {#each group.entries as entry, j}
    <text
      x={cx}
      y={cy + 6 + (j - (group.entries.length - 1) / 2) * 21}
      class="strong"
    >
      {entry}
    </text>
  {/each}
{/snippet}
{#snippet arrow(path, delay = 0)}
  <path
    d={path}
    pathLength="100"
    class="draw"
    style:--wait={delay + "s"}
    marker-end="url(#tx-arrow)"
  />
{/snippet}
<svg viewBox="0 0 560 310" role="img" aria-label={descriptions[frame]}>
  <defs>
    <marker
      id="tx-arrow"
      viewBox="0 0 8 8"
      refX="7"
      refY="4"
      markerWidth="6"
      markerHeight="6"
      orient="auto"
    >
      <path d="M0 0L8 4 0 8Z" fill="var(--accent)" />
    </marker>
  </defs>
  {#if frame === 0}
    <text x="280" y="34" class="heading">
      Machine {current.id} · Last three event times
    </text>
    {@render arrow("M35 116H525", 0.1)}
    {#each groups as group, i}
      <g class="arrive" style:--wait={0.2 + 0.64 * i + "s"}>
        <text x={x(i)} y="88" class="strong">{group.time}</text>
        <circle
          cx={x(i)}
          cy="116"
          r="7"
          stroke="var(--bg)"
          stroke-width="2.5"
          fill="var(--accent)"
        />
        {#if i}<text class="muted" x={x(i) - 90} y="145">
            {group.hour - groups[i - 1].hour} h later
          </text>{/if}
        <g class={i === 2 ? "teal" : "plain"}>
          <rect x={x(i) - 83} y="162" width="166" height="83" rx="7" />
          {@render codes(group, x(i), 203)}
        </g>
      </g>
    {/each}
    <text x="280" y="282" class="muted">
      {groups.some((g) => g.entries.length > 1)
        ? "An hour can contain several events. Keep them together."
        : "The gaps between events can be as useful as the codes."}
    </text>
  {:else if frame === 1}
    <text x="280" y="32" class="heading">One entry in the service log</text>
    {#each ["Time", "Gap", "Code set"] as label, i}
      <g class="plain">
        <rect x={x(i) - 84} y="53" width="168" height="112" rx="6" />
        <text x={x(i)} y="79" class="muted">{label}</text>
        {#if i === 2}{@render codes(latest, x(i), 124)}
        {:else}<text x={x(i)} y="130" class="strong">
            {i === 0 ? latest.time : gap + " h"}
          </text>{/if}
      </g>
      {@render arrow("M" + x(i) + " 169v42", 0.15 + 0.35 * i)}
      <g class="arrive" style:--wait={0.7 + 0.35 * i + "s"}>
        {@render box(x(i), 240, label + " token", "teal", 154)}
      </g>
    {/each}
    <text class="muted" x="280" y="291">
      Example encoding · Three positions per group
    </text>
  {:else if frame === 2}
    <text x="280" y="34" class="heading">
      What comes after the time and gap?
    </text>
    {#each ["Earlier groups", latest.time, gap + " h", "Hidden"] as item, i}
      <g class="arrive" style:--wait={0.15 * i + "s"}>
        {@render box(79 + 134 * i, 84, item, i === 3 ? "amber" : "plain", 126)}
      </g>
      {#if i < 3}{@render arrow(
          "M" + (79 + 134 * i) + " 109v45",
          0.65 + i * 0.15,
        )}{/if}
    {/each}
    <g class="appear" style:--wait="1.3s">
      {@render box(
        213,
        182,
        "Causal decoder · Read only the past",
        "teal",
        390,
      )}
    </g>
    {@render arrow("M410 182H480V204", 1.65)}
    <g class="arrive" style:--wait="2.3s">
      <g class="blue">
        <rect x="358" y="210" width="184" height="87" rx="7" />
        {@render codes(latest, 450, 253)}
      </g>
      <text class="strong" x="179" y="246">Check against the log</text>
      <text class="muted" x="179" y="270">Actual target for training</text>
    </g>
  {:else if frame === 3}
    <text x="280" y="33" class="heading">
      From token history to one embedding
    </text>
    {#each groups as group, i}
      <text x={x(i)} y="78" class="muted">{group.time}</text>
      {#each ["Time", "Gap", "Set"] as token, j}
        <g class="arrive" style:--wait={(i * 3 + j) * 0.1 + "s"}>
          {@render box(
            x(i) - 52 + 52 * j,
            114,
            token,
            i === 2 && j === 2 ? "teal" : "plain",
            48,
          )}
        </g>
      {/each}
      {@render arrow("M" + x(i) + " 139 Q" + x(i) + " 174 512 174", 0.8)}
    {/each}
    <circle cx="512" cy="174" r="6" fill="var(--accent)" />
    {@render arrow("M512 174 V237 H368", 1.3)}
    <text x="267" y="206" class="strong">Last hidden state</text>
    {@render vector(267, 237)}
    <text x="280" y="288" class="muted">
      Each tile stands for one learned number.
    </text>
  {:else if frame === 4}
    <text x="280" y="34" class="heading">
      One frozen embedding for Machine {current.id}
    </text>
    {@render vector(280, 74)}
    {#each ["Failure in 24 hours?", "Warning in 7 days?"] as task, i}
      {@const cx = 150 + 260 * i}
      {@render arrow("M280 97V109H" + cx + "V139", 1.75 + i * 0.15)}
      <g class="arrive" style:--wait={2.1 + i * 0.17 + "s"}>
        {@render box(
          cx,
          168,
          i ? "Warning classifier" : "Failure classifier",
          "blue",
          228,
        )}
      </g>
      {@render arrow("M" + cx + " 194v34", 2.42 + i * 0.17)}
      <g class="arrive" style:--wait={2.94 + i * 0.17 + "s"}>
        {@render box(cx, 258, task, "teal", 228)}
      </g>
    {/each}
  {:else if frame === 5}
    <text x="280" y="33" class="heading">
      Flat · Nine positions for three hours
    </text>
    {#each groups as group, i}
      <g class="appear" style:--wait={i * 0.32 + "s"}>
        <text x={x(i)} y="69" class="muted">{group.time}</text>
        {#each ["Time", "Gap", "Set"] as token, j}
          {@render box(x(i) - 52 + 52 * j, 106, token, "plain", 48)}
          {@render arrow(
            "M" + (x(i) - 52 + 52 * j) + " 133L" + x(i) + " 182",
            0.5 + i * 0.32,
          )}
        {/each}
      </g>
      <g class="arrive" style:--wait={1.1 + i * 0.32 + "s"}>
        {@render box(x(i), 211, "Summary " + (i + 1), "teal", 148)}
      </g>
    {/each}
    {@render arrow("M34 251H526", 2)}
    <text x="280" y="286" class="heading">
      Two tiers · Three positions in the history
    </text>
  {:else if frame === 6}
    <text x="280" y="32" class="heading">Optional graph context</text>
    {@render box(
      142,
      82,
      "Model " + current.model + " · " + current.peers + " machines",
      "plain",
      235,
    )}
    {@render box(
      418,
      82,
      "Machine " + current.id + " · Service log",
      "plain",
      235,
    )}
    {#each [142, 418] as cx, i}
      {@render arrow("M" + cx + " 108v28", 0.1 + i * 0.25)}
      <g class="arrive" style:--wait={0.6 + i * 0.25 + "s"}>
        {@render box(
          cx,
          164,
          i ? "Ordered events" : "Graph summary",
          i ? "teal" : "blue",
          218,
        )}
      </g>
      {@render arrow("M" + cx + " 190v20H280v24", 1.3 + i * 0.25)}
    {/each}
    <g class="arrive" style:--wait="2.1s">
      {@render box(280, 263, "Sequence model with both inputs", "teal", 337)}
    </g>
  {:else}
    <text x="280" y="33" class="heading">
      An experiment with a fixed inspection budget
    </text>
    {#each ["Ordinary fields", "Fields + embedding"] as title, i}
      {@const cx = 150 + 260 * i}
      {@render box(cx, 84, title, i ? "teal" : "plain", 230)}
      {@render arrow("M" + cx + " 109v33", 0.16 + i * 0.35)}
      <g class="arrive" style:--wait={0.73 + i * 0.35 + "s"}>
        {@render box(cx, 170, "XGBoost", "blue", 230)}
      </g>
      {@render arrow("M" + cx + " 196v16H280v18", 1.48 + i * 0.2)}
    {/each}
    <g class="appear" style:--wait="2.24s">
      <text x="280" y="257" class="strong">Same machines · Same dates</text>
      <text x="280" y="283" class="muted">
        Compare failures caught at the same workload.
      </text>
    </g>
  {/if}
</svg>

<style>
  .heading {
    font-size: 0.92em;
    font-weight: 600;
    letter-spacing: -0.32px;
  }
  .strong {
    font-weight: 600;
    font-size: 1em;
  }
  .muted {
    font-size: 0.92em;
    fill: var(--mut);
  }
  .teal rect {
    fill: var(--tint);
    stroke: var(--edge);
  }
  .teal text {
    fill: var(--accent);
  }
  .plain rect {
    fill: var(--bg);
    stroke: var(--line);
  }
  .amber rect {
    fill: var(--warm);
    stroke: var(--plot-amber-line);
    stroke-dasharray: 5 4;
  }
  .amber text {
    fill: var(--alt);
  }
  .blue rect {
    fill: var(--plot-sky);
    stroke: var(--plot-sky-line);
  }
  .blue text {
    fill: var(--plot-blue);
  }
  .draw {
    stroke: var(--accent);
    fill: none;
    stroke-linecap: round;
    stroke-width: 1.4;
  }
  @media (prefers-reduced-motion: no-preference) {
    .arrive {
      animation: arrive 0.53s ease-out var(--wait, 0s) both;
    }
    .appear {
      animation: appear 0.42s ease-out var(--wait, 0s) both;
    }
    .draw {
      stroke-dasharray: 100 100;
      animation: draw 0.62s ease-in-out var(--wait, 0s) both;
    }
  }
  @keyframes draw {
    from {
      stroke-dashoffset: 100;
      opacity: 0;
    }
    15% {
      opacity: 1;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(-12px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
</style>
