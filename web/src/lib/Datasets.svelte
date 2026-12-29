<script>
  import { tick, untrack } from "svelte";
  import DatasetTimeline from "./DatasetTimeline.svelte";
  import DatasetFieldGuide from "./DatasetFieldGuide.svelte";
  import {
    caseDate,
    codeText,
    dayIndex,
    dayText,
    firstDate,
    hourlyReader,
    indexDataset,
    numberText,
    pageSize,
    readingWindow,
    sensors,
    sortedRows,
    tableNames,
    timeText,
  } from "./datasets.js";

  let {
    overview,
    initialMachine = 0,
    caseHistory = false,
    onUse,
    onBack,
  } = $props();
  const descriptions = [
    "Every machine has a model and an age in years. Select a machine number to open its readings and event history.",
    "The source gives hourly averages. The chart summarizes each calendar day. The first and last days are partial.",
    "An error is a warning while a machine is operating. Several error codes can appear within the same hour.",
    "Each row records a component change. Some replacements are preventive. Records begin in June 2014.",
    "Each row records one component failure. More than one component can fail on the same machine at the same time.",
  ];
  const loadHours = untrack(() => hourlyReader(caseHistory));
  let dataset = $derived(indexDataset(overview, caseHistory));
  let section = $state(0);
  let model = $state(0);
  let machine = $state(untrack(() => (caseHistory ? initialMachine : 0)));
  let from = $state(untrack(() => (caseHistory ? "2015-04-01" : "")));
  let through = $state(untrack(() => (caseHistory ? caseDate : "")));
  let code = $state(0);
  let signal = $state(3);
  let comparison = $state(0);
  let hourly = $state(true);
  let precise = $state(false);
  let sort = $state(0);
  let direction = $state(1);
  let page = $state(0);
  let tablePicker;
  let heading;

  let machines = $derived(
    dataset.ids.filter((id) => !model || dataset.machines[id][0] === model),
  );
  let fleet = $derived(machine ? [machine] : machines);
  let isFleet = $derived(!section && !machine);
  let isProfile = $derived(!section && machine);
  let isReadings = $derived(section === 1);
  let firstDay = $derived(dayIndex(from || firstDate));
  let lastDay = $derived(dayIndex(through || dataset.lastDate));
  let dateError = $derived(
    firstDay > lastDay
      ? "The end date must be on or after the start date."
      : firstDay < dayIndex(firstDate) || lastDay > dataset.lastDay
        ? "Choose dates between " + firstDate + " and " + dataset.lastDate + "."
        : "",
  );
  let headers = $derived(
    isFleet
      ? [
          "Machine",
          "Model",
          "Age (years)",
          "Errors",
          "Replacements",
          "Failures",
        ]
      : isReadings
        ? [hourly ? "Recorded hour" : "Date", "Machine", ...sensors]
        : ["Time", "Machine", "Table", "Code", "Cross-check"],
  );

  let records = $derived.by(() => {
    if (isReadings || dateError) return [];
    if (isFleet) {
      const rows = fleet.map((id) => [
        id,
        ...dataset.machines[id],
        ...dataset.counts[id],
      ]);
      return sortedRows(rows, sort, direction);
    }
    const selected = new Set(fleet);
    const rows = dataset.history
      .filter(
        ([hour, id, kind, value]) =>
          selected.has(id) &&
          (!section || kind === section) &&
          (!code || code === value) &&
          hour >= firstDay * 24 &&
          hour < (lastDay + 1) * 24,
      )
      .map((event) => [...event, dataset.crossCheck(event)]);
    return sortedRows(rows, sort, direction);
  });
  let readings = $derived(
    readingWindow(dataset, fleet, firstDay, lastDay, hourly),
  );
  let count = $derived(isReadings ? readings.count : records.length);
  let pages = $derived(Math.max(1, Math.ceil(count / pageSize)));
  let start = $derived(page * pageSize);
  let visible = $derived.by(() => {
    if (isReadings) {
      const rows = readings.page(start, direction);
      if (hourly) return loadHours(rows);
      return rows.map(([day, id]) => [
        dayText(day),
        id,
        ...dataset.daily(id, day),
      ]);
    }
    const rows = records.slice(start, start + pageSize);
    return isFleet
      ? rows
      : rows.map(([hour, id, kind, value, match]) => [
          timeText(hour),
          id,
          tableNames[kind],
          codeText(kind, value),
          match,
        ]);
  });

  function resetSorting() {
    page = 0;
    sort = 0;
    direction = 1;
  }

  function selectMachine(id) {
    machine = id;
    page = 0;
    comparison = 0;
    if (section === 0) {
      resetSorting();
      if (!machine) from = through = "";
    }
  }

  function selectModel(value) {
    model = value;
    if (machine && model && dataset.machines[machine][0] !== model)
      selectMachine(0);
    comparison = 0;
    page = 0;
  }

  function selectTable(index) {
    section = index;
    code = 0;
    resetSorting();
    if (!section && !machine) from = through = "";
  }

  function reset() {
    selectTable(section);
    model = machine = comparison = 0;
    signal = 3;
    from = through = "";
    precise = false;
    hourly = true;
  }

  async function openProfile(id) {
    selectMachine(id);
    selectTable(0);
    await tick();
    tablePicker.scrollIntoView({ block: "start" });
    heading.focus({ preventScroll: true });
  }

  function sortBy(index) {
    direction = sort === index ? -direction : 1;
    sort = index;
    page = 0;
  }

  function jump(event) {
    const requested = Math.floor(event.currentTarget.valueAsNumber);
    page = Math.max(0, Math.min(pages - 1, (requested || 1) - 1));
    event.currentTarget.value = page + 1;
  }
</script>

<section class="smallintro stack">
  <div class="over">Datasets · Simulated equipment histories</div>
  <h1>Microsoft Predictive Maintenance</h1>
  <p class="mut">
    One machine number links five tables. Open a table to browse its records, or
    choose a machine to line up readings, warnings and repairs over time.
  </p>
</section>

{#if caseHistory}
  <div class="row">
    <span class="caption">
      Case history includes records through 19 April 2015 at 06:00. The last
      daily average covers seven hours.
    </span>
    <button class="textButton" onclick={() => onBack()}>
      Return to the map →
    </button>
  </div>
{/if}

<div
  class="types"
  role="group"
  aria-label="Source tables"
  bind:this={tablePicker}
>
  {#each tableNames as name, index}
    <button aria-pressed={section === index} onclick={() => selectTable(index)}>
      <strong>{numberText(dataset.totals[index])}</strong>{name}
    </button>
  {/each}
</div>

<div class="smallintro stack">
  <h2 tabindex="-1" bind:this={heading}>
    {#if isProfile}
      Machine {machine} · Model {dataset.machines[machine][0]} · {dataset
        .machines[machine][1]}
      {dataset.machines[machine][1] === 1 ? "year" : "years"}
    {:else}
      {tableNames[section]}
    {/if}
  </h2>
  <p class="mut">
    {isProfile
      ? "The chart shows daily readings. The events below it include earlier maintenance and keep simultaneous records separate."
      : descriptions[section]}
  </p>
</div>

<div class="filters">
  <label>
    Model
    <select
      aria-label="Model filter"
      value={model}
      onchange={(event) => selectModel(Number(event.currentTarget.value))}
    >
      <option value={0}>All models</option>
      {#each [1, 2, 3, 4] as value}
        <option {value}>Model {value}</option>
      {/each}
    </select>
  </label>
  <label>
    Machine
    <select
      aria-label="Filter machine"
      value={machine}
      onchange={(event) => selectMachine(Number(event.currentTarget.value))}
    >
      <option value={0}>All machines</option>
      {#each machines as id}
        <option value={id}>Machine {id}</option>
      {/each}
    </select>
  </label>
  {#if section >= 2}
    <label>
      {section === 2 ? "Error" : "Component"}
      <select
        aria-label="Code filter"
        bind:value={code}
        onchange={() => (page = 0)}
      >
        <option value={0}>All codes</option>
        {#each Array(section === 2 ? 5 : 4) as _, index}
          <option value={index + 1}>{codeText(section, index + 1)}</option>
        {/each}
      </select>
    </label>
  {/if}
  {#if !isFleet}
    <label>
      From
      <input
        type="date"
        min={firstDate}
        max={dataset.lastDate}
        bind:value={from}
        oninput={() => (page = 0)}
      />
    </label>
    <label>
      Through
      <input
        type="date"
        min={firstDate}
        max={dataset.lastDate}
        bind:value={through}
        oninput={() => (page = 0)}
      />
    </label>
  {/if}
  <button class="secondary" onclick={reset}>Reset</button>
</div>

{#if dateError}
  <div class="note" role="alert">{dateError}</div>
{:else}
  {#if machine}
    <div class="row">
      <button
        class="textButton"
        onclick={() => {
          selectTable(0);
          reset();
          tablePicker.scrollIntoView({ block: "start" });
        }}
      >
        ← All machines
      </button>
      {#if !caseHistory || machine !== initialMachine}
        <div class="datasetAction">
          <span>
            Follow this machine in the Integration Map. Each lesson starts with
            the records available on 19 April at 06:00.
          </span>
          <button class="go" onclick={() => onUse(machine)}>
            Use this machine →
          </button>
        </div>
      {/if}
    </div>
  {/if}
  {#if isProfile || isReadings}
    <DatasetTimeline
      {dataset}
      {fleet}
      {machine}
      {firstDay}
      {lastDay}
      bind:signal
      bind:comparison
    />
  {/if}
  {#if isReadings}
    <div class="row">
      <div class="seg" role="group" aria-label="Reading interval">
        {#each ["Daily averages", "Hourly records"] as name, index}
          <button
            aria-pressed={hourly === Boolean(index)}
            onclick={() => {
              hourly = Boolean(index);
              page = 0;
            }}
          >
            {name}
          </button>
        {/each}
      </div>
      <div class="reslinks">
        {#if hourly}
          <button class="textButton" onclick={() => (precise = !precise)}>
            {precise ? "Round values" : "Full precision"}
          </button>
        {/if}
        <button class="textButton" onclick={() => sortBy(0)}>
          {direction === 1 ? "Reverse order" : "Original order"}
        </button>
      </div>
    </div>
  {:else if isProfile}
    <h3>Event history</h3>
  {/if}

  <div class="stack">
    {#if !isReadings && count > 1}
      <div class="compact-sort">
        <label class="field">
          Sort by
          <select
            value={sort}
            onchange={(event) => sortBy(Number(event.currentTarget.value))}
          >
            {#each headers as label, index}
              <option value={index}>{label}</option>
            {/each}
          </select>
        </label>
        <button class="secondary" onclick={() => sortBy(sort)}>
          {direction === 1 ? "Ascending ↑" : "Descending ↓"}
        </button>
      </div>
    {/if}
    <div class="row">
      <span class="count" aria-live="polite">
        {count
          ? numberText(start + 1) +
            "–" +
            numberText(Math.min(count, start + pageSize)) +
            " of " +
            numberText(count)
          : "0"} records
      </span>
      {#if pages > 1}
        <div class="pager">
          <button
            class="secondary"
            aria-label="First page"
            disabled={!page}
            onclick={() => (page = 0)}
          >
            «
          </button>
          <button
            class="secondary"
            aria-label="Previous page"
            disabled={!page}
            onclick={() => page--}
          >
            ‹
          </button>
          <input
            type="number"
            min="1"
            max={pages}
            value={page + 1}
            aria-label="Page number"
            onchange={jump}
          />
          <span class="sm">of {numberText(pages)}</span>
          <button
            class="secondary"
            aria-label="Next page"
            disabled={page === pages - 1}
            onclick={() => page++}
          >
            ›
          </button>
          <button
            class="secondary"
            aria-label="Last page"
            disabled={page === pages - 1}
            onclick={() => (page = pages - 1)}
          >
            »
          </button>
        </div>
      {/if}
    </div>
    {#if !count}
      <div class="note">
        No records match these filters. Widen the date range or reset the
        filters.
      </div>
    {:else}
      {#await visible}
        <div class="caption" role="status">Reading the requested hours…</div>
      {:then rows}
        <table class="browse">
          <thead>
            <tr>
              {#each headers as label, index}
                <th
                  scope="col"
                  aria-sort={!isReadings && sort === index
                    ? direction === 1
                      ? "ascending"
                      : "descending"
                    : undefined}
                >
                  {#if isReadings}
                    {label}
                  {:else}
                    <button onclick={() => sortBy(index)}>
                      {label}
                      {#if sort === index}<span aria-hidden="true">
                          {direction === 1 ? "↑" : "↓"}
                        </span>{/if}
                    </button>
                  {/if}
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each rows as row}
              <tr>
                {#each row as value, index}
                  <td data-key={headers[index]}>
                    {#if index === (isFleet ? 0 : 1)}
                      <button
                        class="textButton"
                        onclick={() => openProfile(value)}
                      >
                        Machine {value}
                      </button>
                    {:else if isReadings && index >= 2}
                      <span title={String(value)}>
                        {hourly && precise ? value : Number(value).toFixed(2)}
                      </span>
                    {:else}
                      {value}
                    {/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      {:catch}
        <div class="note" role="alert">
          Cannot open the hourly records. The daily averages remain available.
        </div>
      {/await}
    {/if}
  </div>
  {#if !isFleet && !isReadings && section !== 2}
    <span class="sm">
      A match requires the same machine, component type and timestamp in the
      replacement and failure tables.
    </span>
  {/if}
{/if}

<DatasetFieldGuide {section} />

<style>
  .compact-sort {
    display: none;
  }
  @container kl (max-width: 695px) {
    .compact-sort {
      display: flex;
      align-items: end;
      gap: 10px;
    }
    .compact-sort label {
      flex: 1;
    }
  }
</style>
