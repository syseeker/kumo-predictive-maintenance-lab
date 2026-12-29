<script>
  import { firstRecipe } from "./algorithm/transaction.js";
  const gpuGuide =
    "https://docs.nvidia.com/sdgm/structured-data-models/gpu-sizing";
  const engineSizing =
    "https://docs.nvidia.com/sdgm/kumo-engine/get-started-with-kumo-engine/gpu-sizing";
  const transactionGuide =
    "https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-transaction";
  const blueprint =
    "https://build.nvidia.com/nvidia/build-your-own-transaction-foundation-model";
  const modelCards = [
    {
      name: "Kumo Tabular",
      gpu: "Start with one L4 (24 GB) for Python inference. NVIDIA measures capacity by context rows, feature columns and model size. The lab’s small example runs on CPU.",
      card: [
        "Build model card",
        "https://build.nvidia.com/nvidia/kumo-tabular/modelcard",
      ],
      weights: "https://huggingface.co/nvidia/Kumo-Tabular",
      source: [
        "GPU sizing",
        gpuGuide + "#choose-a-gpu-and-model-size-for-kumo-tabular",
      ],
    },
    {
      name: "Kumo Relational",
      gpu: "Start with one L4 (24 GB). The NIM card also lists A10G, L40S and H100. Related records and the size of sampled neighborhoods drive memory use.",
      card: [
        "Build model card",
        "https://build.nvidia.com/nvidia/kumo-relational/modelcard",
      ],
      weights: "https://huggingface.co/nvidia/Kumo-Relational",
      source: ["GPU sizing", gpuGuide + "#kumo-relational-choose-a-gpu"],
    },
    {
      name: "Kumo Anomaly",
      gpu: "The lab’s 100-hour, four-sensor example runs on CPU. One L4 is a starting estimate for faster diffusion scoring. The card reports A100 and H100 test systems.",
      card: ["Model card", "https://huggingface.co/nvidia/Kumo-Anomaly"],
    },
    {
      name: "Kumo Forecast",
      gpu: "The lab’s 512-hour input and 24-hour forecast run on CPU. One L4 is a starting estimate for GPU inference. The card reports A100 and H100 test systems.",
      card: ["Model card", "https://huggingface.co/nvidia/Kumo-Forecast"],
    },
    {
      name: "Kumo Transaction",
      gpu: "Start with the small blueprint_v1 preset on CPU or one GPU. Measure peak memory on your own event history before scaling.",
      card: ["Training kit", transactionGuide],
      source: ["Training recipe", firstRecipe],
    },
    {
      name: "Kumo Labs Tabular Language Predictor",
      gpu: "One L40S (48 GB) is a starting choice for this 4.21B-parameter model. The lab example runs on CPU and the NVIDIA guide also supports CUDA.",
      card: [
        "Model card",
        "https://huggingface.co/nvidia/Kumo-Labs-Tabular-Language-Predictor",
      ],
      source: [
        "Run guide",
        "https://docs.nvidia.com/sdgm/structured-data-models/guides/tlp",
      ],
    },
    {
      name: "Kumo Engine",
      gpu: "Start a small graph training job on one L40S. Use the model, batch size and sampled neighborhood to size GPU memory. Small jobs can also run on CPU.",
      card: [
        "Engine overview",
        "https://docs.nvidia.com/sdgm/kumo-engine/get-started-with-kumo-engine/overview",
      ],
      source: ["GPU and storage sizing", engineSizing],
    },
  ];
</script>

<section class="hardware" aria-labelledby="hardware-title">
  <div class="stack">
    <h1 id="hardware-title">Model cards and GPU sizing</h1>
    <p class="mut">
      Choose compute for inference or training, then open the model card or
      recipe.
    </p>
  </div>

  <div class="options">
    <article class="option">
      <h2>Start with one L40S</h2>
      <p>
        48 GB of GPU memory for the lab and small experiments. On AWS, <code>
          g6e.2xlarge
        </code> also provides 64 GiB of system RAM and 450 GB of local NVMe. NVIDIA
        uses this GPU in its Tabular and Relational NIM deployment guides.
      </p>
      <div class="links">
        <a
          href="https://aws.amazon.com/ec2/instance-types/g6e/"
          target="_blank"
          rel="noopener noreferrer"
        >
          AWS instance specs ↗
        </a>
        <a
          href="https://docs.nvidia.com/sdgm/client/kumo-relational/deployment/aws/sagemaker"
          target="_blank"
          rel="noopener noreferrer"
        >
          NIM deployment example ↗
        </a>
      </div>
    </article>
    <article class="option">
      <h2>RTX PRO 6000 for training</h2>
      <p>
        The Blackwell Server Edition has 96 GB of GPU memory. It’s a good
        candidate for larger Kumo Engine batches and Transaction runs sized to
        one GPU. Use a Blackwell-compatible driver and PyTorch build. Verify
        peak memory on your recipe.
      </p>
      <div class="links">
        <a
          href="https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/"
          target="_blank"
          rel="noopener noreferrer"
        >
          RTX PRO 6000 specs ↗
        </a>
        <a href={engineSizing} target="_blank" rel="noopener noreferrer">
          Engine sizing guide ↗
        </a>
      </div>
    </article>
  </div>

  <table class="hardware-table" aria-label="Model cards and GPU guidance">
    <thead>
      <tr>
        <th scope="col">Capability</th><th scope="col">GPU guidance</th><th
          scope="col"
        >
          NVIDIA resources
        </th>
      </tr>
    </thead>
    <tbody>
      {#each modelCards as { name, gpu, card, weights, source }}
        <tr>
          <th scope="row">{name}</th>
          <td>{gpu}</td>
          <td class="model-links">
            <a href={card[1]} target="_blank" rel="noopener noreferrer">
              {card[0]} ↗
            </a>
            {#if weights}<a
                href={weights}
                target="_blank"
                rel="noopener noreferrer"
              >
                Model weights ↗
              </a>{/if}
            {#if source}<a
                href={source[1]}
                target="_blank"
                rel="noopener noreferrer"
              >
                {source[0]} ↗
              </a>{/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>

  <div class="stack notes">
    <h2>Training on event histories</h2>
    <dl>
      <div>
        <dt>Start with Kumo Transaction</dt>
        <dd>
          The <code>blueprint_v1</code> recipe in the Kumo Engine repository trains
          a Llama decoder with its own PyTorch loop. DiskGraph loads histories by
          default. A graph model is optional. The recipe tests whether adding history
          embeddings helps XGBoost detect fraud.
        </dd>
        <dd>
          The full single-device preset is documented on a DGX Spark with 128 GB
          of unified memory. Try the small preset on your 96 GB card first and
          measure peak memory before scaling.
        </dd>
        <dd>
          <a href={firstRecipe} target="_blank" rel="noopener noreferrer">
            Training presets ↗
          </a>
          <a href="#integration-map/transaction/1/algorithm">
            See the maintenance example →
          </a>
        </dd>
      </div>
      <div>
        <dt>Kumo Engine graph training</dt>
        <dd>
          The RTX PRO 6000 gives you more room for sampled neighborhoods and
          larger batches. Size system RAM and local storage for graph
          preparation too. NVIDIA starts at four times the source Parquet size
          for free local scratch, or eight times for graphs with many edges.
        </dd>
        <dd>
          <a href={engineSizing} target="_blank" rel="noopener noreferrer">
            Compute and storage guide ↗
          </a>
        </dd>
      </div>
    </dl>
    <details>
      <summary>Already using the original NeMo AutoModel blueprint?</summary>
      <p>
        Keep AutoModel to reproduce the original notebooks on IBM TabFormer.
        They specify an A100 (80 GB) or H100. The Kumo recipe runs
        independently, uses shifted training targets and tests a history window
        alongside a single event. It cannot load the original checkpoints. Plan
        a fresh training run and compare the results on your own task.
      </p>
      <div class="links">
        <a href={blueprint} target="_blank" rel="noopener noreferrer">
          Blueprint and requirements ↗
        </a>
        <a
          href="https://github.com/NVIDIA-AI-Blueprints/transaction-foundation-model"
          target="_blank"
          rel="noopener noreferrer"
        >
          Original notebooks ↗
        </a>
      </div>
    </details>
    <p class="caption">
      The lab’s Tabular and Relational Python runners currently use CPU. Run the
      NIMs on Brev or configure CUDA-enabled runners to use the GPU.
    </p>
  </div>
</section>

<style>
  .hardware {
    display: grid;
    gap: 20px;
  }
  summary {
    color: var(--accent);
    cursor: pointer;
    font-weight: 600;
  }
  :global(#kumo-guide) details p {
    margin: 8px 0;
  }
  .options {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .option {
    padding: 16px;
    display: grid;
    align-content: start;
    gap: 8px;
    background: var(--pale);
    border: 1px solid var(--edge);
    border-radius: 6px;
  }
  .links,
  dd:last-child {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
  }
  :global(#kumo-guide) .hardware-table {
    border: 1px solid var(--line);
    background: var(--bg);
    border-spacing: 0;
    border-radius: 6px;
    width: 100%;
    font-size: 13px;
  }
  .hardware-table th,
  .hardware-table td {
    padding: 12px 14px;
    text-align: left;
    vertical-align: top;
    border-bottom: 1px solid var(--line);
  }
  thead th {
    background: var(--tint);
  }
  tbody th {
    width: 22%;
  }
  .model-links {
    width: 23%;
  }
  :global(#kumo-guide) .model-links a {
    display: block;
    width: fit-content;
  }
  .model-links a + a {
    margin-top: 3px;
  }
  :global(#kumo-guide) .hardware code {
    display: inline;
    padding: 1px 4px;
  }
  tbody tr:last-child > * {
    border-bottom: 0;
  }
  dl {
    margin: 0;
    display: grid;
    gap: 10px;
  }
  dl > div {
    display: grid;
    gap: 5px;
    border-bottom: 1px solid var(--line);
    padding: 0 0 10px;
  }
  dt {
    font-weight: 650;
  }
  dd {
    margin: 0;
  }
  @container kl (max-width:580px) {
    .options {
      grid-template-columns: 1fr;
    }
    .hardware-table thead {
      clip-path: inset(50%);
      position: absolute;
      overflow: hidden;
      white-space: nowrap;
      width: 1px;
      height: 1px;
    }
    .hardware-table :is(tbody, tr, th, td) {
      display: block;
      width: auto;
    }
    .hardware-table :is(th, td) {
      border: 0;
      padding: 4px 12px;
    }
    tbody tr {
      border-bottom: 1px solid var(--line);
      padding: 7px 0;
    }
    tbody tr:last-child {
      border-bottom: 0;
    }
    :global(#kumo-guide) .model-links a {
      display: inline-block;
      margin-right: 10px;
    }
  }
</style>
