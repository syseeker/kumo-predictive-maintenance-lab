<script>
  import { rowScenes } from "./rows.js";

  let { id, current, frame } = $props();
  const language = $derived(id === "tabular-language-predictor");
  const chapter = $derived(rowScenes(id, current)[frame]);
  const machine = $derived(`Machine ${current.id}`);
  const features = $derived([
    current.age,
    ...current.means.map((n) => n.toFixed(2)),
    current.warnings,
  ]);
  const names = [
    "Age",
    "Voltage",
    "Rotation",
    "Pressure",
    "Vibration",
    "Errors",
  ];
  // Three rows at 06:00 on 17 April, rounded like the displayed query.
  // recordings/microsoft.json context[2900], context[2901] and context[2998].
  const history = [
    {
      machine: 1,
      values: [18, "174.25", "447.67", "98.46", "40.17", 0],
      label: "No",
    },
    {
      machine: 2,
      values: [7, "170.57", "364.07", "99.09", "48.12", 2],
      label: "Yes",
    },
    {
      machine: 99,
      values: [14, "169.35", "444.82", "124.37", "38.53", 1],
      label: "Yes",
    },
  ];
  const columns = [33, 101, 180, 262, 347, 422, 503];
  const colors = ["var(--plot-blue)", "#5794c3", "var(--accent)", "#42a59c"];
  const teal = colors[2],
    blue = colors[0];
  const arrow = $props.id();
  const contextSize = $derived(language ? "100" : "3,000");
</script>

{#snippet line(d, delay, color = blue, tip = false)}
  <g style:--delay={delay + "ms"}>
    <path
      class="route"
      {d}
      pathLength="1"
      stroke={color}
      marker-end={tip ? `url(#${arrow})` : undefined}
    />
    <path class="signal" {d} pathLength="1" stroke={color} />
  </g>
{/snippet}

{#snippet token(x, y, count, color, delay)}
  <g transform={`translate(${x} ${y})`}>
    {#each Array(count) as _, i}
      <rect
        class="grow"
        style:--delay={delay + i * 38 + "ms"}
        x={i * 10}
        width="8"
        height="24"
        rx="2"
        fill={color}
        opacity={0.45 + ((i * 7 + 3) % 10) * 0.06}
      />
    {/each}
  </g>
{/snippet}

<svg
  viewBox="0 0 560 310"
  role="img"
  aria-label={`${chapter.title} ${chapter.apply}`}
>
  <defs>
    <marker
      id={arrow}
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      orient="auto"
      markerWidth="5"
      markerHeight="5"
    >
      <path d="M0 0L10 5L0 10Z" fill="var(--mut)" />
    </marker>
  </defs>

  {#if frame === 0}
    <text class="start blue" x="13" y="30">17 April · 06:00</text>
    <text class="end blue" x="547" y="30">
      3 of {contextSize} past examples
    </text>
    {#each [...names, "Failure?"] as name, i}
      <text class="small" x={columns[i]} y="66">{name}</text>
    {/each}
    {#each history as row, i}
      {@const y = 93 + i * 34}
      <g class="enter" style:--delay={i * 260 + "ms"}>
        <rect
          x="8"
          y={y - 20}
          width="544"
          height="32"
          rx="5"
          fill="var(--bg)"
          stroke="var(--line)"
        />
        {#each row.values as value, j}
          <text x={columns[j]} {y} dy="2">{value}</text>
        {/each}
        <text x={columns[6]} {y} dy="2" class="blue">{row.label}</text>
      </g>
    {/each}
    <g class="enter" style:--delay="840ms">
      <text class="start teal" x="13" y="211">19 April · 06:00</text>
      <text class="end teal" x="547" y="211">{machine}</text>
      <rect x="8" y="224" width="444" height="42" rx="7" fill="var(--tint)" />
    </g>
    {#each features as value, i}
      <text
        class="teal arrive"
        x={columns[i]}
        y="251"
        style:--delay={1050 + i * 145 + "ms"}
      >
        {value}
      </text>
    {/each}
    <g class="grow" style:--delay="2020ms">
      <rect x="458" y="224" width="94" height="42" rx="7" class="unknown" />
      <text class="warm" x="505" y="252">?</text>
    </g>
    {#if language}
      <text class="blue arrive" x="280" y="295" style:--delay="2210ms">
        Add a definition · “Age is measured in years.”
      </text>
    {:else}
      <text class="small" x="280" y="295">
        Four daily means · Errors in the past day · Failure in the next day
      </text>
    {/if}
  {:else if !language && frame === 1}
    <text class="teal" x="81" y="40">Vibration</text>
    <text class="blue" x="277" y="40">Fourier features</text>
    <text class="teal" x="476" y="40">Token</text>
    <rect x="14" y="88" width="134" height="73" rx="8" fill="var(--tint)" />
    <text x="81" y="120" class="teal large">{features[4]}</text>
    <text x="81" y="145" class="small">Daily mean</text>
    {@render line("M148 124H189", 100, teal, true)}
    <rect
      x="193"
      y="62"
      width="168"
      height="127"
      rx="6"
      fill="var(--plot-sky)"
    />
    {#each [85, 125, 165] as y, i}
      <path d={`M205 ${y}h144`} stroke="var(--plot-sky-line)" />
      {@const wave = Array.from(
        { length: 97 },
        (_, k) =>
          `${k ? "L" : "M"}${205 + k * 1.5} ${y - 14 * Math.sin((k * Math.PI * (i + 1)) / 48)}`,
      ).join(" ")}
      <path
        class="plot"
        d={wave}
        pathLength="1"
        stroke={blue}
        style:--delay={540 + i * 205 + "ms"}
      />
    {/each}
    {@render line("M361 124H421", 1250, blue, true)}
    <g class="enter" style:--delay="1390ms">
      <rect x="14" y="208" width="210" height="46" rx="8" fill="var(--tint)" />
      <text class="teal" x="119" y="237">Value present</text>
    </g>
    {@render line("M224 231H452Q476 231 476 207V164", 1650, teal, true)}
    <text class="small" x="340" y="218">Missing value flag</text>
    {@render token(427, 112, 10, teal, 2230)}
    <text class="small" x="280" y="293">
      The model learns which wave patterns to combine.
    </text>
  {:else if !language && frame === 2}
    <text x="108" y="31" class="blue">Earlier rows</text>
    <text x="307" y="31" class="blue">Summaries</text>
    <text x="474" y="31" class="teal">{machine}</text>
    <text x="54" y="64" class="small">Age</text>
    <text x="151" y="64" class="blue">Vibration</text>
    <rect
      x="105"
      y="76"
      width="95"
      height="163"
      rx="8"
      fill="var(--plot-sky)"
    />
    {#each history as row, i}
      {@const y = 103 + i * 54}
      <text x="54" y={y + 6} class="small">{row.values[0]}</text>
      <text x="152" y={y + 6} class="blue">{row.values[4]}</text>
      {#each [87, 157, 227] as point, k}
        {@render line(
          `M200 ${y}C235 ${y} 258 ${point} 289 ${point}`,
          i * 180 + k * 100,
        )}
      {/each}
    {/each}
    {#each [87, 157, 227] as point, i}
      <circle
        class="grow"
        style:--delay={1000 + i * 160 + "ms"}
        cx="307"
        cy={point}
        r="18"
        fill="var(--plot-sky)"
        stroke={blue}
      />
      <circle
        class="grow"
        style:--delay={1100 + i * 160 + "ms"}
        cx="307"
        cy={point}
        r="6"
        fill={blue}
      />
      {@render line(
        `M325 ${point}C364 ${point} 366 157 411 157`,
        1480 + i * 175,
        teal,
        true,
      )}
    {/each}
    <rect x="416" y="114" width="122" height="86" rx="6" fill="var(--tint)" />
    <text class="small" x="477" y="140">Vibration</text>
    <text class="teal large" x="477" y="177">{features[4]}</text>
    {@render token(438, 213, 8, teal, 2400)}
    <text class="small" x="280" y="286">
      Illustration · Three of 128 learned points for one feature group
    </text>
  {:else if !language && frame === 3}
    <text x="280" y="26" class="teal">{machine} · One morning</text>
    {#each [0, 1, 2, 3, 5] as i, j}
      {@const x = 55 + i * 90}
      {@render line(
        `M${x} 117Q${(415 + x) / 2} ${114 - Math.abs(x - 415) * 0.41} 415 117`,
        240 + j * 195,
        teal,
      )}
    {/each}
    {#each names as name, i}
      {@const x = 55 + i * 90}
      <rect
        x={x - 43}
        y="117"
        width="86"
        height="72"
        rx="6"
        fill={i === 4 ? teal : "var(--tint)"}
      />
      <text
        {x}
        y="143"
        class="field"
        fill={i === 4 ? "var(--bg)" : "var(--ink)"}
      >
        {name}
      </text>
      <text {x} y="171" font-weight="600" fill={i === 4 ? "var(--bg)" : teal}>
        {features[i]}
      </text>
    {/each}
    <text class="small" x="280" y="220">
      Repeat both directions four times in the small model
    </text>
    {#each Array(4) as _, i}
      {@const x = 22 + i * 134}
      <g class="enter" style:--delay={1550 + i * 375 + "ms"}>
        <rect
          {x}
          y="237"
          width="70"
          height="43"
          rx="5"
          fill="var(--plot-sky)"
        />
        <text x={x + 35} y="264" class="blue field">Column</text>
      </g>
      <g class="enter" style:--delay={1730 + i * 375 + "ms"}>
        <rect
          x={x + 72}
          y="237"
          width="59"
          height="43"
          rx="5"
          fill="var(--tint)"
        />
        <text x={x + 101} y="264" class="teal field">Row</text>
      </g>
    {/each}
  {:else if !language && frame === 4}
    <text class="teal" x="280" y="27">{machine} · Six features</text>
    {#each features as value, i}
      {@const x = 55 + i * 90}
      <text {x} y="65">{value}</text>
      {#each colors as color, j}
        {@render line(
          `M${x} 78C${x} 109 ${85 + j * 130} 108 ${85 + j * 130} 142`,
          50 + i * 68 + j * 66,
          color,
        )}
      {/each}
    {/each}
    {#each colors as color, i}
      {@const x = 85 + i * 130}
      <g class="grow" style:--delay={930 + i * 125 + "ms"}>
        <rect
          x={x - 53}
          y="142"
          width="106"
          height="42"
          rx="6"
          fill={i < 2 ? "var(--plot-sky)" : "var(--tint)"}
          stroke={color}
        />
        <text {x} y="169" font-weight="600">128</text>
      </g>
      {@render line(`M${x} 184L${145 + i * 90} 228`, 1530 + i * 75, color)}
      <g
        class="join"
        style:--delay={1970 + i * 85 + "ms"}
        style:--from={x - 145 - i * 90 + "px"}
      >
        {@render token(101 + i * 90, 228, 9, color, 1950 + i * 85)}
      </g>
    {/each}
    <text class="teal" x="280" y="289">
      4 readout tokens × 128 numbers = 1 vector of 512
    </text>
  {:else if !language && frame === 5}
    <text class="blue" x="280" y="25">
      17 April · Three examples from the context
    </text>
    {#each history as row, i}
      {@const x = 100 + i * 180}
      <rect
        x={x - 84}
        y="42"
        width="168"
        height="99"
        rx="6"
        fill="var(--plot-sky)"
      />
      <text {x} y="68" class="blue">Machine {row.machine}</text>
      {@render token(x - 69, 79, 14, blue, 80 + i * 100)}
      <text {x} y="127">Failure? {row.label}</text>
      {@render line(
        `M${x} 141C${x} 181 280 151 280 199`,
        850 + i * 190,
        blue,
        true,
      )}
    {/each}
    <text class="teal" x="84" y="205">{machine}</text>
    {@render token(15, 225, 14, teal, 0)}
    {@render line("M159 237H192", 1150, teal, true)}
    <rect
      x="196"
      y="202"
      width="168"
      height="68"
      rx="6"
      fill="var(--plot-sky)"
    />
    {#each Array(12) as _, i}
      <rect
        x={209 + i * 12}
        y="219"
        width="10"
        height="34"
        rx="2"
        class="grow"
        style:--delay={1650 + i * 75 + "ms"}
        fill={i < 6 ? blue : teal}
      />
    {/each}
    <text class="small" x="280" y="294">12 layers of attention</text>
    {@render line("M364 237H401", 2450, teal, true)}
    <text class="teal" x="478" y="205">Updated row</text>
    {@render token(409, 225, 14, teal, 2720)}
  {:else if language && frame === 1}
    <text x="280" y="28" class="teal">{machine} + 100 labeled examples</text>
    {#each features as value, i}
      <rect
        x={12 + i * 90}
        y="42"
        width="86"
        height="36"
        rx="6"
        fill="var(--tint)"
      />
      <text x={55 + i * 90} y="66" class="teal">{value}</text>
    {/each}
    {@render line("M280 78V107", 120, teal, true)}
    <rect
      x="95"
      y="110"
      width="370"
      height="45"
      rx="8"
      fill="var(--plot-sky)"
    />
    <text class="blue" x="280" y="139">Tabular In-Context Encoder</text>
    {#each Array(8) as _, i}
      {@const x = 49 + i * 66}
      {@render line(`M280 155Q${x} 166 ${x} 201`, 510 + i * 130, blue)}
      <g class="grow" style:--delay={1170 + i * 130 + "ms"}>
        <rect
          x={x - 27}
          y="201"
          width="54"
          height="43"
          rx="5"
          fill="var(--plot-sky)"
        />
        {#each Array(6) as _, j}
          {@const column = (j * (i < 6 ? 1 : -1) + i) % 6}
          <rect
            x={x - 23 + j * 8}
            y="206"
            width="6"
            height="33"
            fill={column === 3 ? teal : blue}
            opacity={column === 3 ? 1 : 0.2 + column * 0.09}
          />
        {/each}
        <text class="blue" {x} y="265">{i + 1}</text>
      </g>
    {/each}
    <text x="280" y="295" class="small">
      Illustrative views · Teal tracks pressure as the columns move
    </text>
  {:else if language && frame === 2}
    <text x="280" y="28" class="blue">Eight views of {machine}</text>
    {#each Array(8) as _, i}
      {@const x = 49 + i * 66}
      {@render token(x - 24, 46, 5, blue, i * 74)}
      {@render line(`M${x} 72L${105 + i * 50} 116`, 440 + i * 74, blue)}
      {@render line(`M${105 + i * 50} 160L${x} 206`, 1450 + i * 74, teal)}
      <g class="grow" style:--delay={2050 + i * 95 + "ms"}>
        <rect
          x={x - 23}
          y="206"
          width="46"
          height="42"
          rx="8"
          fill="var(--tint)"
          stroke={teal}
        />
        <text {x} y="233" class="teal">{i + 1}</text>
      </g>
    {/each}
    <rect
      x="72"
      y="116"
      width="416"
      height="44"
      rx="8"
      fill="var(--plot-sky)"
    />
    <text x="280" y="144" class="blue">Projector · One summary per view</text>
    <text class="teal" x="280" y="282">Eight soft tokens for one query</text>
  {:else if language && frame === 3}
    <text x="23" y="26" class="start blue">Prompt excerpt · {machine}</text>
    <g class="enter" style:--delay="120ms">
      <rect
        x="15"
        y="42"
        width="530"
        height="43"
        rx="6"
        fill="var(--plot-sky)"
      />
      <text x="28" y="69" class="start">
        One row per machine-day. Age is measured in years.
      </text>
      {@render token(487, 51, 4, blue, 440)}
    </g>
    {#each ["age_years", "mean_vibration", "error_count"] as name, i}
      {@const y = 110 + i * 33}
      <g class="enter" style:--delay={620 + i * 220 + "ms"}>
        <text x="28" {y} class="start">{name}</text>
        <text x="245" {y} class="small">Numerical</text>
        <text x="361" {y} class="teal">{features[[0, 4, 5][i]]}</text>
        {@render token(487, y - 18, 4, blue, 825 + i * 240)}
      </g>
    {/each}
    <g class="enter" style:--delay="1440ms">
      <rect x="15" y="195" width="530" height="63" rx="6" fill="var(--tint)" />
      <text x="28" y="232" class="start teal">Failure in 24 hours?</text>
    </g>
    {#each Array(8) as _, i}
      <g class="arrive" style:--delay={1770 + i * 110 + "ms"}>
        <rect
          x={221 + i * 39}
          y="208"
          width="34"
          height="36"
          rx="5"
          fill={teal}
        />
        <text x={238 + i * 39} y="232" fill="var(--bg)">{i + 1}</text>
      </g>
    {/each}
    <text x="126" y="291" class="blue">Shared tokens</text>
    <text x="381" y="291" class="teal">Query tokens</text>
  {:else if language && frame === 4}
    <text x="114" y="28" class="blue">Earlier outcomes</text>
    <text x="388" y="28" class="teal">Answer options for {machine}</text>
    {#each Array(100) as _, i}
      {@const yes = i === 1 || i === 98}
      <circle
        class="grow"
        style:--delay={i * 11 + "ms"}
        cx={29 + (i % 10) * 19}
        cy={72 + Math.floor(i / 10) * 19}
        r="7"
        fill={yes ? "var(--alt)" : blue}
        opacity={yes ? 1 : 0.67}
      />
    {/each}
    {#each ["No failure", "Failure"] as outcome, i}
      {@const y = 102 + i * 110}
      {@const color = i ? "var(--alt)" : blue}
      {@render line(`M223 ${y}H274`, 1230 + i * 500, color, true)}
      <g class="enter" style:--delay={1690 + i * 500 + "ms"}>
        <rect
          x="280"
          y={y - 40}
          width="258"
          height="80"
          rx="8"
          fill={i ? "var(--warm)" : "var(--plot-sky)"}
        />
        <circle cx="319" cy={y} r="23" fill={color} />
        <text x="319" y={y + 8} class="large" fill="var(--bg)">
          {i ? "B" : "A"}
        </text>
        <text x="363" y={y - 5} class="start" font-weight="600">
          {outcome}
        </text>
        <text x="363" y={y + 19} class="start small">
          {i ? 2 : 98} past cases
        </text>
      </g>
    {/each}
    <text x="280" y="291" class="small">
      Each dot represents one machine on 17 April.
    </text>
  {:else}
    <text x="280" y="28" class="teal">
      {machine} · {language ? "Language model" : "Row classifier"}
    </text>
    <text x="96" y="75" class="blue">Raw scores</text>
    <text x="462" y="75" class="teal">Probabilities</text>
    {#each ["No", "Yes"] as label, i}
      {@const y = 121 + 90 * i}
      <g class="enter" style:--delay={i * 220 + "ms"}>
        <rect
          x="16"
          y={y - 29}
          width="160"
          height="58"
          rx="8"
          fill="var(--plot-sky)"
        />
        <text class="blue" x="96" y={y + 6}>
          {language ? (i ? "B · Yes" : "A · No") : label}
        </text>
      </g>
      {@render line(
        `M176 ${y}Q211 ${y} 226 ${144 + i * 44}`,
        490 + i * 220,
        blue,
        true,
      )}
      {@render line(
        `M334 ${144 + i * 44}Q349 ${y} 379 ${y}`,
        1580 + i * 220,
        teal,
        true,
      )}
      <g class="grow" style:--delay={2110 + i * 220 + "ms"}>
        <rect
          x="384"
          y={y - 29}
          width="160"
          height="58"
          rx="8"
          fill="var(--tint)"
        />
        <text class="teal" x="464" y={y + 6}>P({label})</text>
      </g>
    {/each}
    <g class="grow" style:--delay="1050ms">
      <circle cx="280" cy="166" r="55" fill="var(--ink)" />
      <text x="280" y="172" font-weight="600" fill="var(--bg)">Softmax</text>
    </g>
    <text x="280" y="288" class="teal arrive" style:--delay="2620ms">
      P(No) + P(Yes) = 1
    </text>
  {/if}
</svg>

<style>
  .start {
    text-anchor: start;
  }
  .end {
    text-anchor: end;
  }
  .small {
    fill: var(--mut);
    font-size: 0.92em;
  }
  .field {
    font-size: 1em;
  }
  .teal,
  .blue,
  .warm,
  .large {
    font-weight: 595;
  }
  .teal {
    fill: var(--accent);
  }
  .blue {
    fill: var(--plot-blue);
  }
  .large,
  .warm {
    font-size: 14px;
  }
  .warm {
    fill: var(--alt);
  }
  .unknown {
    fill: var(--warm);
    stroke: var(--alt);
    stroke-dasharray: 5 4;
  }
  .route,
  .signal,
  .plot {
    fill: none;
    stroke-width: 1.4;
    stroke-linecap: round;
  }
  .route {
    opacity: 0.4;
  }
  .signal {
    opacity: 0;
    stroke-width: 3;
  }
  @media (prefers-reduced-motion: no-preference) {
    .enter {
      animation: slide 0.58s ease-out var(--delay) both;
    }
    .grow {
      transform-origin: center;
      transform-box: fill-box;
      animation: grow 0.53s cubic-bezier(0.22, 0.8, 0.32, 1) var(--delay) both;
    }
    .arrive {
      animation: rise 0.45s ease-out var(--delay) both;
    }
    .join {
      animation: join 0.75s ease-in-out var(--delay) both;
    }
    .plot,
    .route {
      stroke-dasharray: 1;
      animation: draw 0.68s ease-out var(--delay) both;
    }
    .signal {
      stroke-dasharray: 0.15 1;
      animation: flow 0.85s ease-out var(--delay) both;
    }
    @keyframes draw {
      from {
        stroke-dashoffset: 1;
      }
      to {
        stroke-dashoffset: 0;
      }
    }
    @keyframes flow {
      from {
        stroke-dashoffset: 0.15;
        opacity: 0;
      }
      28%,
      74% {
        opacity: 1;
      }
      to {
        stroke-dashoffset: -1;
        opacity: 0;
      }
    }
    @keyframes join {
      from {
        transform: translate(var(--from), -75px);
      }
    }
    @keyframes slide {
      from {
        opacity: 0;
        transform: translateX(-24px);
      }
    }
    @keyframes rise {
      from {
        opacity: 0;
        transform: translateY(-28px);
      }
    }
    @keyframes grow {
      from {
        opacity: 0;
        transform: scale(0.24);
      }
    }
  }
</style>
