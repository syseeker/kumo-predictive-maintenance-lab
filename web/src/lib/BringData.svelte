<script>
  import { untrack, onDestroy } from "svelte";
  let { lesson, capabilities } = $props();
  const kind = $derived(lesson.id);
  const url = $derived("/api/data/" + kind);
  const relational = $derived(kind === "relational");
  const language = $derived(kind === "tabular-language-predictor");
  const training = $derived(kind === "engine" || kind === "transaction");
  const format = $derived(relational ? "JSON" : "CSV");
  const instructions = $derived(
    {
      tabular:
        "Use 1–32 numeric features. End with target, labeled yes or no. Leave it blank on the one row to score.",
      relational:
        "Use one unlabeled case and past cases with linked tables. Match the structure and timestamp rules in the JSON example.",
      forecast:
        "Use timestamp and vibration for 512–4,096 consecutive hours. The last 512 readings predict the next 24.",
      anomaly:
        "Use timestamp, voltage, rotation, pressure and vibration for at least 100 consecutive hours from one machine.",
      transaction:
        "Group events by machine_id. Include timestamp, event_type and event_code. Ties stay together.",
      engine:
        "Use machine_id, model, timestamp, event_type and event_code. Failures are kept separate for labeling.",
      "tabular-language-predictor":
        "Use numeric features and a final target column with yes or no. Leave one target blank and explain the columns below.",
    }[kind],
  );
  const manual = $derived(
    training
      ? "docs/training.md"
      : language
        ? "docs/language.md"
        : relational
          ? "docs/relational.md"
          : kind === "tabular"
            ? "README.md"
            : "docs/time-series.md",
  );
  let mode = $state(
    untrack(() =>
      !capabilities.local && capabilities.hosted ? "hosted" : "local",
    ),
  );
  let text = $state(""),
    description = $state(""),
    filename = $state(""),
    status = $state(""),
    error = $state(""),
    preview = $state(null),
    result = $state(null),
    approve = $state(false);
  let picker;
  let sampleFile = $state(false);
  let outcome = $state(null);
  let checking = $state(false);
  let seconds = $state(0),
    timer;
  onDestroy(() => clearInterval(timer));
  function saveResult() {
    const download = document.createElement("a");
    const file = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
    );
    download.download = kind + "-" + result.request + ".json";
    download.href = file;
    download.click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
  }
  async function checkResult() {
    checking = true;
    error = "";
    try {
      const response = await fetch("/api/outcome?machine=1");
      if (!response.ok) throw new Error();
      outcome = await response.json();
    } catch {
      error = "Could not load Machine 1’s observed outcome.";
    } finally {
      checking = false;
    }
  }
  const busy = $derived(Boolean(status) || checking);
  function clear() {
    filename = "";
    sampleFile = false;
    text = "";
    description = "";
    preview = null;
    result = null;
    outcome = null;
    error = "";
    approve = false;
    if (picker) picker.value = "";
  }
  function select(value) {
    mode = value;
    approve = false;
    error = "";
    result = null;
    outcome = null;
  }
  async function send(action) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        text,
        description,
        engine: mode,
        authorizeHosted: action === "run" && mode === "hosted" && approve,
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data)
      throw new Error(data?.message || "Check the file format and size.");
    return data;
  }
  async function validate() {
    result = null;
    outcome = null;
    preview = null;
    approve = false;
    error = "";
    status = "Checking the file locally…";
    try {
      preview = (await send("validate")).summary;
    } catch (e) {
      error = e.message;
    } finally {
      status = "";
    }
  }
  async function load(file) {
    clear();
    seconds = 0;
    status = "Reading data…";
    try {
      if (file) {
        if (file.size > 350 * 1024)
          throw new Error("Choose a file up to 350 KiB.");
        text = new TextDecoder("utf-8", { fatal: true }).decode(
          await file.arrayBuffer(),
        );
        filename = file.name;
      } else {
        const response = await fetch(url);
        if (!response.ok)
          throw new Error("Could not load the Microsoft example.");
        const sample = await response.json();
        text = sample.text;
        description = sample.description;
        sampleFile = true;
        filename =
          "Microsoft · " +
          (training ? "Fleet history" : "Machine 1") +
          " · " +
          format;
      }
      if (!language || description) await validate();
    } catch (e) {
      error = e.message;
    } finally {
      status = "";
    }
  }
  async function run() {
    seconds = 0;
    const start = performance.now();
    timer = setInterval(
      () => (seconds = Math.floor((performance.now() - start) / 1000)),
      1000,
    );
    status = training
      ? "Submitting to the training runner…"
      : "Running " + lesson.fullName + "…";
    result = null;
    outcome = null;
    error = "";
    try {
      result = await send("run");
      seconds = (performance.now() - start) / 1000;
    } catch (e) {
      error = e.message;
    } finally {
      clearInterval(timer);
      status = "";
      approve = false;
    }
  }
</script>

<div class="workspace">
  <div class="file">
    <div class="actions">
      <strong>{format} input</strong>
      <a href={url + "?download"} download>Download example ↓</a>
    </div>
    <p>{instructions}</p>
    <input
      type="file"
      hidden
      accept={relational ? ".json" : ".csv"}
      bind:this={picker}
      aria-label="Upload data file"
      onchange={(event) => {
        const f = event.currentTarget.files[0];
        if (f) load(f);
      }}
    />
    {#if filename}
      <div class="actions">
        <b>{filename}</b><button
          class="textButton"
          disabled={busy}
          onclick={clear}
        >
          Clear file
        </button>
      </div>
    {:else}
      <div class="actions sources">
        <button
          class="secondary"
          disabled={busy}
          onclick={() => picker.click()}
        >
          Choose {format} file
        </button>
        <button class="textButton" disabled={busy} onclick={() => load(null)}>
          Use Microsoft example
        </button>
      </div>
    {/if}
    {#if language && filename}
      <label>
        What do the columns and “yes” mean?
        <textarea
          rows="3"
          maxlength="1500"
          disabled={busy}
          bind:value={description}
          oninput={() => {
            preview = null;
            result = null;
            outcome = null;
            error = "";
          }}></textarea>
      </label>
      {#if !preview}<button
          class="textButton"
          disabled={busy || !description.trim()}
          onclick={validate}
        >
          Check data
        </button>{/if}
    {/if}
    {#if preview}
      <div class="summary" role="status">
        <b>File checked</b>
        {#if preview.contextRows}
          <span>
            {preview.contextRows.toLocaleString("en-US")} labeled rows · {preview.positiveRows}
            positive · 1 to score
          </span>
          {#if sampleFile && language}
            <span>
              One morning of labels. Change the description and run again to
              test its effect on the same rows.
            </span>
          {/if}
          {#if relational}
            <span>
              {preview.relatedRows} linked records across {preview.relatedTables.join(
                ", ",
              )}
            </span>
          {:else}<span>
              Score line {preview.queryLine} using {preview.columns.length} features
            </span>{/if}
        {:else if training}
          <span>
            {preview.rows} records · {preview.machines} machines · {kind ===
            "transaction"
              ? preview.timeGroups + " time groups"
              : preview.failureRows + " failures"}
          </span>
        {:else}
          <span>
            {preview.inputRows} hours · {preview.start} to {preview.end}
          </span>
        {/if}
      </div>
    {/if}
  </div>
  <div class="execute">
    <div class="actions">
      <strong>{training ? "Training job" : "Run model"}</strong>
      {#if relational || kind === "tabular"}
        <div class="modes" role="group" aria-label="Execution location">
          {#each ["local", "hosted"] as item}
            <button
              aria-pressed={mode === item}
              disabled={busy}
              onclick={() => select(item)}
            >
              {item === "local" ? "Local" : "Hosted"}
            </button>
          {/each}
        </div>
      {/if}
    </div>
    {#if !capabilities[mode]}
      <p>
        {mode === "hosted"
          ? "Set the model’s server credential to enable hosted predictions."
          : training
            ? "Connect a training runner to submit jobs. You can check a file here first."
            : "Install the runtime and model weights to run on this server."} See
        <code>{manual}</code>.
      </p>
    {:else if mode === "hosted"}
      <p>
        Validation stays on this server. A run sends the model inputs to {capabilities.custom
          ? "your configured service"
          : "NVIDIA’s hosted service"}. Charges may apply.
      </p>
      {#if preview}<label class="approve">
          <input type="checkbox" disabled={busy} bind:checked={approve} /> I authorize
          sending these records for this run.
        </label>{/if}
    {:else}
      <p>
        {training
          ? "Submit the checked records to the configured training runner. A job identifier confirms submission."
          : "The lab checks your file in memory and runs the downloaded model on this server."}
        {#if kind === "anomaly"}
          Scoring 100 hours can take over a minute.{:else if language}
          Large tables can take several minutes on a CPU.{/if}
      </p>
    {/if}
    {#if capabilities[mode]}
      <button
        class="go"
        disabled={busy || !preview || (mode === "hosted" && !approve)}
        onclick={run}
      >
        {training ? "Submit training job" : "Run " + lesson.fullName}
      </button>
    {/if}
    {#if status}<p class="running" role="status">
        {status}
        {#if seconds > 0 && preview}<span aria-hidden="true">{seconds} s</span> ·
          Keep this step open for the result.{/if}
      </p>{/if}
    {#if error}<p class="status-error" role="alert">{error}</p>{/if}
    {#if result}
      <section class="result" aria-label="Execution result" aria-live="polite">
        <div class="over">
          {result.engine === "local" ? "Local" : "Hosted"} · {result.model ??
            "Training"}
        </div>
        {#if result.jobId}
          <strong>Job submitted · {result.jobId}</strong>
        {:else if result.score != null}
          <strong>
            {sampleFile
              ? "Failure within 24 hours"
              : "Score for “" + result.summary.positiveClass + "”"} · {result.score.toPrecision(
              5,
            )}
          </strong>
          <span>
            Higher scores favor “{result.summary.positiveClass}”. Check
            calibration before interpreting a score as a probability.
          </span>
          {#if result.checkpoint}<span>
              {result.checkpoint} · structured-data-models {result.version}
            </span>{/if}
        {:else if result.result}
          {@const rows = result.result}
          <strong>
            {kind === "forecast"
              ? "24 hourly estimates"
              : rows.filter((r) => r.flagged).length +
                " flagged hours out of " +
                rows.length}
          </strong>
          <div class="results-table">
            <table>
              <thead>
                <tr>
                  <th>Hour</th><th>
                    {kind === "forecast" ? "Forecast" : "Anomaly score"}
                  </th>
                </tr>
              </thead><tbody>
                {#each rows as row}<tr>
                    <td>{row.timestamp}</td><td>
                      {(row.forecast ?? row.score).toFixed(4)}
                      {row.flagged ? "· Flagged" : ""}
                    </td>
                  </tr>{/each}
              </tbody>
            </table>
          </div>
        {/if}
        {#if sampleFile && !training}
          {#if kind === "anomaly"}
            <span>
              These flags identify unusual readings. The simulation has no
              confirmed anomaly labels.
            </span>
          {:else if !outcome}
            <button class="textButton" disabled={busy} onclick={checkResult}>
              Check against Machine 1’s next 24 hours →
            </button>
          {:else if kind === "forecast"}
            {@const future = outcome.values.slice(-24)}
            {@const miss =
              result.result.reduce(
                (sum, row, i) => sum + Math.abs(row.forecast - future[i]),
                0,
              ) / future.length}
            <b>
              Mean absolute error · Kumo {miss.toFixed(2)} · Previous day’s average
              {outcome.miss.toFixed(2)}
            </b>
            <span>
              Lower is better. This comparison covers one machine for one day.
            </span>
          {:else}
            <b>
              {outcome.failures.length
                ? "A component failed within 24 hours."
                : "No component failed within 24 hours."}
            </b>
            <span>
              One outcome can check this case. To measure accuracy, test many
              later days.
            </span>
          {/if}
        {/if}
        <div class="actions">
          <span>Completed in {seconds.toFixed(1)} s</span>
          <button class="textButton" onclick={saveResult}>
            Download result ↓
          </button>
        </div>
        <small>Lab run {result.request}</small>
      </section>
    {/if}
  </div>
</div>

<style>
  .workspace,
  .file,
  .execute {
    display: grid;
    gap: 12px;
    align-items: start;
    font-size: 13px;
    color: var(--mut);
  }
  .file,
  .execute {
    border: 1px solid var(--line);
    background: var(--bg);
    border-radius: 7px;
    padding: 16px;
  }
  .actions,
  .modes {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 12px;
    justify-content: space-between;
  }
  .sources {
    justify-content: flex-start;
  }
  strong,
  b {
    color: var(--ink);
  }
  .actions strong {
    font-size: 15px;
  }
  .summary,
  .result {
    display: grid;
    gap: 4px;
    background: var(--pale);
    border-left: 3px solid var(--green);
    padding: 10px 12px;
  }
  .result strong {
    font-size: 18px;
  }
  .modes {
    gap: 3px;
    border-radius: 6px;
    background: var(--tone);
    padding: 3px;
  }
  :global(#kumo-guide) .modes button {
    padding: 5px 10px;
    border-radius: 4px;
    font-size: 12px;
  }
  :global(#kumo-guide) .modes [aria-pressed="true"] {
    color: white;
    background: #147671;
  }
  :global(#kumo-guide) .workspace button:disabled {
    opacity: 0.55;
    cursor: default;
  }
  :global(#kumo-guide) .workspace input[hidden] {
    display: none;
  }
  :global(#kumo-guide) .workspace .approve input {
    width: 16px;
    height: 16px;
    min-height: 0;
    flex: none;
    accent-color: var(--green);
  }
  .approve {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .go {
    justify-self: start;
  }
  textarea {
    display: block;
    width: 100%;
    font: inherit;
    background: var(--tone);
    color: var(--ink);
    padding: 9px;
    border: 1px solid var(--line);
    border-radius: 4px;
  }
  .running {
    font-weight: bold;
  }
  .results-table {
    max-height: 190px;
    overflow: auto;
  }
  table {
    width: 100%;
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    padding: 4px;
    text-align: left;
  }
  @container kl (max-width:740px) {
    .file,
    .execute {
      padding: 9px;
      font-size: 12px;
      gap: 9px;
    }
  }
</style>
