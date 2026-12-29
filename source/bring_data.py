"""Validate and execute one in-memory lesson file. Never accept paths from uploads."""

import csv
import io
import json
import math
import os
import re
import subprocess
import sys
import uuid
from pathlib import Path

if __package__:
    from . import lab, relational_input, time_series, training_input
else:
    import lab
    import relational_input
    import time_series
    import training_input

LANGUAGE = "tabular-language-predictor"
SERIES = ("anomaly", "forecast")
TRAINING = ("transaction", "engine")
LIMIT = 350 * 1024
RUNNERS = {
    "tabular": ("kumo", "local_kumo.py"),
    "relational": ("kumo", "local_relational.py"),
    LANGUAGE: ("language", "local_language.py"),
    **{kind: (kind, "time_series.py", kind) for kind in SERIES},
}
DESCRIPTION = (
    "Each row summarizes one machine over a day. Age is measured in years. "
    "The target is yes when any component fails within the following 24 hours."
)


def example(kind):
    if kind in SERIES:
        return time_series.example(kind)
    if kind in TRAINING:
        return training_input.example(kind)
    if kind == "relational":
        return json.dumps(relational_input.example(), separators=(",", ":"))
    record = json.loads(lab.FILE.read_text())
    stream = io.StringIO()
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow([*lab.FEATURES, "target"])
    # Use one labeled morning in the language lesson to illustrate scarce labels.
    # Uploaded files always use all the validated rows.
    history = record["context"]
    writer.writerows(history[-100:] if kind == LANGUAGE else history)
    writer.writerow([*record["features"]["1"], ""])
    return stream.getvalue()


def prepare_table(text, identifier):
    reader = csv.reader(io.StringIO(text, newline=""), strict=True)
    header = next(reader, [])
    if not 2 <= len(header) <= 33 or header[-1] != "target":
        raise ValueError("Use 1 to 32 numeric columns and a final column named target.")
    if len(set(header)) != len(header) or any(
        not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,62}", name)
        or name in {"row_id", "target_col"}
        for name in header
    ):
        raise ValueError(
            "Use unique column names starting with a letter. Use only letters, numbers and underscores. Reserve row_id and target_col for the model."
        )
    labels = {"0": "no", "1": "yes", "no": "no", "yes": "yes"}
    context, query = [], None
    for number, cells in enumerate(reader, 2):
        if len(cells) != len(header):
            raise ValueError(
                f"Row {number} has a different number of fields from the header."
            )
        try:
            values = [float(cell) for cell in cells[:-1]]
            if any(not math.isfinite(v) or abs(v) > 1e30 for v in values):
                raise ValueError()
        except ValueError:
            raise ValueError(
                f"Check row {number}. Each feature must be a finite number."
            ) from None
        label = cells[-1].strip().lower()
        if not label:
            if query is not None:
                raise ValueError("Leave exactly one target blank for prediction.")
            query = values
            query_line = number
        elif label in labels:
            if len(context) >= 3000:
                raise ValueError("Use at most 3,000 labeled examples.")
            context.append([*values, labels[label]])
        else:
            raise ValueError(
                f"Use yes or no, or 1 or 0, for the target on row {number}."
            )
    if query is None:
        raise ValueError("Leave exactly one target blank for prediction.")
    positives = sum(row[-1] == "yes" for row in context)
    if not 0 < positives < len(context):
        raise ValueError("Include at least one labeled row for each outcome.")
    names = header[:-1]
    return lab.table_payload(context, query, names, identifier), {
        "contextRows": len(context),
        "positiveRows": positives,
        "columns": names,
        "queryLine": query_line,
        "positiveClass": "yes",
    }


def prepare(kind, text, identifier, description=""):
    if not isinstance(text, str) or not text.strip() or len(text.encode()) > LIMIT:
        raise ValueError("Choose a nonempty UTF-8 file up to 350 KiB.")
    text = text.removeprefix("\ufeff")
    if kind in TRAINING:
        return training_input.prepare(kind, text)
    if kind in SERIES:
        return time_series.prepare(kind, text)
    if kind == "relational":
        return relational_input.prepare(json.loads(text))
    if kind not in ("tabular", LANGUAGE):
        raise ValueError("Unknown lesson.")
    body, preview = prepare_table(text, identifier)
    if kind == LANGUAGE:
        if (
            not isinstance(description, str)
            or not 1 <= len(description.strip()) <= 1500
        ):
            raise ValueError(
                "Include a short description of the columns and the meaning of yes."
            )
        body["description"] = description.strip()
    return body, preview


def execute_local(kind, wire):
    if kind in TRAINING:
        runner = Path(os.getenv("KUMO_" + kind.upper() + "_RUNNER", ""))
        if (
            not runner.is_absolute()
            or not runner.is_file()
            or not os.access(runner, os.X_OK)
        ):
            raise ValueError(
                "Configure an executable training runner first. See docs/training.md."
            )
        command = [str(runner)]
    else:
        environment, script, *args = RUNNERS[kind]
        command = [
            str(lab.ROOT / f".venv-{environment}/bin/python"),
            str(lab.ROOT / "source" / script),
            *args,
        ]
    # A local runner sees only its input and runtime settings, never the hosted credentials.
    allowed = (
        "PATH",
        "HOME",
        "LANG",
        "LC_ALL",
        "LD_LIBRARY_PATH",
        "CUDA_VISIBLE_DEVICES",
        "TMPDIR",
    )
    try:
        process = subprocess.run(
            command,
            cwd=lab.ROOT,
            input=wire,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env={k: os.environ[k] for k in allowed if k in os.environ},
            check=True,
            timeout=480,
        )
        output = json.loads(process.stdout)
        if kind in TRAINING:
            job = output["jobId"]
            if not isinstance(job, str) or not re.fullmatch(r"[\w.-]{1,128}", job):
                raise ValueError()
            return {"jobId": job}
        model = LANGUAGE if kind == LANGUAGE else "kumo-" + kind
        if output["model"] != model:
            raise ValueError()
        if kind in SERIES:
            if not isinstance(output["result"], list) or not output["result"]:
                raise ValueError()
            return {"model": model, "result": output["result"]}
        score = output["score"]
        if type(score) not in (int, float) or not 0 <= score <= 1:
            raise ValueError()
        return {
            "model": model,
            "score": score,
            "version": output["version"],
            "checkpoint": output["checkpoint"],
        }
    except subprocess.TimeoutExpired:
        raise ValueError(
            "Run timed out. Check the runner before retrying or use a smaller file."
        ) from None
    except (KeyError, OSError, ValueError, TypeError, subprocess.SubprocessError):
        raise ValueError(
            "No valid result from the local runner. Check model files, runtime and input limits."
        ) from None


def handle(data):
    kind = data["kind"]
    action = data["action"]
    if kind not in (*RUNNERS, *TRAINING):
        raise ValueError("Unknown lesson.")
    if action == "example":
        return {
            "text": example(kind),
            "description": DESCRIPTION if kind == LANGUAGE else "",
        }
    identifier = str(uuid.uuid4())
    payload, preview = prepare(
        kind, data["text"], identifier, data.get("description", "")
    )
    if action == "validate":
        return {"summary": preview}
    if action != "run":
        raise ValueError("Unknown operation.")
    wire = json.dumps(payload, separators=(",", ":"), allow_nan=False).encode()
    if data["engine"] == "hosted" and kind in ("tabular", "relational"):
        score, _ = lab.hosted(wire, payload["model"])
        result = {"score": score, "model": payload["model"]}
    elif data["engine"] == "local":
        result = execute_local(kind, wire)
    else:
        raise ValueError("Unsupported execution mode.")
    return {
        "summary": preview,
        "request": identifier,
        "engine": data["engine"],
        **result,
    }


if __name__ == "__main__":
    try:
        response = handle(json.load(sys.stdin))
        print(json.dumps(response, allow_nan=False))
    except (
        json.JSONDecodeError,
        csv.Error,
        RecursionError,
        UnicodeError,
        TypeError,
        KeyError,
        OverflowError,
    ):
        print(
            json.dumps(
                {"error": "Invalid input. Compare the file with the Microsoft example."}
            )
        )
    except ValueError as error:
        print(json.dumps({"error": str(error)[:260]}))
