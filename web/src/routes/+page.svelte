<script>
  import { onMount, tick } from "svelte";
  import { version as appVersion } from "../../package.json";
  import WhyKumo from "../lib/WhyKumo.svelte";
  import IntegrationMap from "../lib/IntegrationMap.svelte";
  import Datasets from "../lib/Datasets.svelte";
  import DeveloperResources from "../lib/DeveloperResources.svelte";
  import ModelCards from "../lib/ModelCards.svelte";
  import { initialStep } from "../lib/lessonSteps.js";
  import { lessons } from "../lib/lessons.js";
  import "@fontsource-variable/inter/index.css";
  import "@xyflow/svelte/base.css";
  import "./style.css";

  let { data } = $props();
  const tabs = {
    "why-kumo": "Why Kumo",
    "integration-map": "Integration Map",
    datasets: "Datasets",
    "developer-resources": "Developer resources",
    "model-cards": "Model cards & GPUs",
  };
  let screen = $state("why-kumo"),
    selected = $state(0),
    machine = $state(1),
    step = $state("decision");
  let historyOnly = $state(false);
  let datasets = $state.raw({});
  const source = $derived(historyOnly ? "history" : "overview");
  const overview = $derived(datasets[source]);
  let results = $state({}),
    pending = $state(null),
    main;
  const current = $derived(data.cases[machine - 1]);
  let dark = $state(true);
  const themeAction = $derived(
    dark ? "Switch to light theme" : "Switch to dark theme",
  );
  function switchTheme() {
    dark = !dark;
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("kumo-lab-theme", theme);
    } catch {
      // The theme still applies for this visit.
    }
  }

  async function loadDataset() {
    const key = source;
    if (datasets[key]) return;
    datasets = { ...datasets, [key]: "loading" };
    try {
      const response = await fetch("/api/" + key);
      if (!response.ok) throw new Error();
      const result = await response.json();
      datasets = { ...datasets, [key]: result };
    } catch {
      datasets = { ...datasets, [key]: null };
    }
  }

  function mapPath(index = selected, id = machine) {
    return "integration-map/" + lessons[index].id + "/" + id;
  }
  async function followLocation() {
    const [section, lesson, number, part] = location.hash.slice(1).split("/");
    const isHistory = section === "history";
    screen = isHistory
      ? "datasets"
      : Object.hasOwn(tabs, section)
        ? section
        : "why-kumo";
    historyOnly = isHistory;
    if (screen === "integration-map" || isHistory) {
      selected = Math.max(
        0,
        lessons.findIndex((item) => item.id === lesson),
      );
      machine =
        Number.isInteger(+number) &&
        +number >= 1 &&
        +number <= data.cases.length
          ? +number
          : 1;
      step = isHistory ? "records" : initialStep(part);
    }
    if (screen === "datasets") loadDataset();
    await tick();
    main?.focus({ preventScroll: true });
    if (section === "journey")
      document.getElementById("learning-journey")?.scrollIntoView();
    else window.scrollTo(0, 0);
  }
  function visit(path) {
    if (location.hash === "#" + path) followLocation();
    else location.hash = path;
  }
  onMount(() => {
    dark = document.documentElement.dataset.theme !== "light";
    followLocation();
    window.addEventListener("hashchange", followLocation);
    return () => window.removeEventListener("hashchange", followLocation);
  });

  async function predict() {
    if (pending || !data.connection.configured) return;
    const id = machine;
    pending = id;
    results[id] = null;
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ machine: id }),
      });
      const payload = await response.json();
      if (
        !response.ok ||
        payload.machine !== id ||
        !Number.isFinite(payload.score)
      ) {
        results[id] = {
          error: payload.message || "No usable prediction returned.",
        };
      } else results[id] = payload;
    } catch {
      results[id] = {
        error:
          "The service could not be reached. The recorded comparison is still available.",
      };
    } finally {
      pending = null;
    }
  }
</script>

<svelte:head>
  <title>{tabs[screen]} · Kumo Predictive Maintenance Lab</title>
  <meta
    name="description"
    content="Explore NVIDIA Kumo through seven predictive maintenance questions about the same simulated fleet."
  />
</svelte:head>
<div id="kumo-guide">
  <header class="kbar">
    <button
      class="logo"
      onclick={() => visit("why-kumo")}
      aria-label="Kumo learning lab home"
    >
      <svg width="23" height="24" viewBox="0 0 23 24" aria-hidden="true">
        <g stroke="var(--green)" stroke-width="1.4">
          <path d="M5 5L17 7 12 19Z" fill="none" /><rect
            x="1"
            y="1"
            width="8"
            height="8"
            rx="2"
            fill="var(--accent)"
          /><rect
            x="14"
            y="3"
            width="7"
            height="7"
            rx="1.5"
            fill="var(--edge)"
          /><rect
            x="8"
            y="15"
            width="8"
            height="8"
            rx="2"
            fill="var(--green)"
          />
        </g>
      </svg><span>
        NVIDIA Kumo Learning Lab<small> Predictive maintenance </small>
      </span>
    </button>
    <button
      class="theme"
      title={themeAction}
      aria-label={themeAction}
      onclick={switchTheme}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        stroke="currentColor"
        stroke-width="1.65"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        {#if dark}
          <circle cx="12" cy="12" r="4" /><path
            d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
          />
        {:else}
          <path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z" />
        {/if}
      </svg>
    </button>
    <span class="app-version" title="Kumo Predictive Maintenance Lab version">
      v{appVersion}
    </span>
  </header>
  <nav aria-label="Lab sections">
    {#each Object.entries(tabs) as [id, name], index}
      <button
        aria-current={screen === id ? "page" : undefined}
        onclick={() => visit(id === "integration-map" ? mapPath() : id)}
      >
        <span aria-hidden="true">{index + 1}</span>{name}
      </button>
    {/each}
  </nav>
  <main
    class="pad"
    data-screen={screen === "why-kumo" ? "home" : screen}
    tabindex="-1"
    bind:this={main}
  >
    {#if screen === "why-kumo"}
      <WhyKumo
        {machine}
        onAdapt={() => visit(mapPath() + "/adapt")}
        {selected}
        onLesson={(i) => visit(mapPath(i))}
      />
    {:else if screen === "integration-map"}
      {#key selected + "-" + machine}
        <IntegrationMap
          index={selected}
          {current}
          baseline={data.baseline}
          connection={data.connection}
          result={results[machine]}
          {pending}
          {predict}
          bind:step
          onLesson={(i, part) => visit(mapPath(i) + (part ? "/" + part : ""))}
          onJourney={() => visit("journey")}
          onHistory={() =>
            visit("history/" + lessons[selected].id + "/" + machine)}
        />
      {/key}
    {:else if screen === "datasets"}
      {#if overview === null}
        <p role="alert">
          The dataset could not be loaded. Check that the local server is
          running.
        </p>
        <div>
          <button class="secondary" onclick={loadDataset}>Try again</button>
        </div>
      {:else if overview && overview !== "loading"}
        {#key historyOnly ? machine : 0}
          <Datasets
            {overview}
            initialMachine={historyOnly ? machine : 0}
            caseHistory={historyOnly}
            onBack={() => visit(mapPath() + "/records")}
            onUse={(id) => visit(mapPath(selected, id))}
          />
        {/key}
      {:else}
        <p role="status">Loading the five Microsoft tables…</p>
      {/if}
    {:else if screen === "model-cards"}
      <ModelCards />
    {:else}
      <DeveloperResources onRun={() => visit(mapPath(0) + "/comparison")} />
    {/if}
  </main>
</div>
