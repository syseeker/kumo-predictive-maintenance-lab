# Run Kumo Relational on a CPU

Predict whether Machine 1 will have a component failure during the 24 hours after 06:00 on 19 April 2015. The [example builder](../source/relational_input.py) joins a snapshot of each machine to its individual warnings. It uses the machine model, age and four 24-hour sensor averages alongside the warning times and codes.

## Set up the example

Start in the repository root after the [application setup](../README.md#start-the-application). You need the local Microsoft tables and the [recording](../recordings/microsoft.json). The model runs in a separate Python 3.12 environment. Reuse it if already installed.

```sh
uv venv --python 3.12 .venv-kumo
uv pip install --python .venv-kumo/bin/python --torch-backend cpu -r requirements-kumo.txt
.venv-kumo/bin/python source/local_relational.py --prepare
```

Setup downloads the public [Kumo Relational classifier v1.0.1](https://huggingface.co/nvidia/Kumo-Relational/tree/v1.0.1) and checks its SHA-256 digest. Inference uses the local cache, with networking disabled for Hugging Face. No key or GPU is needed.

## Inspect and run a request

```sh
mkdir -p runs
.venv/bin/python -c 'import json; from source.relational_input import example; print(json.dumps(example(), indent=2))' > runs/relational-example.json
.venv-kumo/bin/python source/local_relational.py < runs/relational-example.json
```

The output gives the model, score for the positive class, library version and checkpoint. The 100 context rows cover the fleet at 06:00 on 17 April. Two have a failure in the following day. All labels were known by 06:00 on 18 April. The query has no label and retains both warnings at its cutoff. The original simulation gives no time zone. The example preserves its clock values and uses the same `Z` suffix throughout for serialization.

This run checks the prediction workflow. The Tabular exercise uses 3,000 historical rows and different features. Comparing the two scores for one machine cannot establish relative accuracy.

## Use your own JSON

Start with the example file and follow the binary classification example in [NVIDIA’s prediction API](https://docs.api.nvidia.com/nim/reference/nvidia-kumo-relational-statuspolling). This lab supports a subset of the [one-shot request format](https://docs.nvidia.com/sdgm/client/kumo-relational/reference/nim-rest-api).

- Keep the six sections `model`, `task`, `schema`, `context`, `predict` and `output`. The validator removes optional metadata and inference settings. Use arrays with column names and values in matching order.
- Choose one entity table and one or more event tables linked directly to it. Assign every observation a unique integer `instance_id`, even for repeated observations of the same entity. Include exactly one matching entity row per observation. Event primary keys combine the snapshot identifier with an event identifier. For a table without events, keep the columns and use an empty rows array.
- Use non-null 64-bit integer keys, numerical `int64` or `float64` features, categorical strings and `timestamp[us]` values. Use ISO timestamps ending in `Z`. Each event must have been observable by its own snapshot cutoff.
- Include both Boolean classes in the context and exactly one unlabeled prediction instance. Omit the target column entirely from the prediction data. Every context cutoff must precede the query. Ensure the outcomes were known by prediction time and derived features exclude future data. The validator cannot infer those facts from uploaded values.

To validate a file without running the model, replace the example filename in this command.

```sh
.venv/bin/python -c 'import json, sys; from source.relational_input import prepare; print(prepare(json.load(sys.stdin))[1])' < runs/relational-example.json
```

The [local runner](../source/local_relational.py) converts the JSON to [NVIDIA SDM related tables](https://docs.nvidia.com/sdgm/structured-data-models/guides/kumo-relational). It includes the snapshot identifier in each join to keep repeated observations separate.
