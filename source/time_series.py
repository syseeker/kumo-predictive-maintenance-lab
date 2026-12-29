"""Validate hourly readings and run Kumo Forecast or Kumo Anomaly locally."""

import argparse
import csv
import hashlib
import io
import json
import math
import os
import re
import sys
from contextlib import redirect_stdout
from datetime import datetime
from itertools import islice
from pathlib import Path

if __package__:
    from . import maintenance_data
else:
    import maintenance_data


COLUMNS = {
    "forecast": ["timestamp", "vibration"],
    "anomaly": ["timestamp", "voltage", "rotation", "pressure", "vibration"],
}
FORECAST_HISTORY = 512
FORECAST_HORIZON = 24
ANOMALY_WINDOW = 100
MAXIMUM_ROWS = 4096
MAXIMUM_BYTES = 1024 * 1024
HOUR = maintenance_data.HOUR

# Only these published files can be loaded. Both packages deserialize pickle
# artifacts, so verify the bytes before calling the model library.
WEIGHTS = {
    "forecast": [
        (
            "nvidia/Kumo-Forecast",
            "402caa11b7ff585141e912c6743026141f648892",
            {
                "run8_best_model_cr.pt": "bdc362f98872b45214aebf50b0d23b713ffcee7c7a368451c24b8abcc8c755a7",
                "standardizer.pkl": "4becbf64aa6148188f384ffdba439bb9969adbb12778f8c12aed00464acf8aef",
            },
        ),
        (
            "AutonLab/MOMENT-1-large",
            "ca58581bc7bea2ebed4e80dc0a3e4b8b609c6ecc",
            {
                "config.json": "b0111650e8718e31d7e89575666aa3e140747d35279ec1a7c9f6ed7616c29433",
                "model.safetensors": "a56928052ac6f5d09b97c3834bea6ce3aef9f02b513b5fac98954e7377801572",
            },
        ),
    ],
    "anomaly": [
        (
            "nvidia/Kumo-Anomaly",
            "5724bc9d0459c1cc8b114a67288925298ed380c8",
            {
                "final_model.pth": "e7c2c06ac290d5ad42c8528caaefea3e6e0cb3d77227d2eca79f81ee427811a5",
                "curriculum_medium.yaml": "55126057a54e61f949d395d1d6e7d635ddb988e3273f4c23e120a3c30d833ffa",
            },
        ),
    ],
}


def columns_for(kind):
    if kind not in COLUMNS:
        raise ValueError("Choose forecast or anomaly.")
    return COLUMNS[kind]


def example(kind):
    """Use Machine 1's original precision through the lesson's cutoff."""
    lines = [",".join(columns_for(kind))]
    end = (maintenance_data.CUTOFF - maintenance_data.FIRST_READING) // HOUR + 1
    count = FORECAST_HISTORY if kind == "forecast" else ANOMALY_WINDOW
    path = maintenance_data.DIRECTORY / "hourly" / "1.csv"
    with path.open(encoding="ascii") as stream:
        for number, line in enumerate(islice(stream, end - count, end), end - count):
            timestamp = maintenance_data.FIRST_READING + number * HOUR
            readings = line.strip().split(",")
            if len(readings) != 4:
                raise ValueError("Expected four sensor readings for Machine 1.")
            values = readings[-1] if kind == "forecast" else ",".join(readings)
            lines.append(f"{timestamp},{values}")
    if len(lines) != count + 1:
        raise ValueError("Incomplete Microsoft example. Prepare the lab data again.")
    return "\n".join(lines) + "\n"


def timestamp(value, number):
    if isinstance(value, str) and re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}[ T][0-9]{2}:[0-9]{2}(:[0-9]{2})?", value
    ):
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            pass
    raise ValueError(f"Row {number} needs a timestamp like 2015-04-19 06:00:00.")


def reading(value, number, column):
    try:
        if type(value) in (str, int, float):
            result = float(value)
            if abs(result) <= 3.4028234663852886e38:  # finite float32 range
                return result
    except (OverflowError, ValueError):
        pass
    raise ValueError(f"Row {number} needs a finite numeric reading for {column}.")


def validate(kind, columns, rows):
    expected = columns_for(kind)
    if columns != expected:
        raise ValueError(f"Expected CSV columns {','.join(expected)}.")
    history = []
    previous = None
    for number, row in enumerate(rows, 1):
        if number > MAXIMUM_ROWS:
            raise ValueError(f"Use at most {MAXIMUM_ROWS} hourly readings.")
        if not isinstance(row, list) or len(row) != len(expected):
            raise ValueError(f"Row {number} needs {len(expected)} fields.")
        current = timestamp(row[0], number)
        if previous is not None and current - previous != HOUR:
            raise ValueError(
                f"Row {number} must be exactly one hour after the previous row."
            )
        values = [
            reading(value, number, column)
            for column, value in zip(expected[1:], row[1:], strict=True)
        ]
        history.append([str(current), *values])
        previous = current
    minimum = FORECAST_HISTORY if kind == "forecast" else ANOMALY_WINDOW
    if len(history) < minimum:
        raise ValueError(f"Provide at least {minimum} consecutive hourly readings.")
    if kind == "forecast" and previous > datetime.max - FORECAST_HORIZON * HOUR:
        raise ValueError("The final timestamp leaves no room for a 24-hour forecast.")
    return history


def prepare(kind, text):
    """Prepare the request without importing the optional model dependencies."""
    if not isinstance(text, str) or len(text.encode("utf-8")) > MAXIMUM_BYTES:
        raise ValueError("Provide CSV text up to 1 MiB.")
    reader = csv.reader(
        io.StringIO(text.removeprefix("\ufeff"), newline=""), strict=True
    )
    try:
        columns = next(reader, None)
        history = validate(kind, columns, reader)
    except csv.Error as error:
        raise ValueError("Check the CSV quoting and field lengths.") from error
    inputs = history[-FORECAST_HISTORY:] if kind == "forecast" else history
    summary = {
        "rows": len(history),
        "columns": columns,
        "start": inputs[0][0],
        "end": inputs[-1][0],
        "inputRows": len(inputs),
        "outputRows": FORECAST_HORIZON if kind == "forecast" else len(inputs),
    }
    return {"columns": columns, "rows": inputs}, summary


def model_files(kind, download=False):
    directory = Path(sys.prefix) / "weights"
    os.environ["HF_HOME"] = str(Path(sys.prefix) / "huggingface")
    os.environ.setdefault("MPLCONFIGDIR", str(Path(sys.prefix) / "matplotlib"))
    os.environ["HF_HUB_OFFLINE"] = "0" if download else "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    for repository, revision, files in WEIGHTS[kind]:
        for name, digest in files.items():
            if download:
                from huggingface_hub import hf_hub_download

                hf_hub_download(
                    repository,
                    name,
                    revision=revision,
                    local_dir=directory,
                    token=False,
                )
            path = directory / name
            if not path.is_file():
                raise ValueError(
                    f"Missing {name}. Run the {kind} setup in docs/time-series.md."
                )
            with path.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
                    raise ValueError(f"Checkpoint checksum mismatch for {name}.")
    return directory


def forecast(frame, directory):
    from sdk.forecasting import ForecastingConfig, perform_forecasting

    config = ForecastingConfig(
        target_column="vibration",
        seq_len=FORECAST_HISTORY,
        forecast_horizon=FORECAST_HORIZON,
        local_files_only=True,
        model_name=str(directory),
        ckpt=str(directory / "run8_best_model_cr.pt"),
        standardizer_pkl=str(directory / "standardizer.pkl"),
    )
    output = perform_forecasting(df=frame, config=config)
    dates = output["timestamp"].tolist()
    values = output["vibration_forecast"].tolist()
    cutoff = datetime.fromisoformat(frame["timestamp"].iloc[-1])
    expected = [cutoff + offset * HOUR for offset in range(1, FORECAST_HORIZON + 1)]
    if (
        dates != expected
        or len(values) != FORECAST_HORIZON
        or not all(map(math.isfinite, values))
    ):
        raise ValueError("Kumo Forecast returned invalid timestamps or values.")
    return [
        {"timestamp": str(date), "forecast": float(value)}
        for date, value in zip(expected, values, strict=True)
    ]


def anomaly(frame, directory):
    from sdk.anomaly_analysis import perform_anomaly_analysis_with_diffusion

    output = perform_anomaly_analysis_with_diffusion(
        df=frame.drop(columns=["timestamp"]),
        threshold_strategy="scs",
        nsample=15,
        model_path=str(directory / "final_model.pth"),
        model_config_path=str(directory / "curriculum_medium.yaml"),
    )
    if not output.index.equals(frame.index):
        raise ValueError("Kumo Anomaly returned a different set of rows.")
    results = []
    for date, score, flag in zip(
        frame["timestamp"], output["MAE"], output["Anomaly"], strict=True
    ):
        if not math.isfinite(score) or score < 0 or flag not in (0, 1):
            raise ValueError("Kumo Anomaly returned an invalid score or flag.")
        results.append(
            {"timestamp": date, "score": float(score), "flagged": bool(flag)}
        )
    return results


def predict(kind, payload):
    if (
        not isinstance(payload, dict)
        or set(payload) != {"columns", "rows"}
        or not isinstance(payload["rows"], list)
    ):
        raise ValueError("Expected a table with columns and rows.")
    rows = validate(kind, payload["columns"], payload["rows"])
    if kind == "forecast":
        rows = rows[-FORECAST_HISTORY:]
    directory = model_files(kind)
    import pandas
    import torch

    torch.set_num_threads(min(4, torch.get_num_threads()))
    frame = pandas.DataFrame(rows, columns=payload["columns"])
    run = forecast if kind == "forecast" else anomaly
    return {"model": f"kumo-{kind}", "result": run(frame, directory)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kind", choices=COLUMNS)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--prepare", action="store_true", help="Download public weights")
    mode.add_argument(
        "--example", action="store_true", help="Run Machine 1 through the lesson cutoff"
    )
    options = parser.parse_args()
    with redirect_stdout(sys.stderr):
        if options.prepare:
            model_files(options.kind, download=True)
            return
        if options.example:
            payload, _ = prepare(options.kind, example(options.kind))
        else:
            data = sys.stdin.buffer.read(MAXIMUM_BYTES + 1)
            if len(data) > MAXIMUM_BYTES:
                parser.error("The input exceeds 1 MiB.")
            payload = json.loads(data)
        result = predict(options.kind, payload)
    print(json.dumps(result, allow_nan=False))


if __name__ == "__main__":
    main()
