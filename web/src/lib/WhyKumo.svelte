<script>
  import { lessons } from "./lessons.js";
  import { icon } from "./illustrations.js";
  import { lessonSteps } from "./lessonSteps.js";
  let { machine, onLesson, onAdapt, selected } = $props();
</script>

<section class="hero">
  <div class="over">Structured data · Predictive maintenance</div>
  <h1>Build predictive applications<br />with NVIDIA Kumo.</h1>
  <p>
    NVIDIA Kumo is a family of models and tools for learning from tables, linked
    records, event sequences and time series. With Kumo Tabular, you can use
    labeled examples without training a new model for each task. Kumo Relational
    can follow links to individual repairs and warnings, reducing the work of
    summarizing those records by hand.
  </p>
  <section class="goal">
    <div class="over">North Star</div>
    <p>
      Teach developers to build predictive applications with NVIDIA Kumo by
      matching each business question to a model, preparing the data it needs
      and testing it against a traditional approach.
    </p>
    <div class="lesson-promises">
      <b>Every lesson must answer</b>
      <ol>
        {#each lessonSteps as { question }}<li>{question}</li>{/each}
      </ol>
    </div>
  </section>
  <section class="story">
    <div class="over">The demo we are building</div>
    <h2>A predictive maintenance application for a fleet of 100 machines</h2>
    <p>
      At 06:00 on 19 April, Machine 1 logs two warnings. A planner needs to
      decide whether to inspect it. An engineer wants to understand what
      changed. Both have access to the same readings, errors, replacements and
      past failures.
    </p>
    <p>
      We pause Microsoft’s simulated history at that hour. Try to make the call
      before you reveal the next day. Then change the question and see which
      Kumo model or tool fits.
    </p>
  </section>
</section>
<section class="journey" id="learning-journey">
  <div class="over">The developer’s journey</div>
  <div class="row">
    <h2>From a first prediction to your own equipment</h2>
    <button class="go" onclick={() => onLesson(0)}>Start the journey →</button>
  </div>
  <p class="mut">
    Follow Machine {machine} through seven Kumo lessons. Each ends with a way to apply
    the method to your own data.
  </p>
  <div class="trail" role="group" aria-label="Seven lessons">
    {#each lessons as lesson, i}
      <button
        class="stop"
        style:--n={i + 1}
        aria-label={"Lesson " +
          (i + 1) +
          ". " +
          lesson.title +
          ". " +
          lesson.name +
          ". Open the Integration Map"}
        onclick={() => onLesson(i)}
      >
        <span class="station">{i + 1}</span><span class="cap">
          {@html icon(i)}{lesson.name}
        </span><strong>{lesson.title}</strong><span class="desc">
          {lesson.brief}
        </span>
      </button>
    {/each}
  </div>
  <div class="apply-lesson">
    <div>
      <h3>Bring your own data</h3>
      <p class="mut">
        Try the Microsoft example, then run the same task on a file from your
        own equipment.
      </p>
    </div>
    <button class="secondary" onclick={onAdapt}>
      Open data for {lessons[selected].name} →
    </button>
  </div>
</section>

<style>
  .lesson-promises {
    margin-top: 6px;
  }
  .lesson-promises ol {
    margin: 7px 0 0;
    padding: 0;
    list-style: decimal inside;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px 16px;
    font-size: 13px;
  }
  .lesson-promises li::marker {
    color: var(--accent);
    font-weight: bold;
  }
  @container kl (max-width:710px) {
    .lesson-promises ol {
      grid-template-columns: 1fr;
    }
  }

  .apply-lesson {
    display: flex;
    align-items: center;
    gap: 15px;
    justify-content: space-between;
    border-top: 1px solid var(--line);
    padding-top: 18px;
    margin-top: 16px;
  }
  .apply-lesson p {
    font-size: 13px;
    margin-top: 5px;
  }
  .apply-lesson button {
    flex: none;
    max-width: 100%;
  }
  @container kl (max-width:720px) {
    .apply-lesson {
      flex-direction: column;
      align-items: start;
    }
  }
</style>
