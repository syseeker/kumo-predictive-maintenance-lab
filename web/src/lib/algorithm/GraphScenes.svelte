<script>
  import { earlierCases, graphRecords, graphScenes } from "./graphs.js";

  let { id, current, frame } = $props();
  const uid = $props.id();
  const scene = $derived(graphScenes(id, current)[frame]);
  const records = $derived(graphRecords(current));
  const sample = $derived(records.eligible.slice(-3));
  const machine = $derived("Machine " + current.id);
  const comparison = $derived([
    ...earlierCases.slice(0, 2),
    {
      id: current.id,
      age: current.age,
      rotation: current.means[1].toFixed(2),
      vibration: current.means[3].toFixed(2),
    },
  ]);
  const colors = {
    teal: "var(--accent)",
    blue: "var(--plot-blue)",
    amber: "var(--alt)",
    grey: "var(--mut)",
  };
  const tint = {
    teal: "var(--tint)",
    blue: "var(--plot-sky)",
    amber: "var(--warm)",
    grey: "var(--tone)",
  };
  const middle = (index, count, spacing) =>
    155 + (index - (count - 1) / 2) * spacing;
</script>

{#snippet flow(path, delay, tone = "teal", dashed = false)}
  <g fill="none" stroke={colors[tone]} style:--wait={delay + "s"}>
    <path
      d={path}
      stroke-width="1.4"
      stroke-dasharray={dashed ? "5 5" : "none"}
      marker-end={"url(#" + uid + tone + ")"}
      class="appear"
    />
    <path
      d={path}
      class="pulse"
      pathLength="100"
      stroke-width="3.5"
      stroke-linecap="round"
    />
  </g>
{/snippet}

{#snippet node(x, y, width, title, subtitle, delay = 0, tone = "teal")}
  <g class="rise" style:--wait={delay + "s"}>
    <rect
      x={x - width / 2}
      y={y - 30}
      {width}
      height="60"
      rx="6"
      fill="var(--bg)"
      stroke={colors[tone]}
      stroke-opacity=".45"
    />
    <path d={`M${x - width / 2} ${y}h${width}`} stroke="var(--line)" />
    <text {x} y={y - 14} font-weight="600" fill={colors[tone]}>{title}</text>
    <text {x} y={y + 15} class="sub">{subtitle}</text>
  </g>
{/snippet}

{#snippet vector(x, y, tone, delay)}
  <g transform={"translate(" + x + " " + y + ")"}>
    {#each [0.84, 0.32, 0.65, 0.92, 0.48, 0.7, 0.36] as strength, i}
      <rect
        x={i * 13 - 44}
        y="-13"
        width="10"
        height="26"
        rx="3"
        fill={colors[tone]}
        fill-opacity={strength}
        class="grow"
        style:--wait={delay + i * 0.055 + "s"}
      />
    {/each}
  </g>
{/snippet}

<svg
  viewBox="0 0 560 310"
  role="img"
  aria-label={scene.title + ". " + scene.apply}
>
  <defs>
    {#each Object.entries(colors) as [name, color]}
      <marker
        id={uid + name}
        markerWidth="6"
        markerHeight="6"
        refX="5.5"
        refY="3"
        orient="auto"
      >
        <path fill={color} d="M0 0 L6 3 0 6 1.4 3Z" />
      </marker>
    {/each}
  </defs>
  {#if id === "relational"}
    {#if frame === 0}
      <text x="280" y="27">
        19 Apr at 06:00 · Failure in the next 24 hours?
      </text>
      {@render node(82, 155, 138, "Task row", machine, 0, "blue")}
      {@render flow("M151 155H191", 0.25, "blue", true)}
      <g class="rise" style:--wait=".8s">
        <rect
          x="194"
          y="93"
          width="154"
          height="124"
          rx="6"
          fill={tint.teal}
          stroke={colors.teal}
        />
        <text x="271" y="118" fill={colors.teal}>{machine}</text>
        <path d="M207 138H335" stroke={colors.teal} opacity=".45" />
        <text x="271" y="159" class="sub">
          Model {current.model} · Age {current.age}
        </text>
        <text x="271" y="187" class="sub">4 sensor means</text>
      </g>
      {#each records.warnings as warning, i}
        {@const y = middle(i, records.warnings.length, 72)}
        {@render flow(`M348 155C376 155 367 ${y} 393 ${y}`, 1.15 + i * 0.26)}
        {@render node(471, y, 150, warning.label, warning.time, 1.7 + i * 0.26)}
      {:else}
        {@render flow("M348 155H392", 1.15, "grey")}
        {@render node(
          471,
          155,
          150,
          "Warning table",
          "0 linked rows",
          1.7,
          "grey",
        )}
      {/each}
      <g class="sub">
        <path
          d="M34 283H79"
          stroke={colors.blue}
          stroke-width="1.4"
          stroke-dasharray="5 5"
        />
        <text x="153" y="283">One task link</text>
        <path d="M267 283H312" stroke={colors.teal} stroke-width="1.4" />
        <text x="428" y="283">Match snapshot and ID</text>
      </g>
    {:else if frame === 1}
      <text x="280" y="24">Known 24-hour outcome · Machine 2</text>
      <path
        d="M72 85H482"
        stroke="var(--line)"
        stroke-width="4"
        stroke-linecap="round"
      />
      <path
        class="draw"
        pathLength="1"
        d="M72 85H277"
        stroke-width="5"
        stroke={colors.blue}
      />
      {#each ["17 Apr", "18 Apr", "19 Apr"] as day, i}
        <circle
          cx={72 + i * 205}
          cy="85"
          r="7"
          fill={i === 2 ? colors.teal : colors.blue}
        />
        <text x={72 + i * 205} y="59" class="sub">{day} 06:00</text>
      {/each}
      <path d="M378 100V279" stroke="var(--line)" stroke-dasharray="5 5" />
      {@render node(
        277,
        142,
        156,
        "Failure · Yes",
        "Known by 18 Apr",
        0.7,
        "blue",
      )}
      {@render flow("M199 142H157", 1, "blue")}
      {@render node(81, 142, 148, "Machine 2", "17 Apr snapshot", 1.5, "blue")}
      {#each [2, 3] as code, i}
        {@render flow(
          `M81 172C81 192 ${81 + i * 180} 187 ${81 + i * 180} 207`,
          1.8 + i * 0.14,
          "blue",
        )}
        {@render node(
          81 + i * 180,
          240,
          148,
          "Error " + code,
          "Case label · Yes",
          2.3 + i * 0.14,
          "blue",
        )}
      {/each}
      {@render flow("M482 94V151", 1.1)}
      {@render node(467, 184, 150, machine, "19 Apr query", 1.6)}
      <text x="467" y="247" fill={colors.teal} class="appear" style:--wait="2s">
        No label
      </text>
    {:else if frame === 2}
      <text x="280" y="27">Machine table · selected fields</text>
      {#each ["Case", "Age", "Rotation", "Vibration", "Embedding"] as heading, i}
        <text x={[78, 169, 246, 340, 485][i]} y="66" class="muted">
          {heading}
        </text>
      {/each}
      <rect x="15" y="87" width="378" height="156" rx="6" fill={tint.grey} />
      <rect
        x="295"
        y="87"
        width="90"
        height="156"
        rx="8"
        fill="var(--plot-sky)"
        class="down"
      />
      <rect
        x="15"
        y="191"
        width="378"
        height="52"
        rx="8"
        fill="var(--tint)"
        class="across"
        style:--wait="1s"
      />
      {#each comparison as row, i}
        {@const y = 113 + i * 52}
        {@const tone = i === 2 ? "teal" : "blue"}
        <text x="78" {y} fill={colors[tone]} class="small">
          #{row.id} · {i === 2 ? "19" : "17"} Apr
        </text>
        <text x="169" {y}>{row.age}</text>
        <text x="246" {y}>{row.rotation}</text>
        <text x="340" {y}>{row.vibration}</text>
        {@render flow(`M395 ${y}H431`, 1.55 + i * 0.18, tone)}
        {@render vector(485, y, tone, 2 + i * 0.18)}
      {/each}
      <text x="280" y="279" class="muted">
        Compare a column, then combine a row · illustrative vectors
      </text>
    {:else if frame === 3}
      {@const rows = records.warnings.length
        ? records.warnings
        : [{ label: "Error 2" }, { label: "Error 3" }]}
      <text x="280" y="25">
        {records.warnings.length ? "19 Apr query" : "17 Apr example"} · One hop to
        the machine
      </text>
      {#each rows as row, i}
        {@const y = middle(i, rows.length, 66)}
        <text x="80" y={y - 20} class="sub">{row.label}</text>
        {@render vector(80, y + 6, "blue", i * 0.15)}
        {@render flow(
          `M132 ${y + 6}Q172 ${y + 6} ${205 + Math.abs(y - 155) * 0.14} ${155 + (y - 155) * 0.52}`,
          0.7 + i * 0.17,
          "blue",
        )}
      {/each}
      <circle
        cx="277"
        cy="155"
        r="69"
        fill={tint.teal}
        stroke={colors.teal}
        stroke-width="1.4"
        class="grow"
        style:--wait=".35s"
      />
      <text x="277" y="133" fill={colors.teal}>
        {records.warnings.length ? machine : "Machine 2"}
      </text>
      {@render vector(277, 169, "teal", 1.5)}
      {@render flow("M347 155H404", 2.05)}
      <g class="appear" style:--wait="2.4s">
        <text x="471" y="122">Readout</text>
        <rect
          x="412"
          y="134"
          width="118"
          height="44"
          rx="6"
          fill="var(--bg)"
          stroke={colors.teal}
        />
        <text x="471" y="199" class="sub">1 task row</text>
      </g>
      {@render vector(471, 156, "teal", 2.55)}
      <text x="280" y="282" class="muted">
        {records.warnings.length
          ? "Warning messages combine with the machine’s own features"
          : machine + " has no warning messages in the 19 Apr query"}
      </text>
    {:else if frame === 4}
      <text x="140" y="28">17 Apr · 100 cases</text>
      {#each Array(100) as _, i}
        {@const positive = earlierCases.some(
          (row) => row.id === i + 1 && row.failed,
        )}
        <circle
          cx={50 + (i % 10) * 20}
          cy={65 + Math.floor(i / 10) * 20}
          r={positive ? 8 : 6}
          fill={positive ? colors.amber : "#6f99ce"}
          class="grow"
          style:--wait={i * 0.009 + "s"}
        />
      {/each}
      {#each [65, 110, 155, 200, 245] as y, i}
        {@render flow(
          `M250 ${y} C304 ${y} 305 155 362 ${133 + i * 11}`,
          1 + i * 0.15,
          "blue",
        )}
      {/each}
      <text x="451" y="69">19 Apr query</text>
      <rect
        x="366"
        y="93"
        width="170"
        height="124"
        rx="6"
        fill={tint.teal}
        stroke={colors.teal}
      />
      <text x="451" y="126" fill={colors.teal}>{machine}</text>
      {@render vector(451, 168, "teal", 2.1)}
      <text x="451" y="246" class="muted">Fixed weights</text>
      <circle cx="32" cy="283" fill={colors.amber} r="7" />
      <text x="101" y="283" class="sub">2 failures</text>
      <circle cx="197" cy="283" fill="#6f99ce" r="6" />
      <text x="306" y="283" class="sub">98 without a failure</text>
    {:else}
      <text x="280" y="27">{machine} · Classifier output</text>
      <text x="89" y="65" class="muted">Raw scores</text>
      <text x="460" y="65" class="muted">Probabilities</text>
      {#each ["Failure", "No failure"] as label, i}
        {@const y = 116 + i * 98}
        {@const tone = i === 0 ? "teal" : "blue"}
        {@render node(
          89,
          y,
          143,
          label,
          "Logit " + (i === 0 ? "A" : "B"),
          i * 0.2,
          tone,
        )}
        {@render flow(
          `M161 ${y} Q194 ${y} 214 ${146 + i * 38}`,
          0.5 + i * 0.2,
          tone,
        )}
        {@render flow(
          `M322 ${146 + i * 38} Q350 ${y} 376 ${y}`,
          1.7 + i * 0.15,
          tone,
        )}
        {@render node(
          460,
          y,
          160,
          label,
          i === 0 ? "p" : "1 − p",
          2.2 + i * 0.15,
          tone,
        )}
      {/each}
      <g class="grow" style:--wait="1.05s">
        <circle
          cx="268"
          cy="165"
          r="55"
          fill={tint.grey}
          stroke={colors.grey}
        />
        <text x="268" y="165">Softmax</text>
      </g>
      <text x="280" y="283" class="muted">
        p + (1 − p) = 1 · No live prediction
      </text>
    {/if}
  {:else}
    {#if frame === 0}
      <text x="280" y="26">
        Microsoft fleet · 60 days ending 19 Apr at 06:00
      </text>
      {#each [["Events", "1,112 rows"], ["Machines", "100 rows"], ["Failures", "127 rows"]] as [name, count], i}
        {@const x = 99 + i * 181}
        {@render node(x, 85, 161, name, count, 0.14 * i, "blue")}
        <path
          d={`M${x - 70} 123h140m-135 8h130`}
          stroke="var(--plot-sky-line)"
          stroke-width="3"
          class="appear"
          style:--wait=".4s"
        />
        {@render flow(`M${x} 140V179`, 0.6 + i * 0.1, "blue")}
      {/each}
      {@render node(
        99,
        212,
        155,
        records.events.length + " events",
        "Service history",
        1.4,
      )}
      {@render node(280, 212, 138, machine, "Model " + current.model, 1.3)}
      {@render node(
        461,
        212,
        147,
        records.failureCount + " on file",
        "Past failures",
        1.5,
      )}
      {@render flow("M177 212H209", 1.9)}
      {@render flow("M387 212H351", 2.25)}
      <text x="280" y="280" class="muted">
        The machine ID connects the three tables
      </text>
    {:else if frame === 1}
      <text x="280" y="26">DiskGraph · illustrative lookup</text>
      {@render node(86, 90, 143, machine, "Original key", 0, "blue")}
      {@render flow("M158 90H203", 0.35, "blue")}
      {@render node(276, 90, 139, "Integer ID", "Map in RAM", 0.8, "blue")}
      {@render flow("M346 90H392", 1.15, "blue")}
      {@render node(469, 90, 148, "Edge index", "Start offset", 1.6)}
      {@render flow(
        "M469 120V155Q469 169 454 169H363Q349 169 349 181V201",
        1.95,
      )}
      <text x="167" y="180" class="muted">Encoded records on NVMe</text>
      {#each Array(18) as _, i}
        {@const match = i >= 11 && i < 15}
        <rect
          x={29 + i * 28}
          y="204"
          width="24"
          height="36"
          rx="4"
          fill={match ? colors.teal : "var(--line)"}
          class="grow"
          style:--wait={(match ? 2.45 + (i - 11) * 0.1 : i * 0.035) + "s"}
        />
      {/each}
      <text x="280" y="278" class="sub">
        An offset points to linked IDs and attributes
      </text>
    {:else if frame === 2}
      <text x="280" y="27">Training example · {machine}</text>
      <text x="135" y="69" class="muted">Before noon</text>
      <text x="395" y="69" fill={colors.blue}>Next 24 hours</text>
      <rect
        x="24"
        y="94"
        width="227"
        height="55"
        rx="8"
        fill={tint.teal}
        class="across"
      />
      <rect
        x="258"
        y="94"
        width="277"
        height="55"
        rx="8"
        fill={tint.blue}
        class="across"
        style:--wait=".95s"
      />
      <text x="135" y="122" fill={colors.teal}>
        {records.eligible.length} service events
      </text>
      <text
        x="395"
        y="122"
        fill={colors.blue}
        class="appear"
        style:--wait="1.5s"
      >
        {records.failed ? "Failure recorded" : "No recorded failure"}
      </text>
      <path d="M254 81V164M535 81V164" stroke="var(--mut)" stroke-width="1.4" />
      <text x="254" y="183" class="sub">17 Apr 12:00</text>
      <text x="489" y="183" class="sub">18 Apr 12:00</text>
      {@render flow("M135 150V220", 1.65)}
      {@render flow("M395 150V220", 1.9, "blue")}
      {@render node(135, 252, 195, "Model inputs", "Earlier history", 2.1)}
      {@render node(
        395,
        252,
        196,
        "Training label",
        records.failed ? "Yes" : "No",
        2.45,
        "blue",
      )}
    {:else if frame === 3}
      <text x="280" y="26">{machine} · Service events in recorded order</text>
      {@const step = Math.min(35, 495 / records.events.length)}
      {@const left = 280 - (step * (records.events.length - 1)) / 2}
      <path
        d={`M${left} 87H${560 - left}`}
        stroke="var(--line)"
        stroke-width="3"
      />
      {#each records.events as row, i}
        {@const x = left + step * i}
        {@const chosen = i - records.eligible.length + 3}
        {@const active = row.eligible && chosen >= 0}
        {#if active}
          {@render flow(
            `M${x} 100C${x} 145 ${102 + chosen * 178} 145 ${102 + chosen * 178} 183`,
            1.1 + chosen * 0.24,
          )}
        {/if}
        <circle
          cx={x}
          cy="87"
          r={active ? 11 : 8}
          fill={active ? colors.teal : row.eligible ? "#91adc4" : tint.amber}
          stroke={row.eligible ? "none" : colors.amber}
          stroke-width="1.4"
          class="grow"
          style:--wait={i * 0.045 + "s"}
        />
        {#if !row.eligible}
          <path
            d={`M${x - 5} 92l10-10`}
            stroke={colors.amber}
            stroke-width="1.4"
            class="appear"
            style:--wait="1.1s"
          />
        {/if}
      {/each}
      {#each sample as row, i}
        {@render node(
          102 + i * 178,
          216,
          169,
          row.label,
          row.time,
          1.75 + i * 0.24,
        )}
      {/each}
      <text x="280" y="280" class="muted">
        17 Apr at noon · {records.eligible.length} eligible · {records.events
          .length - records.eligible.length} too late · 3 sampled
      </text>
    {:else if frame === 4}
      <text x="280" y="27">From storage to the graphics processor</text>
      <g transform="translate(86 152)">
        <path
          d="M-60 -47V47C-60 74 60 74 60 47V-47"
          fill={tint.blue}
          stroke={colors.blue}
          stroke-width="1.4"
        />
        <ellipse
          cy="-47"
          rx="60"
          ry="16"
          fill="var(--bg)"
          stroke={colors.blue}
          stroke-width="1.4"
        />
        {#each [-20, 6, 32] as y, i}
          <path
            d={`M-60 ${y}c0 27 120 27 120 0`}
            fill="none"
            stroke={colors.blue}
            stroke-width="1.4"
            class="draw"
            pathLength="1"
            style:--wait={i * 0.2 + "s"}
          />
        {/each}
      </g>
      <text x="86" y="250">DiskGraph</text>
      {@render flow("M147 152C171 152 169 107 194 107", 0.65, "blue")}
      <text x="275" y="65" class="muted">Data loader</text>
      {#each ["Graphs", "Sequences", "Aggregates"] as kind, i}
        <g class="rise" style:--wait={0.8 + i * 0.17 + "s"}>
          <rect
            x="198"
            y={87 + i * 46}
            width="153"
            height="39"
            rx="7"
            fill={i === 0 ? tint.teal : tint.grey}
          />
          <text
            x="275"
            y={107 + i * 46}
            fill={i === 0 ? colors.teal : colors.grey}
          >
            {kind}
          </text>
        </g>
      {/each}
      {@render flow("M351 107C390 107 374 152 411 152", 1.55)}
      <g class="appear" style:--wait="1.65s">
        {#each Array(7) as _, i}
          <path
            d={`M${431 + i * 15} 81v16m0 110v16 M406 ${107 + i * 15}h16m109 0h16`}
            stroke={colors.teal}
            stroke-width="3"
          />
        {/each}
        <rect
          x="417"
          y="93"
          width="119"
          height="118"
          rx="6"
          fill={tint.teal}
          stroke={colors.teal}
          stroke-width="1.4"
        />
        <text x="476" y="115">GPU</text>
        <text x="476" y="250">Batch tensors</text>
      </g>
      {#each [142, 165, 188] as y, i}
        <g transform={"translate(476 " + y + ") scale(.77 .55)"}>
          {@render vector(0, 0, "teal", 2 + i * 0.2)}
        </g>
      {/each}
      <text x="280" y="285" class="muted">
        Graph example · {machine} and its sampled history
      </text>
    {:else if frame === 5}
      <text x="280" y="27">One layer of the temporal graph neural network</text>
      {#each sample as row, i}
        {@const y = middle(i, 3, 74)}
        {@render node(
          96,
          y,
          165,
          row.label,
          row.hoursBefore + " hours earlier",
          0.15 * i,
          "blue",
        )}
        {@render flow(
          `M179 ${y} Q208 ${y} 228 ${130 + i * 25}`,
          0.55 + i * 0.14,
          "blue",
        )}
      {/each}
      <g class="rise" style:--wait="1.17s">
        <rect x="230" y="98" width="119" height="114" rx="6" fill={tint.blue} />
        {#each ["Sum", "Mean", "Maximum"] as name, i}
          <text x="289" y={125 + i * 30} fill={colors.blue}>{name}</text>
        {/each}
      </g>
      {@render flow("M349 155H398", 1.64, "blue")}
      <text x="464" y="72" class="sub">{machine}</text>
      {@render flow("M464 85V121", 1.4)}
      <rect
        x="401"
        y="124"
        width="126"
        height="62"
        rx="6"
        stroke={colors.teal}
        fill={tint.teal}
      />
      {@render vector(464, 155, "teal", 2.2)}
      <text x="464" y="212" class="sub">Updated row</text>
      <text x="280" y="287" class="muted">
        Example aggregation · event messages plus machine features
      </text>
    {:else}
      <text x="280" y="25">Training · completed cases</text>
      {@render node(92, 84, 154, "17 Apr batch", "Earlier history", 0, "blue")}
      {@render flow("M169 84H204", 0.25, "blue")}
      {@render node(279, 84, 144, "Graph model", "Estimate", 0.55, "blue")}
      {@render flow("M351 84H386", 0.8, "blue")}
      {@render node(467, 84, 155, "Loss", "Check vs label", 1.15, "blue")}
      {@render flow(
        "M467 114V143Q467 152 458 152H288Q279 152 279 143V116",
        1.5,
        "blue",
      )}
      <text
        x="139"
        y="148"
        fill={colors.blue}
        class="appear"
        style:--wait="1.8s"
      >
        Adjust model weights
      </text>
      <path d="M18 173H542" stroke="var(--line)" />
      <text x="280" y="200">Inference · new case</text>
      {@render node(92, 257, 154, machine, "19 Apr query", 2)}
      {@render flow("M169 257H204", 2.2)}
      {@render node(279, 257, 144, "Trained model", "Fixed weights", 2.55)}
      {@render flow("M351 257H386", 2.7)}
      {@render node(467, 257, 155, "Failure risk", "Not run", 3, "amber")}
    {/if}
  {/if}
</svg>

<style>
  text {
    dominant-baseline: middle;
  }
  .sub,
  .muted,
  .small {
    font-size: 0.92em;
  }
  .sub {
    font-weight: 450;
  }
  .muted {
    fill: var(--mut);
    font-weight: 550;
  }
  .appear,
  .rise,
  .grow,
  .down,
  .across,
  .draw,
  .pulse {
    animation: appear 0.42s ease-out var(--wait, 0s) both;
    transform-box: fill-box;
    transform-origin: center;
  }
  .rise {
    animation-name: rise;
  }
  .grow {
    animation-name: grow;
  }
  .down,
  .across,
  .draw {
    animation-duration: 0.85s;
  }
  .down {
    animation-name: down;
    transform-origin: top;
  }
  .across {
    animation-name: across;
    transform-origin: left;
  }
  .draw {
    animation-name: draw;
    stroke-dasharray: 1;
  }
  .pulse {
    opacity: 0;
    stroke-dasharray: 1 106;
    animation-name: pulse;
    animation-duration: 0.72s;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
  @keyframes grow {
    from {
      transform: scale(0.15);
      opacity: 0;
    }
  }
  @keyframes down {
    from {
      transform: scaleY(0);
    }
  }
  @keyframes across {
    from {
      transform: scaleX(0);
    }
  }
  @keyframes draw {
    from {
      stroke-dashoffset: 1;
    }
  }
  @keyframes pulse {
    0% {
      opacity: 0;
      stroke-dashoffset: 0;
    }
    18%,
    80% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      stroke-dashoffset: -100;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    svg * {
      animation: none;
    }
  }
</style>
