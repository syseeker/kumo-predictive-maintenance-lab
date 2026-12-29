"""Run one validated Kumo Relational request on a CPU with cached weights."""

import argparse
import json
import sys
from contextlib import redirect_stdout
from importlib.metadata import version

if __package__:
    from .local_kumo import checkpoint
    from .relational_input import INSTANCE, prepare, timestamp
else:
    from local_kumo import checkpoint
    from relational_input import INSTANCE, prepare, timestamp

REPOSITORY = "nvidia/Kumo-Relational"
REVISION = "v1.0.1"
WEIGHTS = "classifier.pt"
SHA256 = "0c2e35cc18303f0d3ddeaf04e9cab6ca3a8bd6ea17195ac0e42d47af4bcb2a2d"


def tensor(table, columns):
    import pyarrow as arrow
    import sdm

    values = {}
    types = {}
    for index, name in enumerate(table["columns"]):
        kind = columns[name].get("stype", "ID")
        entries = [row[index] for row in table["rows"]]
        if kind == "timestamp":
            entries = [timestamp(entry).replace(tzinfo=None) for entry in entries]
            kind = "datetime"
        # An empty list alone does not tell Arrow the type of a missing history.
        dtype = arrow.type_for_alias(columns[name]["dtype"])
        values[name] = arrow.array(entries, type=dtype)
        types[name] = kind.lower()
    return sdm.TableTensor.from_arrow(arrow.table(values), stypes=types)


def model_inputs(request, part):
    """Scope every join by snapshot to isolate repeated observations of one entity."""
    import sdm

    schema = request["schema"]
    block = request[part]
    task = tensor(block["instance_table"], schema["instance_table"]["columns"])
    tables = {
        name: tensor(table, schema["related_tables"][name]["columns"])
        for name, table in block["related_tables"].items()
    }
    relationships = []
    task_links = []
    for link in schema["relationships"]:
        keys = [INSTANCE, *link["source_columns"]]
        target = [INSTANCE, *link["target_columns"]]
        if "source_table" in link:
            relationships.append(
                {
                    "left_table": link["source_table"],
                    "left_columns": keys,
                    "right_table": link["target_table"],
                    "right_columns": target,
                }
            )
        else:
            task_links.append(
                {
                    "task_columns": keys,
                    "table": link["target_table"],
                    "table_columns": target,
                }
            )
    return task, sdm.RelatedTables(
        tables=tables, relationships=relationships, task_links=task_links
    )


def predict(payload):
    request, summary = prepare(payload)
    checkpoint(False, REPOSITORY, REVISION, WEIGHTS, SHA256)
    import sdm
    import torch

    torch.set_num_threads(min(4, torch.get_num_threads()))
    context, related_context = model_inputs(request, "context")
    query, related_query = model_inputs(request, "predict")
    target = summary["target"]
    model = sdm.models.KumoRelational(task="classification", device="cpu")
    with torch.inference_mode():
        probabilities = model(
            x_context=context.drop_columns(target),
            y_context=context[:, target],
            x_query=query,
            related_context_tables=related_context,
            related_query_tables=related_query,
            num_hops=1,
            generator=torch.Generator().manual_seed(42),
        )
    score = probabilities[:, "True"].numerical.item()
    if not 0 <= score <= 1:
        raise ValueError("Kumo Relational returned an invalid probability")
    return {
        "model": "kumo-relational",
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
