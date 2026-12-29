<script>
  import { signalScenes } from "./signals.js";

  let { id, current, frame } = $props();
  const anomaly = $derived(id === "anomaly");
  const scene = $derived(signalScenes(id, current)[frame]);
  const names = ["Voltage", "Rotation", "Pressure", "Vibration"];
  const day = $derived(current.vibration.slice(0, 24));
  const patches = [0, 1, 2];
  const times = ["07:00 – 14:00", "15:00 – 22:00", "23:00 – 06:00"];
  const hour = (index) => `${String((7 + index) % 24).padStart(2, "0")}:00`;

  function scaled(values) {
    const low = Math.min(...values);
    const range = Math.max(...values) - low;
    return values.map((v) => (v - low) / (range || 1));
  }

  const vibration = $derived(scaled(day));
  const patch = (i) => vibration.slice(i * 8, i * 8 + 8);
  const points = (values, x, y, width, height) =>
    values
      .map(
        (v, i) =>
          `${x + (i * width) / (values.length - 1)},${y + height * (1 - v)}`,
      )
      .join(" ");

  // Teaching examples only. No scores, hidden states or predictions come from a model.
  // Anchor the exercise at the machine's actual 06:00 readings. Only the
  // reconstruction is invented, with fixed gaps for the worked arithmetic.
  const exampleErrors = $derived.by(() => {
    if (!anomaly) return [];
    return [0.1, 0.2, 0.4, 0.1].map((gap, index) => {
      const observed = scaled(current.sensors.map((row) => row[index])).at(-1);
      return [observed, observed + (observed > 0.5 ? -gap : gap)];
    });
  });
  const exampleScores = [
    34, 47, 57, 42, 38, 71, 48, 54, 45, 58, 79, 68, 94, 78, 86, 73, 131, 89, 64,
    77,
  ];
  const noise = [0.84, 0.12, 0.57, 0.03, 0.97, 0.34, 0.88, 0.25, 0.56, 0.96];
  const exampleFill = [
    0.36, 0.52, 0.46, 0.43, 0.55, 0.49, 0.62, 0.57, 0.64, 0.52,
  ];
  const exampleMatch = $derived(
    vibration.map((value, i) => 0.8 * value + 0.2 * noise[i % noise.length]),
  );
</script>

{#snippet trace(values, x, y, width, height, delay = 0, color = "var(--teal)")}
  <polyline
    points={points(values, x, y, width, height)}
    class="draw"
    pathLength="1"
    stroke={color}
    style="animation-delay: {delay}s"
  />
{/snippet}

{#snippet dots(values, x, y, width, height, delay)}
  {#each values as value, i}
    <circle
      cx={x + (i * width) / (values.length - 1)}
      cy={y + height * (1 - value)}
      r="4.5"
      class="dot appear"
      style="animation-delay: {delay + i * 0.04}s"
    />
  {/each}
{/snippet}

{#snippet timeline(x, y, width)}
  {#each [0, 6, 12, 18, 23] as index}
    <text x={x + (width * index) / 23} {y} class="muted">{hour(index)}</text>
  {/each}
{/snippet}

{#snippet patchChart(i, y, delay = 0)}
  {@const x = 106 + 174 * i}
  {@const start = delay + i * 0.15}
  <rect
    x={x - 77}
    {y}
    width="154"
    height="80"
    rx="6"
    fill="var(--mint)"
    class="appear"
    style="animation-delay: {start}s"
  />
  {@render trace(patch(i), x - 63, y + 14, 126, 52, start)}
  {@render dots(patch(i), x - 63, y + 14, 126, 52, 0.35 + start)}
{/snippet}

{#snippet down(x, y, length, delay)}
  <path
    d={`M${x} ${y}v${length}m-5 -5l5 5 5 -5`}
    pathLength="1"
    class="draw arrow"
    style="animation-delay: {delay}s"
  />
{/snippet}

<svg
  viewBox="0 0 560 310"
  role="img"
  aria-label={`${scene.title}. ${scene.apply}`}
>
  {#if anomaly && frame === 0}
    <text x="22" y="27" class="start strong">
      Machine {current.id} · Last 24 hours
    </text>
    <text x="540" y="27" class="end strong blue">19 April · 06:00</text>
    <rect
      x="448"
      y="43"
      width="93"
      height="207"
      rx="6"
      fill="var(--sky)"
      class="appear"
      style="animation-delay:1.55s"
    />
    {#each names as name, i}
      {@const row = current.sensors.slice(-24).map((r) => r[i])}
      {@const levels = scaled(row)}
      {@const y = 53 + 52 * i}
      <text x="22" y={y + 22} class="start strong">{name}</text>
      <path d={`M131 ${y + 17}H454`} class="guide" />
      {@render trace(levels, 131, y, 322, 34, i * 0.2)}
      <g class="appear" style="animation-delay:{1.65 + i * 0.18}s">
        <circle cx="453" cy={y + 34 * (1 - levels[23])} r="5" class="dot" />
        <text x="496" y={y + 23} class="strong blue">{row[23].toFixed(2)}</text>
      </g>
    {/each}
    {@render timeline(131, 276, 322)}
    <text x="280" y="301" class="muted">Each sensor uses its own scale.</text>
  {:else if anomaly && frame === 1}
    {@const history = current.sensors.map((r) => r[3])}
    {@const position = scaled(history).at(-1)}
    {@const x = 47 + position * 466}
    <text x="25" y="26" class="start strong">Four sensors</text>
    <text x="535" y="26" class="end muted">
      36 empty slots padded with zeros
    </text>
    {#each Array(40) as _, i}
      <rect
        x={25 + 12.8 * i}
        y="41"
        width="10"
        height="29"
        rx="3"
        fill={i < 4 ? "var(--teal)" : "var(--line)"}
        class="rise"
        style="animation-delay:{0.018 * i}s"
      />
    {/each}
    <text x="25" y="108" class="start strong">Vibration · 100 hours</text>
    <text x="535" y="108" class="end strong blue">
      {day[23].toFixed(2)} → {position.toFixed(2)}
    </text>
    <path d="M47 143H513" class="guide" stroke-width="8" />
    <path
      d={`M47 143H${x}`}
      pathLength="1"
      class="draw"
      stroke="var(--teal)"
      style="animation-delay:0.9s;stroke-width:8"
    />
    <circle
      cx={x}
      cy="143"
      r="9"
      stroke="var(--bg)"
      stroke-width="3"
      fill="var(--blue)"
      class="appear"
      style="animation-delay:1.94s"
    />
    <text x="25" y="178" class="start muted">
      0 · Low {Math.min(...history).toFixed(2)}
    </text>
    <text x="535" y="178" class="end muted">
      High {Math.max(...history).toFixed(2)} · 1
    </text>
    <text x="25" y="220" class="start strong">One window</text>
    <text x="535" y="220" class="end muted">10 blocks × 10 hours</text>
    {#each Array(10) as _, i}
      <g class="appear" style="animation-delay: {2.1 + 0.09 * i}s">
        <rect
          x={25 + 51.5 * i}
          y="235"
          width="47"
          height="36"
          rx="6"
          fill="var(--mint)"
        />
        {#each Array(10) as _, j}
          <path
            d={`M${30.5 + 51.5 * i + j * 4} 245v16`}
            stroke="var(--teal)"
            stroke-width="2"
          />
        {/each}
      </g>
    {/each}
    <text x="25" y="297" class="start muted">15 April · 03:00</text>
    <text x="535" y="297" class="end muted">19 April · 06:00</text>
  {:else if anomaly && frame === 2}
    <text x="24" y="27" class="start strong">Vibration · Last 24 hours</text>
    <text x="536" y="27" class="end amber">All sensors masked together</text>
    {#each [0, 1] as pass}
      {@const y = 65 + 108 * pass}
      <text x="24" y={y - 10} class="start strong">Pass {pass + 1}</text>
      <rect x="28" {y} width="504" height="75" rx="6" fill="var(--mint)" />
      {@render trace(vibration, 38.5, y + 11, 483, 53, pass * 0.45)}
      {#each pass === 0 ? [[4, 10]] : [[0, 4], [14, 10]] as [start, count]}
        {@const left = 28 + 21 * start}
        <g class="reveal" style="animation-delay:{pass === 0 ? 1.2 : 2.15}s">
          <rect
            x={left}
            {y}
            width={21 * count}
            height="75"
            rx="6"
            fill="var(--sand)"
            stroke="var(--amber)"
            stroke-dasharray="5 4"
          />
          <text x={left + 10.5 * count} y={y + 44} class="strong amber">
            {count === 10 ? "Hidden · 10 hours" : "Hidden"}
          </text>
        </g>
      {/each}
    {/each}
    {#each [0, 4, 13, 14, 23] as i}
      {@const x = 38.5 + 21 * i}
      <path d={`M${x} 251v7`} stroke="#73899c" />
      <text x={x + (i === 13 ? -20 : i === 14 ? 20 : 0)} y="281" class="muted">
        {hour(i)}
      </text>
    {/each}
  {:else if anomaly && frame === 3}
    <text x="24" y="28" class="start strong teal">Recorded vibration</text>
    <text x="536" y="28" class="end strong blue">
      Illustrative reconstruction
    </text>
    <rect x="112" y="45" width="210" height="130" rx="6" fill="var(--sky)" />
    {@render trace(vibration.slice(0, 4), 38.5, 57, 63, 104)}
    {@render trace(vibration.slice(14), 332.5, 57, 189, 104)}
    {#each [noise, noise.map((v, i) => (v + exampleFill[i]) / 2), exampleFill] as fill, i}
      <polyline
        points={points(
          [vibration[3], ...fill, vibration[14]],
          101.5,
          57,
          231,
          104,
        )}
        class={i === 2 ? "line appear" : "line denoise"}
        stroke="var(--blue)"
        style="animation-delay:{0.45 + i * 0.8}s"
      />
    {/each}
    <text x="217" y="199" class="strong blue">11:00 – 20:00</text>
    <text x="26" y="237" class="start strong">15 samples</text>
    <text x="535" y="237" class="end muted">
      Sorted for one sensor at one hour
    </text>
    {#each Array(15) as _, i}
      <circle
        cx={42 + i * 34}
        cy="261"
        r={i === 7 ? 10 : 7}
        fill={i === 7 ? "var(--amber)" : "var(--blue)"}
        class="appear"
        style="animation-delay: {2.3 + i * 0.055}s"
      />
    {/each}
    <text
      x="280"
      y="296"
      class="amber strong appear"
      style="animation-delay:3.1s"
    >
      8th value · Median
    </text>
  {:else if anomaly && frame === 4}
    <text x="25" y="28" class="start strong">
      Machine {current.id} · 06:00 on a 0 to 1 scale
    </text>
    <circle cx="35" cy="59" r="6" fill="var(--teal)" />
    <text x="50" y="65" class="start teal">Observed</text>
    <circle cx="181" cy="59" r="6" fill="var(--blue)" />
    <text x="196" y="65" class="start blue">Example reconstruction</text>
    <text x="535" y="65" class="end strong amber">Gap</text>
    {#each exampleErrors as [actual, estimate], i}
      {@const y = 100 + i * 39}
      {@const x = 139 + actual * 310}
      {@const end = 139 + estimate * 310}
      <text x="25" y={y + 6} class="start">{names[i]}</text>
      <path d={`M139 ${y}H449`} class="guide" stroke-width="3" />
      <path
        d={`M${x} ${y}H${end}`}
        pathLength="1"
        class="draw"
        stroke="var(--amber)"
        style="animation-delay:{0.25 + i * 0.34}s;stroke-width:5"
      />
      <circle cx={x} cy={y} r="7" fill="var(--teal)" />
      <g class="appear" style="animation-delay: {1.15 + i * 0.34}s">
        <circle cx={end} cy={y} r="7" fill="var(--blue)" />
        <text x="535" y={y + 6} class="end strong amber">
          {Math.abs(actual - estimate).toFixed(2)}
        </text>
      </g>
    {/each}
    <g class="appear" style="animation-delay:2.5s">
      <rect x="23" y="249" width="514" height="46" rx="6" fill="var(--sand)" />
      <text x="280" y="279" class="strong amber">
        Mean absolute error = 0.80 ÷ 4 = 0.20
      </text>
    </g>
  {:else if anomaly}
    <text x="25" y="28" class="start strong">Illustrative scores</text>
    <rect
      x="225"
      y="12"
      width="23"
      height="18"
      rx="3"
      fill="var(--mint)"
      stroke="var(--teal)"
    />
    <text x="257" y="27" class="start teal">Local range</text>
    <path
      d="M382 21h24"
      stroke="var(--blue)"
      stroke-width="2.5"
      stroke-dasharray="5 3"
    />
    <text x="414" y="27" class="start blue">95th percentile</text>
    <g class="reveal" style="animation-delay:0.78s">
      <path
        d="M31 161 H280 V115 H529 V166 H280 V196 H31Z"
        fill="var(--mint)"
        stroke="var(--teal)"
        stroke-width="1.5"
      />
      <path
        d="M31 129.15H529"
        stroke="var(--blue)"
        stroke-width="2.5"
        stroke-dasharray="6 5"
      />
    </g>
    <path d="M30 51V225H531" class="guide" stroke-width="2" />
    <polyline
      points={exampleScores
        .map((v, i) => `${42.5 + i * 25},${225 - v}`)
        .join(" ")}
      stroke="var(--ink)"
      pathLength="1"
      class="draw"
    />
    {#each [5, 16] as i, j}
      {@const x = 42.5 + i * 25}
      {@const y = 225 - exampleScores[i]}
      <g class="appear" style="animation-delay: {1.9 + j * 0.6}s">
        <circle
          cx={x}
          cy={y}
          r="7"
          fill={j ? "var(--amber)" : "var(--ink)"}
          stroke="var(--bg)"
          stroke-width="2"
        />
        <path
          d={`M${x} ${y - 8}V82`}
          stroke="var(--mut)"
          stroke-dasharray="4 3"
        />
        <text {x} y="71" class:amber={j === 1} class="strong">Flag {j}</text>
      </g>
    {/each}
    <text x="280" y="251" class="muted">Earlier hours → Later hours</text>
    <text
      x="280"
      y="289"
      class="strong amber appear"
      style="animation-delay:2.8s"
    >
      Outside the local range and above the percentile
    </text>
  {:else if frame === 0}
    <text x="24" y="27" class="start strong">
      Machine {current.id} · 512 known hours
    </text>
    <text x="536" y="27" class="end strong teal">Last 24 hours</text>
    <rect x="24" y="42" width="512" height="23" rx="4" fill="var(--line)" />
    <path
      d="M24 53.5H512"
      stroke="#a4b7c7"
      class="draw"
      pathLength="1"
      style="stroke-width:23;stroke-linecap:butt"
    />
    <rect
      x="512"
      y="42"
      width="24"
      height="23"
      rx="3"
      fill="var(--teal)"
      class="appear"
      style="animation-delay:0.75s"
    />
    <path
      d="M512 69L24 112H536V69Z"
      fill="var(--mint)"
      class="appear"
      style="animation-delay:0.95s"
    />
    <path
      d="M512 69L24 112M536 69V112"
      pathLength="1"
      class="draw arrow"
      style="animation-delay:0.95s"
    />
    <rect x="24" y="112" width="512" height="104" rx="6" fill="var(--mint)" />
    {@render trace(vibration, 38.5, 124, 483, 80, 1.25)}
    {@render dots(vibration, 38.5, 124, 483, 80, 1.6)}
    {@render timeline(38.5, 239, 483)}
    {#each day as _, i}
      <rect
        x={31 + i * 21}
        y="253"
        width="15"
        height="14"
        rx="3"
        class="rise"
        fill="var(--teal)"
        style="animation-delay:{2.15 + i * 0.04}s"
      />
    {/each}
    <text x="280" y="295" class="strong teal">
      Input mask · All readings available
    </text>
  {:else if frame === 1}
    <text x="24" y="28" class="start strong">512 readings ÷ 8</text>
    <text x="536" y="28" class="end strong blue">64 patches</text>
    {#each Array(64) as _, i}
      <rect
        x={25 + i * 8}
        y="45"
        width="6"
        height="29"
        rx="2"
        class="rise"
        fill={i < 61 ? "#acbfce" : "var(--blue)"}
        style="animation-delay: {i * 0.013}s"
      />
    {/each}
    {#each patches as i}
      {@const x = 106 + 174 * i}
      <path
        d={`M${516 + i * 8} 80 C${516 + i * 8} 110 ${x} 96 ${x} 136`}
        pathLength="1"
        class="draw arrow"
        style="animation-delay:{0.95 + i * 0.14}s"
      />
      <g class="appear" style="animation-delay:{1.5 + i * 0.17}s">
        <text {x} y="162" class="strong blue">Patch {62 + i}</text>
        <text {x} y="287" class="muted">{times[i]}</text>
      </g>
      {@render patchChart(i, 177, 1.45)}
    {/each}
  {:else if frame === 2}
    <text x="280" y="26" class="strong">
      <tspan class="teal">Patch values</tspan> +
      <tspan class="blue">Position</tspan>
    </text>
    {#each patches as i}
      {@const x = 106 + 174 * i}
      {@render patchChart(i, 45)}
      {@render down(x, 131, 20, 0.8 + i * 0.1)}
      <g class="appear" style="animation-delay:{1.1 + i * 0.14}s">
        {#each Array(6) as _, j}
          <rect
            x={x - 74 + 10 * j}
            y="165"
            width="8"
            height="29"
            rx="2"
            fill="var(--teal)"
            opacity={0.35 + ((j * 3 + i) % 7) / 11}
          />
          <rect
            x={x + 16 + 10 * j}
            y="165"
            width="8"
            height="29"
            rx="2"
            fill="var(--blue)"
            opacity={0.35 + ((j * 4 + i * 2) % 7) / 11}
          />
        {/each}
        <text {x} y="185" class="strong">+</text>
      </g>
      {@render down(x, 205, 20, 1.55 + i * 0.1)}
      {#each Array(6) as _, j}
        <rect
          x={x - 58 + 20 * j}
          y="237"
          width="16"
          height="29"
          rx="2"
          fill="var(--blue)"
          fill-opacity={0.31 + ((j * 4 + i * 3) % 11) / 15}
          class="rise"
          style="animation-delay: {2.0 + i * 0.24 + j * 0.045}s"
        />
      {/each}
      <text {x} y="293" class="strong blue">Embedding {62 + i}</text>
    {/each}
  {:else if frame === 3}
    {#each patches as i}
      {@const x = 106 + 174 * i}
      <text {x} y="28" class="strong teal">Patch {62 + i}</text>
      {@render patchChart(i, 42)}
      <path
        d={`M${x} 127 C${x} 160 516 152 516 191`}
        pathLength="1"
        class="draw arrow"
        style="animation-delay:{0.9 + i * 0.28}s"
      />
      <circle
        cx={x}
        cy="127"
        r="4"
        fill="var(--blue)"
        class="appear"
        style="animation-delay:{0.9 + i * 0.28}s"
      />
    {/each}
    <text x="25" y="186" class="start strong blue">
      Self-attention across all 64 patches
    </text>
    <rect
      x="25"
      y="197"
      width="510"
      height="42"
      rx="6"
      fill="var(--sky)"
      class="reveal"
      style="animation-delay:1.62s"
    />
    {#each Array(64) as _, i}
      <rect
        x={41 + 7.5 * i}
        y="207"
        width="5"
        height="22"
        rx="2"
        fill={i === 63 ? "var(--teal)" : "var(--blue)"}
        class="rise"
        style="animation-delay:{1.77 + i * 0.017}s"
      />
    {/each}
    <g class="appear" style="animation-delay:2.77s">
      <path
        d="M516 235V278H473m5 -5l-5 5 5 5"
        stroke="var(--teal)"
        stroke-width="2.5"
        fill="none"
      />
      <text x="459" y="283" class="end strong teal">
        Patch 64 now includes earlier context
      </text>
    </g>
  {:else if frame === 4}
    <text x="24" y="26" class="start strong teal">
      Lab input · Vibration only
    </text>
    {#each patches as i}
      {@const x = 106 + 174 * i}
      {@render patchChart(i, 43)}
      <text {x} y="150" class="muted">{times[i]}</text>
      <path
        d={`M${x} 163v53m-6 -6l6 6 6 -6M${x - 6} 169l6 -6 6 6`}
        pathLength="1"
        class="draw arrow"
        style="animation-delay:{1.75 + i * 0.27}s"
      />
      <g class="appear" style="animation-delay:{0.92 + i * 0.15}s">
        <rect
          x={x - 77}
          y="226"
          width="154"
          height="42"
          rx="6"
          fill="var(--sky)"
          stroke="var(--blue)"
          stroke-dasharray="5 4"
        />
        <text {x} y="253" class="strong blue">Pressure</text>
      </g>
    {/each}
    <text x="280" y="295" class="strong blue">
      Optional · Compare sensors at the same time
    </text>
  {:else if frame === 5}
    <rect x="24" y="14" width="512" height="47" rx="6" fill="var(--sky)" />
    <text x="280" y="44" class="strong blue">
      Forecast head · 72 estimates in one pass
    </text>
    {@render down(280, 68, 21, 0.15)}
    {#each [0, 1, 2] as block}
      {@const y = 111 + 42 * block}
      <text
        x="24"
        y={y + 16}
        class={block ? "start muted" : "start strong teal"}
      >
        {1 + 24 * block} – {24 * (block + 1)}
      </text>
      {#each day as _, i}
        <rect
          x={111 + i * 17.7}
          {y}
          width="12.7"
          height="24"
          rx="3"
          fill={block === 0 ? "var(--mint)" : "var(--tone)"}
          stroke={block === 0 ? "var(--teal)" : "#b8c6d1"}
          class="rise"
          style="animation-delay:{0.56 + 0.035 * i}s"
        />
      {/each}
    {/each}
    <rect
      x="101"
      y="102"
      width="441"
      height="42"
      rx="8"
      stroke="var(--teal)"
      stroke-width="2.5"
      class="reveal"
      fill="none"
      style="animation-delay:1.75s"
    />
    <g class="appear" style="animation-delay:2.35s">
      <text x="280" y="255" class="strong teal">
        Keep the first 24 hourly slots
      </text>
      <text x="280" y="286">19 April · 07:00 → 20 April · 06:00</text>
    </g>
  {:else}
    <text x="24" y="27" class="start strong teal">Latest window</text>
    <text x="535" y="27" class="end strong blue">
      Illustrative archive search
    </text>
    <rect x="24" y="49" width="198" height="113" rx="6" fill="var(--mint)" />
    {@render trace(vibration, 36, 66, 174, 79)}
    <path
      d="M232 105H285m-6 -6l6 6 -6 6"
      class="draw arrow"
      pathLength="1"
      style="animation-delay:1s"
    />
    {#each [noise, exampleMatch, exampleFill] as series, i}
      {@const y = 46 + 42 * i}
      <rect
        x="298"
        {y}
        width="237"
        height="35"
        rx="6"
        fill={i === 1 ? "var(--sky)" : "var(--tone)"}
      />
      {@render trace(
        series,
        308,
        y + 6,
        118,
        23,
        0.17 * i,
        i === 1 ? "var(--blue)" : "#8c9fb0",
      )}
      <path d={`M439 ${y + 4}v27`} stroke="#8c9fb0" stroke-dasharray="4 3" />
      <text x="486" y={y + 24} class={i === 1 ? "blue" : "muted"}>
        Next day
      </text>
    {/each}
    <rect
      x="298"
      y="88"
      width="237"
      height="35"
      rx="6"
      fill="none"
      stroke="var(--blue)"
      stroke-width="2.5"
      class="reveal"
      style="animation-delay:1.55s"
    />
    {@render down(123, 171, 20, 1.17)}
    {@render down(486, 171, 20, 1.98)}
    <text x="123" y="217" class="strong teal">Direct forecast</text>
    <text x="418" y="217" class="strong blue">Matched continuations</text>
    <path
      d="M123 226L193 257M418 226L367 257"
      class="draw arrow"
      pathLength="1"
      style="animation-delay:2.33s"
    />
    <g class="appear" style="animation-delay:2.85s">
      <rect x="155" y="252" width="250" height="45" rx="6" fill="var(--sky)" />
      <text x="280" y="281" class="strong blue">Weighted forecast</text>
    </g>
  {/if}
</svg>

<style>
  svg {
    --teal: var(--accent);
    --mint: var(--tint);
    --blue: var(--plot-blue);
    --sky: var(--plot-sky);
    --amber: var(--alt);
    --sand: var(--warm);
  }
  .start {
    text-anchor: start;
  }
  .end {
    text-anchor: end;
  }
  .strong {
    font-weight: 600;
    font-size: 14px;
  }
  .muted {
    fill: var(--mut);
  }
  .teal {
    fill: var(--teal);
  }
  .blue {
    fill: var(--blue);
  }
  .amber {
    fill: var(--amber);
  }
  .guide {
    stroke: var(--line);
    fill: none;
    stroke-linecap: round;
  }
  .dot {
    fill: var(--teal);
    stroke: var(--bg);
    stroke-width: 1.7;
  }
  .draw,
  .line {
    stroke-width: 3;
    stroke-linejoin: round;
    stroke-linecap: round;
    fill: none;
  }
  .denoise {
    animation: sample 1.25s ease-in-out both;
  }
  .draw {
    stroke-dasharray: 1;
    animation: draw 1.1s ease-in-out both;
  }
  .arrow {
    stroke: var(--blue);
    stroke-width: 2.4;
    animation-duration: 0.75s;
  }
  .appear {
    animation: appear 0.45s ease-out both;
  }
  .rise,
  .reveal {
    transform-box: fill-box;
  }
  .rise {
    animation: rise 0.46s ease-out both;
    transform-origin: center bottom;
  }
  .reveal {
    animation: reveal 0.68s ease-in-out both;
    transform-origin: left center;
  }
  @keyframes sample {
    0%,
    100% {
      opacity: 0;
    }
    35%,
    65% {
      opacity: 1;
    }
  }
  @keyframes draw {
    from {
      stroke-dashoffset: 1;
    }
    to {
      stroke-dashoffset: 0;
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
  @keyframes rise {
    from {
      transform: scaleY(0);
    }
    to {
      transform: scaleY(1);
    }
  }
  @keyframes reveal {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    svg * {
      animation: none !important;
    }
    .denoise {
      display: none;
    }
  }
</style>
