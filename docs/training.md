# Prepare training data for Kumo Transaction and Kumo Engine

The lab checks an equipment event log and prepares JSON for a training program you provide. You can inspect the data without installing either training package. Training requires a separate program that translates this JSON into the tables, sampling rules and training configuration for your chosen NVIDIA recipe.

## Check a CSV

Use UTF-8 with the exact header for the chosen lesson. The command line accepts up to 10,000 data rows and 1 MiB. The browser accepts up to 350 KiB. Use one consistent clock with timestamps such as `2015-04-19 06:00:00`. Preserve the machine identifier across rows. All fields must be present. The lab rejects duplicate events with the same machine, timestamp, type and code.

| Lesson | CSV header | Requirements |
| --- | --- | --- |
| Transaction | `machine_id,timestamp,event_type,event_code` | Use `warning` and/or `replacement`. At least one machine needs two distinct event times. |
| Engine | `machine_id,model,timestamp,event_type,event_code` | Use one stable model per machine. Include at least one `failure` and at least one `warning` or `replacement`. |

After [preparing the Microsoft tables](../README.md#start-the-application), run these commands from the repository root. Replace `transaction` with `engine` in both commands for the other format.

```sh
mkdir -p runs
.venv/bin/python -c 'from source.training_input import example; print(example("transaction"), end="")' > runs/training-example.csv
.venv/bin/python -c 'import json, sys; from source.training_input import prepare; print(json.dumps(prepare("transaction", sys.stdin.read())[1]))' < runs/training-example.csv
```

The [validator](../source/training_input.py) returns the training input first and the summary second. Change `[1]` to `[0]` in the second command to inspect the full input. Both examples use the 60 days ending at 06:00 on 19 April 2015. The 100 machines have 1,112 warnings and replacements across 953 machine and timestamp groups. Engine also receives 127 component failure records.

## Connect a training program

Set one or both variables in the lab’s local `.env` file. Each value must be the absolute path to a trusted executable. Use your own paths in place of these examples.

```dotenv
KUMO_TRANSACTION_RUNNER=/opt/maintenance/submit-transaction
KUMO_ENGINE_RUNNER=/opt/maintenance/submit-engine
```

The executable reads one JSON object from standard input. It controls where the data goes and which training job it starts. After a successful submission, print only a JSON object such as `{"jobId":"job-123"}` to standard output, using the actual job identifier. Send diagnostic messages to standard error. On failure, exit with a nonzero status. A job identifier confirms submission. Check the training system for completion and evaluation results.

### Transaction

For a new experiment start with [Kumo Transaction’s blueprint_v1](https://github.com/NVIDIA/kumo-engine/blob/main/packages/experimental/kumo-transaction/recipes/blueprint_v1/README.md). The kit sits in the Kumo Engine repository. DiskGraph loads the event histories by default. The kit’s PyTorch training loop teaches a Llama decoder to predict the next token. No graph model or NeMo AutoModel installation is required for this sequence recipe.

The [animated maintenance example](http://127.0.0.1:3000/#integration-map/transaction/1/algorithm) treats each hour containing events as a group. Its time, gap and set of codes illustrate a possible equipment tokenizer. The supplied financial tokenizer expects payment fields. Adapting it and training the equipment model are separate engineering tasks.

Keep the [original NeMo AutoModel notebooks](https://github.com/NVIDIA-AI-Blueprints/transaction-foundation-model) for reproducing that example. The Kumo recipe changes the target alignment and vocabulary, and evaluates history windows alongside single events. Its documentation reports mixed results for history embeddings on TabFormer. The original checkpoints cannot be loaded into the Kumo recipe.

The program receives `kind` set to `transaction` and a `sequences` array. Each sequence contains a string `machine_id` and chronological `groups`. Each group has a `timestamp` and an `events` array of `event_type` and `event_code` pairs. Treat events within a group as simultaneous. For example, Machine 1 recorded two warnings at the cutoff.

[NVIDIA’s Transaction guide](https://docs.nvidia.com/sdgm/structured-data-models/models/kumo-transaction) describes training from event histories. Adapt the [input schema](https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/experimental/kumo-transaction/examples/kumo-engine/contract.py) and [training example](https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/packages/experimental/kumo-transaction/examples/kumo-engine/run.py) for equipment events. The lab supplies histories for learning sequences. Supervised downstream tasks require separately defined outcomes.

### Engine

The program receives `kind` set to `engine` and three arrays.

| Array | Fields |
| --- | --- |
| `machines` | `machine_id`, `model` |
| `events` | `machine_id`, `timestamp`, `event_type`, `event_code` |
| `failures` | `machine_id`, `timestamp`, `event_code` |

Join records by `machine_id`. Use the [Engine training example](https://github.com/NVIDIA/kumo-engine/blob/2a638a71c6164aa1bb290e13376aa81b92e49919/README.md#quickstart) and [training table guide](https://docs.nvidia.com/sdgm/kumo-engine/user-code-guide/train-a-model/training-tables) to create the graph and prediction task. A component code identifies a type of part. It cannot identify a shared physical part.

For a 24-hour failure target, use only history available at each prediction time. Use failures strictly after that time and through the following 24 hours as outcomes. Several component failures in one window count as one positive case. Verify complete observation coverage before assigning negative labels. An event log alone cannot establish when observation stopped. Reserve later dates and separate machines for evaluation.
