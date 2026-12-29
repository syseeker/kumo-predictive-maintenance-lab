<script>
  import {
    codeText,
    dayText,
    sensors,
    shortDate,
    tableNames,
    timeText,
  } from "./datasets.js";

  let {
    dataset,
    fleet,
    machine,
    firstDay,
    lastDay,
    signal = $bindable(),
    comparison = $bindable(),
  } = $props();
  const marks = ["var(--alt)", "var(--link)", "light-dark(#a64558,#ff95a4)"];
  let width = $state(800);
  let start = $derived(Math.max(0, firstDay));
  let length = $derived(Math.max(0, lastDay - start + 1));
  let values = $derived(
    Array.from(
      { length },
      (_, day) =>
        fleet.reduce(
          (total, id) => total + dataset.daily(id, start + day)[signal],
          0,
        ) / fleet.length,
    ),
  );
  let reference = $derived(
    machine && comparison
      ? Array.from(
          { length },
          (_, day) => dataset.daily(comparison, start + day)[signal],
        )
      : [],
  );
  let events = $derived(
    machine
      ? dataset.history.filter(
          ([hour, id]) =>
            id === machine && hour >= start * 24 && hour < (lastDay + 1) * 24,
        )
      : [],
  );
  let minimum = $derived(Math.min(...values, ...reference));
  let maximum = $derived(Math.max(...values, ...reference));
  let padding = $derived(Math.max(0.35, (maximum - minimum) * 0.1));
  let low = $derived(minimum - padding);
  let span = $derived(maximum - minimum + 2 * padding);
  let ticks = $derived(
    Math.min(length, Math.max(2, Math.min(7, Math.floor(width / 105)))),
  );
  const x = (index) =>
    45 + (width - 55) * (length === 1 ? 0.5 : index / (length - 1));
  const y = (value) => 117 - (107 * (value - low)) / span;
  const points = (series) =>
    series
      .map((value, index) => x(index).toFixed(2) + "," + y(value).toFixed(2))
      .join(" ");
</script>

<div class="guide paper">
  <div class="filters">
    <label>
      Signal
      <select aria-label="Sensor" bind:value={signal}>
        {#each sensors as name, index}
          <option value={index}>{name}</option>
        {/each}
      </select>
    </label>
    {#if machine}
      <label>
        Compare daily readings
        <select aria-label="Compare daily readings" bind:value={comparison}>
          <option value={0}>No comparison</option>
          {#each dataset.ids as id}
            {#if id !== machine}
              <option value={id}>Machine {id}</option>
            {/if}
          {/each}
        </select>
      </label>
    {/if}
  </div>
  {#if length === 0}
    <div class="msg">
      <b>No readings in this interval</b>
      <p>Sensor readings start on 1 January 2015 at 06:00.</p>
    </div>
  {:else}
    <figure class="timeline" bind:clientWidth={width}>
      <div class="row">
        <b>{sensors[signal]} · Daily mean</b>
        <span class="sm">
          {machine ? "Machine " + machine : fleet.length + " machines"}
          {comparison ? "vs. " + comparison + " (dashed)" : ""}
          · {length}
          {length === 1 ? "day" : "days"}
        </span>
      </div>
      <svg
        viewBox={"0 0 " + width + " 161"}
        role="img"
        aria-label={"Daily " +
          sensors[signal].toLowerCase() +
          " from " +
          dayText(start) +
          " to " +
          dayText(lastDay)}
      >
        {#each [0, 1, 2, 3] as index}
          {@const value = low + (index * span) / 3}
          <line
            x1="45"
            x2={width - 10}
            y1={y(value)}
            y2={y(value)}
            stroke="var(--line)"
          />
          <text x="0" y={y(value) + 4} class="axis">{value.toFixed(1)}</text>
        {/each}
        {#each Array(ticks) as _, index}
          {@const day =
            ticks === 1 ? 0 : Math.round((index * (length - 1)) / (ticks - 1))}
          <text
            x={x(day)}
            y="153"
            class="axis"
            text-anchor={ticks === 1
              ? "middle"
              : !index
                ? "start"
                : index === ticks - 1
                  ? "end"
                  : "middle"}
          >
            {shortDate(start + day)}
          </text>
        {/each}
        {#each events as [hour, , kind, code]}
          <rect
            x={x(Math.floor(hour / 24) - start) - 2.1}
            y={121 + (kind - 2) * 6}
            width="4.2"
            height="5"
            rx="1"
            fill={marks[kind - 2]}
          >
            <title>
              {timeText(hour)} · {tableNames[kind]} · {codeText(kind, code)}
            </title>
          </rect>
        {/each}
        {#each [values, reference] as series, index}
          {@const color = index ? "var(--link)" : "var(--accent)"}
          {#if series.length === 1}
            <circle cx={x(0)} cy={y(series[0])} r="4" fill={color} />
          {:else if series.length}
            <polyline
              points={points(series)}
              fill="none"
              stroke={color}
              stroke-linejoin="round"
              stroke-width="1.85"
              stroke-dasharray={index ? "5 3" : "none"}
            />
          {/if}
        {/each}
      </svg>
      {#if machine}
        <div class="key">
          {#each marks as color, index}
            <span><i style:--mark={color}></i>{tableNames[index + 2]}</span>
          {/each}
          <span class="sm">Events for Machine {machine}</span>
        </div>
      {/if}
    </figure>
  {/if}
</div>
