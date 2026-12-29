"""Rebuild the Microsoft simulation, replay XGBoost, or request one Kumo prediction."""

import argparse
import hashlib
import http.client
import json
import math
import os
import urllib.error
import urllib.request
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path

if __package__:
    from . import maintenance_data
else:
    import maintenance_data


ROOT = Path(__file__).resolve().parents[1]
DATA = maintenance_data.DIRECTORY
FILE = ROOT / "recordings/microsoft.json"
PUBLIC = "https://ai.api.nvidia.com/v1/structured-data/nvidia/kumo-tabular/predictions"
CUTOFF = maintenance_data.CUTOFF
DAY = timedelta(days=1)
MACHINES = range(1, maintenance_data.MACHINE_COUNT + 1)
CONTEXT_DAYS = 30
BACKTEST_DAYS = 14
FEATURES = [
    "age_years",
    "mean_voltage",
    "mean_rotation",
    "mean_pressure",
    "mean_vibration",
    "error_count",
]
SETTINGS = {
    "objective": "binary:logistic",
    "max_depth": 3,
    "learning_rate": 0.08,
    "seed": 42,
    "nthread": 1,
}
ROUNDS = 60
# Fingerprint the four source tables used by the classifier. Replacement records
# often coincide with failures and do not enter either model.
COLUMNS = {
    "machines": "machineID model age",
    "readings": "datetime machineID volt rotate pressure vibration",
    "errors": "datetime machineID errorID",
    "failures": "datetime machineID failure",
}
DIGESTS = {name: maintenance_data.CHECKSUMS[name] for name in COLUMNS}


def records(name):
    maintenance_data.verify(DATA / f"{name}.csv", DIGESTS[name])
    return maintenance_data.records(DATA, name, COLUMNS[name])


def window_end(timestamp):
    """Bucket events into (previous 06:00, 06:00], including the final hour."""
    return CUTOFF - ((CUTOFF - timestamp) // DAY) * DAY


def context_times(cutoff):
    # The most recent label must finish strictly before the prediction time.
    return [cutoff - days * DAY for days in range(CONTEXT_DAYS + 1, 1, -1)]


def history():
    first_backtest = CUTOFF - (BACKTEST_DAYS + 1) * DAY
    first_snapshot = context_times(first_backtest)[0]
    ages = {int(machine): int(age) for machine, _, age in records("machines")}
    errors = Counter(
        (window_end(datetime.fromisoformat(time)), int(machine))
        for time, machine, _ in records("errors")
        if datetime.fromisoformat(time) <= CUTOFF
    )
    # Multiple component failures still make one positive machine-day.
    failures = {
        (window_end(datetime.fromisoformat(time)), int(machine))
        for time, machine, _ in records("failures")
        if datetime.fromisoformat(time) < CUTOFF
    }
    windows = defaultdict(list)
    for time, machine, *values in records("readings"):
        timestamp = datetime.fromisoformat(time)
        if first_snapshot - DAY < timestamp <= CUTOFF:
            key = window_end(timestamp), int(machine)
            windows[key].append((timestamp, list(map(float, values))))

    snapshots = {}
    for (end, machine), readings in windows.items():
        times, values = zip(*readings)
        if len(times) != 24 or any(
            time != end - timedelta(hours=23 - index)
            for index, time in enumerate(times)
        ):
            raise ValueError("Expected 24 consecutive hourly readings")
        means = [round(math.fsum(column) / 24, 6) for column in zip(*values)]
        snapshots[end, machine] = [ages[machine], *means, errors[end, machine]]
    return snapshots, failures


def training_context(snapshots, failures, cutoff):
    return [
        [
            *snapshots[time, machine],
            "yes" if (time + DAY, machine) in failures else "no",
        ]
        for time in context_times(cutoff)
        for machine in MACHINES
    ]


def baseline(context, examples):
    import numpy as np
    import xgboost

    matrix = xgboost.DMatrix(
        np.array([row[:-1] for row in context]),
        label=np.array([int(row[-1] == "yes") for row in context]),
        nthread=1,
    )
    model = xgboost.train(SETTINGS, matrix, ROUNDS)
    predictions = model.inplace_predict(np.array(examples))
    return {
        str(machine): round(float(score), 6)
        for machine, score in zip(MACHINES, predictions, strict=True)
    }


def prepare():
    import xgboost

    snapshots, failures = history()
    backtest = []
    # Refit at each historical cutoff. Each next-day outcome is held out of that fit.
    for days in range(BACKTEST_DAYS + 1, 1, -1):
        time = CUTOFF - days * DAY
        scores = baseline(
            training_context(snapshots, failures, time),
            [snapshots[time, machine] for machine in MACHINES],
        )
        backtest.append(
            {
                "cutoff": time.isoformat(),
                "scores": scores,
                "machinesWithFailure": [
                    machine for machine in MACHINES if (time + DAY, machine) in failures
                ],
            }
        )

    context = training_context(snapshots, failures, CUTOFF)
    examples = {str(machine): snapshots[CUTOFF, machine] for machine in MACHINES}
    times = context_times(CUTOFF)
    record = {
        "dataset": "Microsoft Predictive Maintenance",
        "sha256": DIGESTS,
        "model": "XGBoost",
        "version": xgboost.__version__,
        "settings": {**SETTINGS, "rounds": ROUNDS},
        "cutoff": CUTOFF.isoformat(),
        "windowHours": 24,
        "horizonHours": 24,
        "featureNames": FEATURES,
        "trainingStart": times[0].isoformat(),
        "trainingEnd": times[-1].isoformat(),
        "labelsThrough": (times[-1] + DAY).isoformat(),
        "contextRows": len(context),
        "positiveRows": sum(row[-1] == "yes" for row in context),
        "context": context,
        "features": examples,
        "scores": baseline(context, list(examples.values())),
        "backtest": backtest,
    }
    FILE.parent.mkdir(exist_ok=True)
    FILE.write_text(json.dumps(record, separators=(",", ":"), allow_nan=False) + "\n")


def payload(record, row, request_id):
    """Construct a single-table request with synthetic row identifiers."""

    def numeric(values):
        if len(values) != len(FEATURES) or not all(
            type(value) in (int, float) and math.isfinite(value) for value in values
        ):
            raise ValueError("Expected six numeric features")
        return values

    context = record["context"]
    if len(context) != CONTEXT_DAYS * len(MACHINES) or any(
        example[-1] not in ("no", "yes") for example in context
    ):
        raise ValueError("Expected a complete labeled context")

    for example in context:
        numeric(example[:-1])
    return table_payload(
        context,
        numeric(row),
        FEATURES,
        request_id,
        integers=("age_years", "error_count"),
    )


def table_payload(context, row, features, request_id, integers=()):
    """Serialize an already validated binary classification table."""
    fields = {
        name: {
            "dtype": "int64" if name in integers else "float64",
            "stype": "numerical",
        }
        for name in features
    }
    fields["row_id"] = {"dtype": "string", "stype": "ID"}
    fields["target_col"] = {"dtype": "string", "stype": "categorical"}

    def table(rows, labeled):
        columns = ["row_id", *features] + (["target_col"] if labeled else [])
        return {
            "instance_table": {"format": "arrays", "columns": columns, "rows": rows},
            "related_tables": {},
        }

    return {
        "model": "kumo-tabular",
        "task": {
            "kind": "classification",
            "target": {
                "column_name": "target_col",
                "dtype": "string",
                "classes": ["no", "yes"],
                "positive_class": "yes",
            },
        },
        "schema": {
            "instance_table": {"columns": fields, "primary_key": "row_id"},
            "related_tables": {},
            "relationships": [],
        },
        "context": table(
            [[f"ctx-{index}", *example] for index, example in enumerate(context)],
            True,
        ),
        "predict": table([["q-0", *row]], False),
        "output": {"fields": ["prediction", "probabilities"]},
        "metadata": {"request_id": request_id},
    }


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def hosted(body, model="kumo-tabular"):
    if model not in ("kumo-tabular", "kumo-relational"):
        raise ValueError("Unsupported hosted model.")
    prefix = "KUMO" if model == "kumo-tabular" else "KUMO_RELATIONAL"
    private = prefix + "_ENDPOINT" in os.environ
    url = os.getenv(prefix + "_ENDPOINT", PUBLIC.replace("kumo-tabular", model))
    key = os.getenv(prefix + "_API_KEY" if private else "NVIDIA_API_KEY")
    if not key or not url.startswith("https://"):
        raise ValueError("Configure an HTTPS endpoint and its own server credential.")
    try:
        request = urllib.request.Request(
            url,
            body,
            {
                "Authorization": "Bearer " + key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )
        with urllib.request.build_opener(NoRedirect).open(
            request, timeout=35
        ) as response:
            result = json.load(response)
            (prediction,) = result["predictions"]
            if (
                result.get("model") != model
                or type(prediction["row_index"]) is not int
                or prediction["row_index"] != 0
            ):
                raise ValueError()
            score = prediction["probabilities"][
                "yes" if model == "kumo-tabular" else "true"
            ]
            if type(score) not in (int, float) or not 0 <= score <= 1:
                raise ValueError()
            return score, result.get("id")
    except urllib.error.HTTPError as error:
        with error:
            try:
                reason = error.read(4096)
            except (OSError, AttributeError):
                reason = b""
        if b"DEGRADED function cannot be invoked" in reason:
            raise ValueError(
                "The hosted model is degraded and cannot be invoked. Try again later."
            ) from None
        raise ValueError(
            f"Prediction service returned HTTP {error.code}. Check access and limits."
        ) from None
    except (OSError, http.client.HTTPException, KeyError, ValueError, TypeError):
        raise ValueError(
            "Endpoint unavailable or incompatible with "
            + ("Kumo Tabular" if model == "kumo-tabular" else "Kumo Relational")
            + ". No fallback attempted."
        ) from None


def run(record, machine, live=False):
    if machine not in MACHINES:
        raise ValueError("Choose a machine from 1 through 100")
    row = record["features"][str(machine)]
    result = {
        "machine": machine,
        "cutoff": record["cutoff"],
        "dataset": record["dataset"],
        "horizonHours": record["horizonHours"],
        "windowHours": record["windowHours"],
        "features": row,
        "featureNames": FEATURES,
        "model": record["model"],
        "version": record["version"],
        "contextRows": len(record["context"]),
        "score": record["scores"][str(machine)],
    }
    if live:
        identifier = str(uuid.uuid4())
        body = json.dumps(
            payload(record, row, identifier), separators=(",", ":")
        ).encode()
        score, service_id = hosted(body)
        result.update(
            model="kumo-tabular",
            version="service managed",
            score=score,
            request=identifier,
            serviceRequest=service_id,
            requestSha256=hashlib.sha256(body).hexdigest(),
            trainingStart=record["trainingStart"],
            trainingEnd=record["trainingEnd"],
            positiveClass="yes",
            bytes=len(body),
            endpoint="configured" if "KUMO_ENDPOINT" in os.environ else "public",
        )
        directory = ROOT / "runs"
        directory.mkdir(exist_ok=True)
        (directory / f"{identifier}.json").write_text(json.dumps(result))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser(
        "prepare", help="Train XGBoost and rebuild the offline recording"
    )
    actions.add_parser("replay", help="Read one offline XGBoost score").add_argument(
        "--machine", type=int, default=1
    )
    actions.add_parser(
        "predict", help="Send one row and its historical context to Kumo Tabular"
    ).add_argument("--machine", type=int, required=True)
    args = parser.parse_args()
    try:
        if args.action == "prepare":
            prepare()
        else:
            print(
                json.dumps(
                    run(
                        json.loads(FILE.read_text()),
                        args.machine,
                        args.action == "predict",
                    )
                )
            )
    except (ValueError, KeyError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
