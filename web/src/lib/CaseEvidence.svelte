<script>
  import Vibration from "./Vibration.svelte";
  let { index, step, current, outcome, result } = $props();
  const dateFormat = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
  const formatTime = (hour) =>
    dateFormat.format(new Date(Date.UTC(2015, 0, 1, hour))).replace(",", "");
  const average = $derived(current.means[3].toFixed(2));
  const score = (value) => value.toFixed(3);
</script>

{#snippet metrics(rows)}
  <div class="metrics">
    {#each rows as [label, value]}<span>{label}<b>{value}</b></span>{/each}
  </div>
{/snippet}
{#snippet eventLog(events)}
  <div class="timelog">
    {#each events as [hour, , kind, code]}
      <span>{formatTime(hour)}</span>
      <b>
        {kind === 2
          ? "Error " + code
          : "Component " + code + (kind === 3 ? " replaced" : " failed")}
      </b>
    {/each}
  </div>
{/snippet}

<div class="observation">
  {#if step === "evidence"}
    {#if index === 3}
      <div class="eyebrow">Observed vibration</div>
      <Vibration values={outcome.values} mean={current.means[3]} />
      {@render metrics([
        ["Flat estimate", average],
        ["Average miss", outcome.miss.toFixed(2)],
      ])}
      <p>
        Teal shows the past day. Blue shows the following day. The dashed line
        holds the past average constant.
      </p>
    {:else if index === 4 || index === 6}
      <div class="eyebrow">What we can verify</div>
      {@render metrics([
        ["Machines", 100],
        ["Past events here", current.eventCount],
      ])}
      <p>
        {index === 4
          ? "These are example sequences. No model has been trained to reuse them."
          : "These records demonstrate the connections. Training cost and accuracy remain unmeasured."}
      </p>
    {:else}
      <div class="eyebrow">Next 24 hours <span>Recorded outcome</span></div>
      {#if outcome.failures.length}{@render eventLog(outcome.failures)}
      {:else}<b>No recorded failure in this window.</b>{/if}
      {#if index === 0}
        {@render metrics([
          ["XGBoost score", score(current.score)],
          [
            "Hosted Kumo Tabular",
            result?.score != null ? score(result.score) : "No score",
          ],
        ])}
      {:else if index === 2}
        <p>A later failure cannot tell us which hours were unusual.</p>
      {:else}
        <p>
          These events come from the Microsoft records. Run the model separately
          in Step 8.
        </p>
      {/if}
    {/if}
  {:else if index === 0}
    {#if step === "output" || step === "comparison"}
      <div class="eyebrow">
        Failure scores <span>Higher means greater risk</span>
      </div>
      {@render metrics([
        ["Recorded XGBoost", score(current.score)],
        [
          "Hosted Kumo Tabular",
          result?.score != null
            ? score(result.score)
            : result?.error
              ? "Unavailable"
              : "Not run",
        ],
      ])}
      <p>
        XGBoost ranked this machine {current.rank} of 100. Its score runs from 0 to
        1 and has not been calibrated as a probability.
      </p>
    {:else}
      <div class="eyebrow">A summary of the past day</div>
      {@render metrics([
        ["Age", current.age + " years"],
        ["Warnings", current.warnings],
        ["Mean vibration", average],
      ])}
      {#if step === "records"}
        {@render metrics(
          ["Voltage", "Rotation", "Pressure"].map((name, i) => [
            "Mean " + name.toLowerCase(),
            current.means[i].toFixed(2),
          ]),
        )}
        <p>
          Each average uses the 24 hourly readings from 07:00 yesterday through
          06:00 today.
        </p>
      {:else}
        <p>
          The warning count keeps the number of events. It leaves out the
          individual codes.
        </p>
      {/if}
    {/if}
  {:else if index === 1 || index === 4}
    {@const events = index === 1 ? current.history : current.service}
    <div class="eyebrow">
      {index === 1 ? "Latest linked events" : "Latest errors and repairs"}
    </div>
    {#if events.length}{@render eventLog(events)}
      <p>
        {current.id === 1
          ? "Both error codes were logged in the same hour. We cannot tell which came first."
          : "Each entry is a separate event for this machine."}
      </p>
    {:else}<p>No earlier events.</p>{/if}
  {:else if index === 2 || index === 3}
    <div class="eyebrow">Vibration over the last 24 hours</div>
    <Vibration values={current.vibration} mean={current.means[3]} />
    <p>
      {index === 2
        ? "The line shows one of four signals. No unusual hours have been flagged by a model."
        : "The average was " +
          average +
          ". A simple forecast would repeat it for every hour ahead."}
    </p>
  {:else if index === 5}
    <div class="eyebrow">Give each column a meaning</div>
    <div class="timelog">
      <span>Age · {current.age}</span><b>Years in service</b><span>
        Errors · {current.warnings}
      </span><b>Warnings recorded in the last 24 hours</b>
    </div>
    <p>
      These definitions explain the numbers without revealing a future
      diagnosis.
    </p>
  {:else}
    <div class="eyebrow">Connections in the fleet</div>
    {@render metrics([
      ["Model", current.model],
      ["Same model", current.peers + " machines"],
      ["Past events", current.eventCount],
    ])}
    <p>
      Follow a machine number to its events. Follow its model to similar
      machines.
    </p>
  {/if}
</div>
