<script>
  import { lessons } from "./lessons.js";
  import { icon, githubIcon } from "./illustrations.js";
  let { onRun } = $props();
</script>

<div class="stack">
  <div class="over">Build with Kumo</div>
  <h1>Developer learning resources</h1>
  <p class="mut">Open the guide, inspect an example or try an agent skill.</p>
</div>
<table class="resources">
  <thead>
    <tr>
      {#each ["Capability", "Documentation", "GitHub", "Agent skill"] as title}<th
          scope="col"
        >
          {title}
        </th>{/each}
    </tr>
  </thead>
  <tbody>
    {#each lessons as lesson, i}
      <tr>
        <td><span class="cap">{@html icon(i)}{lesson.name}</span></td>
        <td>
          <span class="label">Documentation</span><a
            href={lesson.guide}
            target="_blank"
            rel="noopener noreferrer"
          >
            Guide ↗
          </a>
        </td>
        <td>
          <span class="label">GitHub</span><a
            href={lesson.repository}
            target="_blank"
            rel="noopener noreferrer"
          >
            {@html githubIcon}{lesson.example} ↗
          </a>
        </td>
        <td>
          <span class="label">Agent skill</span>
          {#if lesson.skill}<a
              href={lesson.skill}
              target="_blank"
              rel="noopener noreferrer"
            >
              {@html githubIcon}{lesson.skillTitle} ↗
            </a>
          {:else}<span class="sm">No dedicated skill verified</span>{/if}
        </td>
      </tr>
    {/each}
  </tbody>
</table>
<p class="sm">
  An agent skill gives a coding assistant instructions for a particular
  workflow. The two TAO skills cover fine-tuning.
</p>
<div class="run-panel">
  <div class="stack">
    <h2>Try the Tabular example</h2>
    <p>
      Compare the recorded XGBoost score with a hosted Kumo Tabular prediction
      for the same machine. Only an explicit run sends data to the service.
    </p>
    <button class="secondary" onclick={onRun}>Open the comparison →</button>
  </div>
</div>
