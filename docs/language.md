# Add engineering context to a Tabular prediction

Use the [NVIDIA Kumo Labs Tabular Language Predictor](https://docs.nvidia.com/sdgm/structured-data-models/models/tlp) to test whether explaining a feature changes the predicted probability of a failure. The model combines a numerical table with a description of the task and optional explanations of the columns. The lab returns the probability of `yes`.

## Prepare a request without weights

Step 8 uses the latest **100 labeled machine-days** from the [Microsoft simulation recording](../recordings/microsoft.json) to show what happens when few labels are available. Two have a failure in the following day. The query remains Machine 1 at 06:00 on 19 April 2015. The description must contain only information available at the prediction cutoff. Leave out future work orders, inspections and outcomes.

To prepare the built-in request from the repository root, run the following commands.

```sh
mkdir -p runs
.venv/bin/python - <<'PY' > runs/language-example.json
import json
from source import bring_data

request, _ = bring_data.prepare(
    bring_data.LANGUAGE,
    bring_data.example(bring_data.LANGUAGE),
    "language-example",
    bring_data.DESCRIPTION,
)
print(json.dumps(request))
PY
```

To check the request independently of the model, run the validator. It prints the number of labeled rows, query rows and features.

```sh
.venv/bin/python -c 'import json, sys; from source.local_language import language_inputs; x, y, _, columns = language_inputs(json.load(sys.stdin)); print(len(y), len(x) - len(y), len(columns))' < runs/language-example.json
```

For another table, use the lab's CSV importer with 1 to 32 numerical features, up to 3,000 labeled rows including both outcomes, and a single row with a blank `target`. Enter a description of the engineering task and the meaning of a positive outcome. The importer accepts `no` and `yes` or `0` and `1`. It creates the normalized `kumo-tabular` request above. The [runner](../source/local_language.py) discards `row_id` and uses `target_col` only for labeled examples.

## Set up the optional model

The public [v1 model files](https://huggingface.co/nvidia/Kumo-Labs-Tabular-Language-Predictor/tree/v1) need about 8.93 GB of disk space in addition to the Python packages. Both the short and full examples used over 10 GiB of resident memory in CPU trials. This setup keeps the [language model dependencies](https://docs.nvidia.com/sdgm/structured-data-models/guides/tlp) separate from the Tabular environment because their Hugging Face Hub versions differ. Skip setup if the environment and model are already present.

```sh
uv venv --python 3.12 .venv-language
uv pip install --python .venv-language/bin/python --torch-backend cpu \
  torch==2.16.0+cpu pandas==3.1.2 structured-data-models==0.4.0 \
  transformers==5.15.1 accelerate==1.16.0 huggingface-hub==1.33.0
.venv-language/bin/python source/local_language.py --prepare
```

The setup command downloads the model without a token. It checks the pinned revision and SHA-256 digests for both weight files and the tokenizer. Transformers 5.15.1 looks for the language model configuration inside the tokenizer directory, so setup links `tokenizer/config.json` to the supplied `lm/config.json` in the local cache. The example uses CPU PyTorch. With a compatible CUDA build of PyTorch, the runner selects the available GPU automatically.

## Score the example offline

```sh
.venv-language/bin/python source/local_language.py < runs/language-example.json
```

The runner reads the cached files from `.venv-language/huggingface`. It returns `model`, `score`, the Structured Data Models library `version` and the `checkpoint`. No hosted key is required. In a CPU check with these 100 rows, the v1 model returned a `yes` score of **0.5927** for Machine 1. The run took 129 seconds and used about 10.6 GiB of resident memory. Performance varies with hardware.

## Use the full 3,000-row history

For the same historical rows as the Tabular lesson, upload its sample CSV in Step 8 of the language lesson. Keep the description unchanged. To run the full history from the command line instead, use the following command. Allow several minutes on a CPU.

```sh
.venv/bin/python - <<'PY' | .venv-language/bin/python source/local_language.py
import json
from source import bring_data

request, _ = bring_data.prepare(
    bring_data.LANGUAGE,
    bring_data.example("tabular"),
    "language-full-history",
    bring_data.DESCRIPTION,
)
print(json.dumps(request))
PY
```

With the same query and built-in task description, the full 3,000-row example returned a score of 0.867036 on CPU. The shorter example scored 0.592667. The two contexts contain different machine histories and class proportions. This single comparison cannot establish which context produces better predictions.

## Test the effect of one explanation

Run the same request again after adding the following line before `print(json.dumps(request))`.

```python
request["columns"] = {"error_count": "Warnings recorded during the preceding 24 hours."}
```

Keep the task description, data and cutoff unchanged. Any difference measures sensitivity to that explanation for one machine. To assess whether explanations improve predictions, compare outcomes across held-out machine-days.
