<script>
  let { values, mean } = $props();
  const minimum = $derived(Math.min(...values) - 1);
  const maximum = $derived(Math.max(...values) + 1);
  const show = $derived(values.length === 48);
  const y = (value) => 57 - ((value - minimum) * 50) / (maximum - minimum);
  const points = (start, end) =>
    values
      .slice(start, end)
      .map(
        (value, i) =>
          3 + ((start + i) * 280) / (values.length - 1) + "," + y(value),
      )
      .join(" ");
</script>

<svg
  viewBox="0 0 286 64"
  preserveAspectRatio="none"
  role="img"
  aria-label={"Hourly vibration in the past day" +
    (show ? " and the next day" : "")}
>
  <path d="M3 8H283 M3 33H283 M3 58H283" stroke="var(--line)" />
  <polyline
    points={points(0, 24)}
    fill="none"
    stroke="var(--accent)"
    stroke-width="1.9"
    vector-effect="non-scaling-stroke"
    stroke-linejoin="round"
  />
  {#if show}
    <polyline
      points={points(23, 48)}
      fill="none"
      stroke="var(--link)"
      stroke-width="1.9"
      vector-effect="non-scaling-stroke"
      stroke-linejoin="round"
    />
    <path
      d={"M143 3V60 M143 " + y(mean) + "H283"}
      stroke="var(--alt)"
      stroke-width="1.45"
      stroke-dasharray="4 3"
    />
  {/if}
</svg>
