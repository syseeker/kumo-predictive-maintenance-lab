<script>
  import { onDestroy, tick, untrack } from "svelte";
  import { implementation } from "./implementation.js";
  import { figureGuide } from "./figureGuide.js";
  import { lessonSteps } from "./lessonSteps.js";
  import OfficialDiagram from "./OfficialDiagram.svelte";
  import AlgorithmPlayer from "./algorithm/AlgorithmPlayer.svelte";
  import AlgorithmNotes from "./algorithm/AlgorithmNotes.svelte";
  import { scenesFor } from "./algorithm/scenes.js";
  import BringData from "./BringData.svelte";
  import { lessons } from "./lessons.js";
  import { diagramIcon, githubIcon } from "./illustrations.js";
  import CaseEvidence from "./CaseEvidence.svelte";
  import TabularComparison from "./TabularComparison.svelte";
  let {
    index,
    current,
    step = $bindable(),
    baseline,
    connection,
    result,
    pending,
    predict,
    onLesson,
    onHistory,
    onJourney,
  } = $props();
  const lesson = $derived(lessons[index]);
  const training = $derived(index === 4 || index === 6);
  const blocks = $derived([lesson.inputs, lesson.method, lesson.output]);

  const flow = $derived(implementation[lesson.id]);
  const stepIndex = $derived(lessonSteps.findIndex((s) => s.id === step));
  const stage = $derived(lessonSteps[stepIndex]);
  const blockSteps = ["records", "why", "output"];
  let selected = $state(untrack(() => lesson.id)),
    menu = $state(false);
  const figure = $derived(figureGuide[selected]);
  let frame = $state(0),
    playing = $state(false),
    original = $state(true),
    split = $state();
  const scenes = $derived(scenesFor(lesson.id, current));
  const inside = $derived(step === "algorithm");
  // A new visit starts on the source figure, including browser navigation.
  $effect(() => {
    if (inside) return;
    original = true;
    playing = false;
    frame = 0;
    selected = lesson.id;
  });
  const headings = $derived({
    decision: lesson.topic,
    records: lessonSteps[1].question,
    why: "Why use " + lesson.fullName + "?",
    algorithm: figure.title,
    output:
      index === 6
        ? "What does the training program receive?"
        : "What would we get back?",
    evidence: training
      ? "What would a fair test look like?"
      : "How do we check the answer?",
    code: "Follow the implementation",
    adapt: training
      ? "What will the training job need?"
      : "What should my file contain?",
    comparison: "How would we usually do this?",
  });
  const nextLabel = $derived(
    step === "comparison"
      ? "Back to model choice"
      : step === "output" && training
        ? "Design the test"
        : step === "output" && index === 3
          ? "Reveal the readings"
          : step === "adapt" && index === 6
            ? "Finish the journey"
            : inside
              ? "Step 5 · Output"
              : stage.action,
  );
  const leftTitle = $derived(
    {
      algorithm: "How it works",
      code: "Public source code",
      adapt: "Data and execution",
    }[step] ?? "How the data flows",
  );
  let outcome = $state(null),
    loading = $state(false),
    failed = $state(false),
    decision = $state("");
  let panel = $state();
  const lifetime = new AbortController();
  onDestroy(() => lifetime.abort());
  const inputNote = $derived(
    lesson.inputExample ??
      (index === 0
        ? current.id === 1
          ? "At 06:00, the log shows Error 2 and Error 3. Do those two warnings justify an inspection?"
          : "The log has " +
            current.warnings +
            " warnings in the past day. The number alone cannot settle the question."
        : current.id === 1
          ? "One summary says “2 errors.” The linked records tell us they were Error 2 and Error 3 in the same hour."
          : "The linked history lets us distinguish one repeated code from several different warnings."),
  );

  async function advance(target, choice = "") {
    if (loading) return;
    playing = false;
    failed = false;
    menu = false;
    if (target === "evidence" && !training && !outcome) {
      loading = true;
      try {
        const response = await fetch("/api/outcome?machine=" + current.id, {
          signal: lifetime.signal,
        });
        if (!response.ok) throw new Error();
        outcome = await response.json();
      } catch {
        failed = true;
        return;
      } finally {
        loading = false;
      }
    }
    if (lifetime.signal.aborted) return;
    if (target === "evidence" && choice) decision = choice;
    step = target;
    await tick();
    panel?.focus({ preventScroll: true });
    if (split?.getBoundingClientRect().top < 0)
      split.scrollIntoView({ block: "start" });
  }

  function next() {
    if (step === "adapt")
      return index === 6 ? onJourney() : onLesson(index + 1);
    return advance(
      step === "comparison" ? "why" : lessonSteps[stepIndex + 1].id,
    );
  }
  function check() {
    if (training)
      return "This is a proposed training experiment. One small fleet cannot tell us how well it would scale.";
    if (index === 3)
      return (
        "The flat estimate missed by " +
        outcome.miss.toFixed(2) +
        " on average. Use Step 8 to run a Kumo forecast and check it against held-out readings."
      );
    if (index === 2)
      return "This dataset records failures but does not mark which sensor readings were unusual.";
    if (current.id === 1)
      return "Component 2 failed at 06:00 on 20 April, exactly 24 hours after the two warnings. We count a failure at the end of the window.";
    return outcome.failures.length
      ? "This machine had a recorded failure within the following day."
      : "No component failure was recorded for this machine in the next 24 hours.";
  }
</script>

<div class="lesson-rail" role="group" aria-label="Jump to a lesson">
  {#each lessons as item, i}
    <button
      onclick={() => onLesson(i, inside ? "algorithm" : undefined)}
      aria-label={"Lesson " + (i + 1) + " · " + item.name}
      aria-pressed={index === i}
    >
      <span class="station">{i + 1}</span><span class="rname">{item.name}</span>
    </button>
  {/each}
</div>
<div class="intro">
  <div class="over">Lesson {index + 1} of 7 · {lesson.fullName}</div>
  <h1>{lesson.question}</h1>
  <p>{lesson.lead}</p>
</div>
{#if step !== "adapt" && step !== "algorithm"}<div class="case-note">
    <b>Worked example · Microsoft simulation</b>
    <span>
      {index !== 0
        ? "Observed records · Model runs are separate in Step 8."
        : result?.score != null
          ? "Hosted Kumo Tabular response · Recorded XGBoost comparison"
          : pending === current.id
            ? "Running Kumo Tabular…"
            : result?.error
              ? "Kumo request failed · XGBoost recording available"
              : "Recorded XGBoost comparison · No hosted result for this example"}
    </span>
  </div>
{/if}
<section class="split-view" class:inside bind:this={split}>
  <div class="diagram-panel">
    <div class="panel-heading">
      {#if inside}
        <div class="modes" role="group" aria-label="Architecture view">
          <button
            aria-pressed={original}
            onclick={() => {
              playing = false;
              original = true;
            }}
          >
            <svg
              aria-hidden="true"
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.25"
              stroke-linejoin="round"
            >
              <rect x="5.5" y="1.5" width="5" height="4" rx="1" /><path
                d="M8 5.5V8M3.5 10.5V8h9v2.5"
              /><rect x="1" y="10.5" width="5" height="4" rx="1" /><rect
                x="10"
                y="10.5"
                width="5"
                height="4"
                rx="1"
              />
            </svg>
            NVIDIA diagram
          </button>
          <button aria-pressed={!original} onclick={() => (original = false)}>
            <svg
              aria-hidden="true"
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.35"
              stroke-linejoin="round"
            >
              <path d="M4 2.5 13 8l-9 5.5Z" />
            </svg>
            Walkthrough
          </button>
        </div>
        <span class="figure-context">
          {original ? leftTitle : "Machine " + current.id}
        </span>
      {:else}
        <strong>{leftTitle}</strong>
        <span class="mut">
          {step === "code"
            ? "Pinned revision"
            : step === "adapt"
              ? "Checked locally · Up to 350 KiB"
              : "Select a block to follow it"}
        </span>
      {/if}
    </div>
    <div class="diagram-body" class:animation={inside && !original}>
      {#if inside}
        {#if original}
          <OfficialDiagram {lesson} bind:selected />
        {:else}
          <AlgorithmPlayer
            id={lesson.id}
            {current}
            {scenes}
            bind:frame
            bind:playing
          />
        {/if}
      {:else if step === "code"}
        <div class="source-list">
          {#each flow.references as block}
            <a href={block.url} target="_blank" rel="noopener noreferrer">
              <span>{block.label}</span>
              <strong>{block.symbol} ↗</strong>
            </a>
          {/each}
        </div>
      {:else if step === "adapt"}
        <BringData {lesson} capabilities={connection.runners[lesson.id]} />
      {:else}
        <div class="guideLabel">
          <b>Machine {current.id}</b><span>
            History through 06:00 on 19 April 2015
          </span>
        </div>
        <div
          class="flow-diagram"
          role="group"
          aria-label="How data flows from left to right"
        >
          {#each blocks as [name, short, glyph], i}
            {#if i}<svg
                class="connector"
                viewBox="0 0 28 12"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                aria-hidden="true"
              >
                <path d="M1 6H26M20 1L26 6L20 11" />
                {#if (i === 1 && (step === "records" || step === "why")) || (i === 2 && step === "output")}
                  <path
                    d="M1 6H26"
                    class="moving-data"
                    stroke-width="4"
                    stroke-linecap="round"
                    pathLength="100"
                  />
                {/if}
              </svg>{/if}
            <button
              class="flow-block"
              class:central={i === 1}
              aria-pressed={step === blockSteps[i]}
              onclick={() => advance(blockSteps[i])}
            >
              <span class="block-label">
                {["Input", "Kumo", "Output"][i]}
              </span>{@html diagramIcon(glyph)}
              <strong class="full">{name}</strong><strong class="compact">
                {short}
              </strong>
            </button>
            <span class="mobileGlyph" aria-hidden="true">
              {@html diagramIcon(glyph)}
            </span>
          {/each}
        </div>
        <div class="mobile-controls">
          {#each blocks as [name, short], i}<button
              class="miniUnit"
              aria-label={["Input", "Kumo", "Output"][i] + " · " + name}
              aria-pressed={step === blockSteps[i]}
              onclick={() => advance(blockSteps[i])}
            >
              <span>{i + 1}</span>{short}
            </button>{/each}
        </div>
        <CaseEvidence {current} {step} {index} {outcome} {result} />
        <div class="comparison">
          <b>Compare with</b><button
            aria-pressed={step === "comparison"}
            onclick={() => advance("comparison")}
          >
            {lesson.comparison} →
          </button>
          <button
            class="algorithmShortcut"
            onclick={() => advance("algorithm")}
          >
            Inside {lesson.fullName} →
          </button>
        </div>
      {/if}
    </div>
  </div>
  <aside class="explanation" aria-label="Lesson explanation">
    <div class="panel-heading">
      <strong>
        {step === "comparison"
          ? "Comparison"
          : "Step " +
            (stepIndex + 1) +
            " of " +
            lessonSteps.length +
            " · " +
            stage.name}
      </strong>
      {#if step === "comparison"}
        <button onclick={() => advance("decision")}>Lesson overview</button>
      {:else}
        <button
          aria-expanded={menu}
          onclick={() => {
            playing = false;
            menu = !menu;
          }}
        >
          {menu ? "Close" : "All steps"}
          {menu ? "↑" : "↓"}
        </button>
      {/if}
    </div>
    {#if menu}
      <div class="questions" role="group" aria-label="Questions in this lesson">
        {#each lessonSteps as item, i}
          <button
            aria-current={item.id === step ? "step" : undefined}
            onclick={() => advance(item.id)}
          >
            <span>{i + 1}</span>{item.id === "evidence" && !outcome && !training
              ? "Reveal the records and check the result"
              : item.question}
          </button>
        {/each}
      </div>
    {:else}
      <div
        class="lesson-copy"
        bind:this={panel}
        tabindex="-1"
        aria-live="polite"
      >
        {#if inside && !original}
          <AlgorithmNotes {lesson} scene={scenes[frame]} bind:playing />
        {:else}
          <h2>{headings[step]}</h2>
        {/if}
        {#if step === "decision"}
          <p>{lesson.begin}</p>
          <div class="takeaway">{lesson.point}</div>
        {:else if step === "records"}
          <p>{lesson.record}</p>
          <div class="takeaway">{inputNote}</div>
          <button class="textButton" onclick={onHistory}>
            See the underlying records →
          </button>
        {:else if step === "why"}
          <p>{lesson.why}</p>
          <div class="takeaway">{lesson.methodExample}</div>
        {:else if step === "algorithm"}
          {#if original}
            <p>{figure.read}</p>
            <div class="takeaway">{figure.apply}</div>
            <button class="textButton" onclick={() => (original = false)}>
              Follow Machine {current.id} through {scenes.length} scenes →
            </button>
          {/if}
        {:else if step === "output"}
          <p>{lesson.answer}</p>
          <div class="takeaway">{lesson.limit}</div>
          {#if index === 0}
            <p><b>Would you inspect Machine {current.id}?</b></p>
            <div class="decision">
              <button
                class="secondary"
                disabled={loading}
                onclick={() => advance("evidence", "Inspect now")}
              >
                Inspect now
              </button>
              <button
                class="secondary"
                disabled={loading}
                onclick={() => advance("evidence", "Keep monitoring")}
              >
                Keep monitoring
              </button>
            </div>
          {/if}
        {:else if step === "evidence"}
          {#if decision}<p class="observed">Your choice · {decision}</p>{/if}
          <p>{check()}</p>
          <div class="takeaway">{lesson.test}</div>
        {:else if step === "code"}
          <p>
            Open a function to see how NVIDIA implements it. Each link points to
            a specific revision of the public source.
          </p>
          <div class="takeaway">
            {#if index === 0}The hosted path calls <code>payload()</code> and
              <code>hosted()</code>
              in <code>source/lab.py</code>. The public model explains the
              design. A hosted response verifies only the request and returned
              score.
            {:else if index === 4}This is a financial training recipe. An
              equipment version would need its own event definitions and
              training data.
            {:else if index === 6}The sampler selects records. A separate graph
              model trains on them. These links cover both operations.
            {:else}These are reference implementations. The worked example uses
              records from the Microsoft simulation. Step 8 runs separately on
              the file you choose.{/if}
          </div>
          <button class="textButton" onclick={() => advance("algorithm")}>
            Revisit the algorithm →
          </button>
        {:else if step === "adapt"}
          <p>{flow.bring.need}</p>
          <div class="takeaway">{flow.bring.example}</div>
          <p><b>Watch for</b> · {flow.bring.avoid}</p>
        {:else}
          <p>{lesson.traditional}</p>
          {#if index === 0}
            <div class="takeaway">
              Both approaches use the same {baseline.examples.toLocaleString(
                "en-US",
              )} past rows. In {baseline.positives} of them a component failed within
              a day. The new machine summary has no answer attached.
            </div>
            <a
              href="#experiment"
              onclick={(event) => {
                event.preventDefault();
                document.getElementById("experiment")?.scrollIntoView();
              }}
            >
              {connection.configured
                ? "Try the hosted model"
                : "Hosted model setup"} ↓
            </a>
          {:else}
            <div class="takeaway">{lesson.test}</div>
          {/if}
        {/if}

        {#if failed}<p role="alert" class="status-error">
            The recorded outcome could not be loaded. Try the reveal again.
          </p>{/if}
      </div>
      <div class="walkthrough">
        {#if stepIndex > 0}<button
            class="textButton"
            onclick={() => advance(lessonSteps[stepIndex - 1].id)}
          >
            {inside ? "← Step 3" : "← Back"}
          </button>{:else}<span></span>{/if}
        <button class="go" disabled={loading} onclick={next}>
          {loading ? "Loading…" : nextLabel + " →"}
        </button>
      </div>
    {/if}
  </aside>
</section>
{#if index === 0 && step === "comparison"}
  <section id="experiment" class="stack">
    <TabularComparison
      {current}
      {baseline}
      {result}
      {pending}
      {predict}
      {connection}
    />
  </section>
{/if}
<div class="lessonFooter">
  <button class="textButton" onclick={onJourney}>← All seven lessons</button>
  <button
    class="textButton"
    onclick={() => onLesson((index + 1) % lessons.length)}
  >
    {index === 6 ? "Revisit the first question" : lesson.next} →
  </button>
</div>
<div class="references">
  <b>NVIDIA examples and guides</b>
  <a target="_blank" rel="noopener noreferrer" href={lesson.guide}>Guide ↗</a>
  <a target="_blank" rel="noopener noreferrer" href={lesson.repository}>
    {@html githubIcon}{lesson.example} on GitHub ↗
  </a>
  {#if lesson.skill}
    <a target="_blank" rel="noopener noreferrer" href={lesson.skill}>
      {@html githubIcon}Agent skill · {lesson.skillTitle} ↗
    </a>
  {/if}
</div>
