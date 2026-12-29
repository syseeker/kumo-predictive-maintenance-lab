"""Score one tabular example with engineering context using NVIDIA Kumo Labs TLP."""

import argparse
import hashlib
import json
import os
import sys
from contextlib import redirect_stdout
from importlib.metadata import version
from pathlib import Path

if __package__:
    from .local_kumo import inputs
else:
    from local_kumo import inputs


REPOSITORY = "nvidia/Kumo-Labs-Tabular-Language-Predictor"
REVISION = "v1"
COMMIT = "7845444f9c737d1110c06168ed271625f50e6290"
FILES = (
    "config.json",
    "lm/config.json",
    "lm/generation_config.json",
    "tokenizer/chat_template.jinja",
    "tokenizer/tokenizer_config.json",
)
WEIGHTS = {
    "lm/model.safetensors": (
        7947141904,
        "bd7ed7b911364e550daa7eabbd7eedcb3dc5919229d80d43ef454f33d7194ed1",
    ),
    "tabular.safetensors": (
        962493480,
        "6c39553b28b40531f2b9cbc52a9764b2b2a04bb8be5f6406fc93c45ad7593d9a",
    ),
    "tokenizer/tokenizer.json": (
        17077484,
        "623c34567aebb18582765289fbe23d901c62704d6518d71866e0e58db892b5b7",
    ),
}


def checkpoint(prepare=False):
    """Cache the version used internally by SDM and verify the published snapshot."""
    home = Path(sys.prefix) / "huggingface"
    os.environ.update(
        HF_HOME=str(home),
        HF_HUB_CACHE=str(home / "hub"),
        HF_HUB_OFFLINE="0" if prepare else "1",
        HF_HUB_DISABLE_IMPLICIT_TOKEN="1",
        HF_HUB_DISABLE_TELEMETRY="1",
    )
    from huggingface_hub import snapshot_download

    snapshot = Path(
        snapshot_download(
            REPOSITORY,
            revision=REVISION,
            allow_patterns=[*FILES, *WEIGHTS],
            local_files_only=not prepare,
            token=False,
        )
    )
    if snapshot.name != COMMIT:
        raise ValueError("Unexpected Kumo Labs TLP revision")
    for name in FILES:
        if not (snapshot / name).is_file():
            raise ValueError(f"Missing Kumo Labs TLP file {name}")
    for name, (size, digest) in WEIGHTS.items():
        path = snapshot / name
        if path.stat().st_size != size:
            raise ValueError(f"Incomplete Kumo Labs TLP file {name}")
        if prepare:
            with path.open("rb") as file:
                if hashlib.file_digest(file, "sha256").hexdigest() != digest:
                    raise ValueError(f"Kumo Labs TLP checksum mismatch for {name}")
    # Transformers 5.15.1 resolves the model configuration relative to the
    # tokenizer subfolder. NVIDIA ships that file only in the lm subfolder.
    config = snapshot / "tokenizer/config.json"
    if prepare and not config.exists():
        config.symlink_to("../lm/config.json")


def language_inputs(request):
    features, labels = inputs(request)
    names = request["predict"]["instance_table"]["columns"][1:]
    description = request.get("description")
    columns = request.get("columns", {})
    if not isinstance(description, str) or not description.strip():
        raise ValueError("Describe the table and prediction task")
    if not isinstance(columns, dict) or any(
        name not in names or not isinstance(text, str) or not text.strip()
        for name, text in columns.items()
    ):
        raise ValueError("Use nonempty descriptions keyed by feature name")
    # The model renders columns in mapping order. Keep the input order stable.
    context = {name: columns.get(name, "").strip() for name in names}
    return features, labels, description.strip(), context


def model_inputs(features, labels, description, columns, device):
    import sdm
    import torch

    x = sdm.TableTensor.from_tensor(
        torch.tensor(features, dtype=torch.float32, device=device),
        columns=list(columns),
    )
    y = sdm.TableTensor.from_columns(
        {"target_col": labels}, stypes={"target_col": "categorical"}, device=device
    )
    return {
        "x_context": x[:-1],
        "y_context": y,
        "x_query": x[-1:],
        "description": description,
        "column_descriptions": columns,
        "generator": torch.Generator(device).manual_seed(42),
    }


def predict(request):
    data = language_inputs(request)
    try:
        checkpoint()
    except FileNotFoundError:
        raise ValueError(
            "Missing Kumo Labs TLP files. Run source/local_language.py --prepare "
            "in the language environment as described in docs/language.md."
        ) from None
    import sdm
    import torch

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    if device.type == "cpu":
        torch.set_num_threads(min(4, torch.get_num_threads()))
    arguments = model_inputs(*data, device)
    model = sdm.models.KumoLabsTLP(device=device)
    with torch.inference_mode():
        probabilities = model(**arguments)
    score = probabilities[:, "yes"].numerical.item()
    if not 0 <= score <= 1:
        raise ValueError("Kumo Labs TLP returned an invalid probability")
    return {
        "model": "tabular-language-predictor",
        "score": score,
        "version": version("structured-data-models"),
        "checkpoint": f"{REPOSITORY}@{REVISION}",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--prepare",
        action="store_true",
        help="Download and verify 8.93 GB of public model files",
    )
    options = parser.parse_args()
    with redirect_stdout(sys.stderr):
        if options.prepare:
            checkpoint(prepare=True)
            return
        try:
            result = predict(json.load(sys.stdin))
        except ValueError as error:
            parser.error(str(error))
    print(json.dumps(result, allow_nan=False))


if __name__ == "__main__":
    main()
