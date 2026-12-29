<script>
  let { current, baseline, connection, pending, result, predict } = $props();
  const evaluation = $derived(baseline.evaluation);
  const examples = $derived(baseline.examples.toLocaleString("en-US"));
</script>

<div class="run-panel">
  <div class="stack">
    <div class="over">Optional experiment · Machine {current.id}</div>
    <h2>Run Kumo Tabular on the same example</h2>
    <p>
      One request sends {examples} labeled examples from the Microsoft simulation
      and one unlabeled row to {connection.custom
        ? "the configured endpoint"
        : "NVIDIA’s hosted service"}. Usage limits or charges may apply.
    </p>
    {#if !connection.configured}
      <p class="mut">
        Hosted prediction is unavailable. Set <code>
          {connection.custom ? "KUMO_API_KEY" : "NVIDIA_API_KEY"}
        </code> on the server and restart the lab to enable it.
      </p>
    {/if}
    <button
      class="go"
      disabled={!connection.configured || pending !== null}
      onclick={predict}
    >
      {pending ? "Request in progress…" : "Run Kumo Tabular"}
    </button>
    {#if result?.error}
      <p class="status-error" role="alert">
        {result.error} The recorded XGBoost result is unchanged.
      </p>
    {:else if result}
      <div role="status">
        <p class="score">Kumo Tabular · {result.score.toFixed(3)}</p>
        <p>
          Machine {result.machine} · {result.cutoff.replace("T", " ")} · Request {result.request}
        </p>
      </div>
    {/if}
  </div>
</div>
<details class="run-panel">
  <summary>How was XGBoost checked across the fleet?</summary>
  <div class="stack">
    <p>
      Each morning from 4 to 17 April, we trained XGBoost {baseline.version} on 30
      earlier days, then tested it on all 100 machines. Each training example had
      a full day of known outcomes before the new prediction.
    </p>
    <p>
      With an illustrative alert threshold of 0.5, XGBoost caught <b>
        {evaluation.caught} of {evaluation.caught + evaluation.missed}
      </b>
      machine-days with failures, missed {evaluation.missed} and raised {evaluation.falseAlarms}
      false alarms across {evaluation.total.toLocaleString("en-US")} machine-days.
    </p>
    <p>
      These tests cover later dates on the same machines. They cannot establish
      how the model would perform on a new fleet. A single hosted prediction
      cannot establish which model is better.
    </p>
    <code>.venv/bin/python source/lab.py replay --machine {current.id}</code>
  </div>
</details>
