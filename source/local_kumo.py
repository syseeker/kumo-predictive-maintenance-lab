"""Run the lab's Kumo Tabular classification request on a CPU, offline."""

import argparse
import hashlib
import json
import math
import os
import sys
from contextlib import redirect_stdout
from importlib.metadata import version
from pathlib import Path

REPOSITORY = "nvidia/Kumo-Tabular"
REVISION = "v1.0.1"
WEIGHTS = "small/classifier.pt"
SHA256 = "1ff91f484e19021aaf7d9eff6cc07e6d95a60b4aaad473e83e2ab2c3bfd2b617"


def checkpoint(prepare, repository, revision, weights, sha256):
    """Use a dedicated public-weight cache and allow downloads only at setup."""
    cache = Path(sys.prefix) / "huggingface" / "hub"
    os.environ["HF_HOME"] = str(cache.parent)
    os.environ["HF_HUB_CACHE"] = str(cache)
    os.environ["HF_HUB_OFFLINE"] = "0" if prepare else "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

    from huggingface_hub import hf_hub_download

    path = hf_hub_download(
        repository,
        weights,
        revision=revision,
        local_files_only=not prepare,
        token=False,
    )
    with open(path, "rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != sha256:
            raise ValueError(f"{repository} checkpoint checksum mismatch")


def inputs(request):
    """Accept the validated numeric columns and the binary target."""
    target = request["task"]["target"]
    context = request["context"]["instance_table"]
    query = request["predict"]["instance_table"]
    columns = query["columns"]
    if (
        request["model"] != "kumo-tabular"
        or request["task"]["kind"] != "classification"
        or target["column_name"] != "target_col"
        or target["positive_class"] != "yes"
        or target["classes"] != ["no", "yes"]
        or context["format"] != "arrays"
        or query["format"] != "arrays"
        or context["columns"] != [*columns, "target_col"]
        or not 2 <= len(columns) <= 33
        or columns[0] != "row_id"
        or len(set(columns)) != len(columns)
        or "target_col" in columns
    ):
        raise ValueError("Expected a lab Kumo Tabular classification request")

    rows = context["rows"]
    (example,) = query["rows"]
    width = len(columns)
    if len(example) != width or any(len(row) != width + 1 for row in rows):
        raise ValueError("Unexpected row width")
    labels = [row[-1] for row in rows]
    if set(labels) != {"no", "yes"}:
        raise ValueError("Expected both failure and non-failure examples")
    # Exclude synthetic row identifiers and never pass a query label.
    features = [row[1:-1] for row in rows] + [example[1:]]
    if any(
        type(x) not in (int, float) or not math.isfinite(x)
        for row in features
        for x in row
    ):
        raise ValueError("Expected finite numeric features")
    return features, labels


def predict(request):
    features, labels = inputs(request)
    checkpoint(False, REPOSITORY, REVISION, WEIGHTS, SHA256)
    import sdm
    import torch

    torch.set_num_threads(min(4, torch.get_num_threads()))
    x = sdm.TableTensor.from_tensor(
        torch.tensor(features, dtype=torch.float32),
        columns=request["predict"]["instance_table"]["columns"][1:],
    )
    y = sdm.TableTensor.from_columns(
        {"target_col": labels}, stypes={"target_col": "categorical"}
    )
    model = sdm.models.KumoTabular(task="classification", size="small", device="cpu")
    with torch.inference_mode():
        probabilities = model(
            x_context=x[:-1],
            y_context=y,
            x_query=x[-1:],
            num_estimators=1,
            generator=torch.Generator().manual_seed(42),
        )
    score = probabilities[:, "yes"].numerical.item()
    if not 0 <= score <= 1:
        raise ValueError("Kumo Tabular returned an invalid probability")
    return {
        "model": "kumo-tabular",
        "score": score,
        "version": version("structured-data-models"),
        "checkpoint": f"{REPOSITORY}@{REVISION}/{WEIGHTS}",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--prepare", action="store_true", help="Download public weights"
    )
    options = parser.parse_args()
    with redirect_stdout(sys.stderr):
        if options.prepare:
            checkpoint(True, REPOSITORY, REVISION, WEIGHTS, SHA256)
            return
        result = predict(json.load(sys.stdin))
    print(json.dumps(result, allow_nan=False))


if __name__ == "__main__":
    main()
