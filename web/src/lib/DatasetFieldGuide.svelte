<script>
  import { githubIcon } from "./illustrations.js";

  let { section } = $props();
  const fields = [
    [
      [
        "machineID",
        "Unique machine number. The other tables use this number to identify the machine.",
      ],
      [
        "model",
        "One of four equipment models. The simulation gives no model specifications.",
      ],
      ["age", "Years in service, as recorded for that machine."],
    ],
    [
      ["volt", "Hourly average voltage."],
      ["rotate", "Hourly average rotation."],
      ["pressure", "Hourly average pressure."],
      ["vibration", "Hourly average vibration."],
    ],
    [
      [
        "errorID",
        "One of five alert codes. The simulation does not give their physical causes.",
      ],
    ],
    [
      [
        "comp",
        "The component type replaced, numbered 1 to 4. Different parts can share a type.",
      ],
    ],
    [
      [
        "failure",
        "The component type recorded as failed. Use this table for failure labels.",
      ],
    ],
  ];
  const references = [
    ["machineID", "Links to the machine record."],
    [
      "datetime",
      "Timestamp recorded to the hour. The source gives no time zone.",
    ],
  ];
  const folder =
    "SQLServerAndAzureMachineLearning/ML%20Services%20for%20SQL%20Server";
  const repository = "https://github.com/microsoft/sqlworkshops";
  const fileRoot = repository + "/blob/master/" + folder;
  const files = ["machines", "telemetry", "errors", "maint", "failures"];
  let links = $derived([
    ["Source file", fileRoot + "/data/PdM_" + files[section] + ".csv"],
    ["All five tables", repository + "/tree/master/" + folder + "/data"],
    [
      "Microsoft walkthrough",
      fileRoot +
        "/notebooks/Predictive%20Maintenance%20in%20Python%20Notebook.ipynb",
    ],
  ]);
</script>

<details class="fold">
  <summary>Field guide and source files</summary>
  <div class="stack">
    <div class="sourcegrid">
      {#each section ? [...references, ...fields[section]] : fields[0] as [name, meaning]}
        <div class="context"><b>{name}</b>{meaning}</div>
      {/each}
    </div>
    <p class="caption">
      The source does not specify sensor units. Multiple events can share an
      hour. Keep their codes separate when connecting tables.
    </p>
    <div class="reslinks">
      {#each links as [label, href]}
        <a {href} target="_blank" rel="noopener noreferrer">
          {@html githubIcon}{label} ↗
        </a>
      {/each}
    </div>
  </div>
</details>
