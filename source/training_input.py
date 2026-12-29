"""Prepare equipment histories for an explicitly configured training program."""

import csv
import io
from collections import defaultdict
from datetime import timedelta
from itertools import groupby

if __package__:
    from . import maintenance_data, time_series
else:
    import maintenance_data
    import time_series


COLUMNS = {
    "transaction": ["machine_id", "timestamp", "event_type", "event_code"],
    "engine": ["machine_id", "model", "timestamp", "event_type", "event_code"],
}
EVENTS = (
    ("errors", "errorID", "warning"),
    ("maint", "comp", "replacement"),
    ("failures", "failure", "failure"),
)
MAXIMUM_BYTES = 1024 * 1024
MAXIMUM_ROWS = 10000


def columns_for(kind):
    if kind not in COLUMNS:
        raise ValueError("Choose transaction or engine.")
    return COLUMNS[kind]


def example(kind):
    """Read only verified public tables in the 60 days ending at the lab cutoff."""
    columns = columns_for(kind)
    directory = maintenance_data.DIRECTORY

    def records(name, header):
        path = directory / f"{name}.csv"
        maintenance_data.verify(path, maintenance_data.CHECKSUMS[name])
        return maintenance_data.records(directory, name, header)

    models = {}
    if kind == "engine":
        models = {
            key: model for key, model, _ in records("machines", "machineID model age")
        }
    end = maintenance_data.CUTOFF
    start = end - timedelta(days=60)
    rows = []
    for name, field, event_type in EVENTS:
        if kind == "transaction" and event_type == "failure":
            continue
        for date, machine, code in records(name, f"datetime machineID {field}"):
            if str(start) < date <= str(end):
                model = [models[machine]] if models else []
                rows.append([machine, *model, date, event_type, code])
    output = io.StringIO(newline="")
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(columns)
    writer.writerows(sorted(rows, key=lambda row: (int(row[0]), row[-3])))
    return output.getvalue()


def parse(kind, text):
    columns = columns_for(kind)
    if not isinstance(text, str) or len(text.encode("utf-8")) > MAXIMUM_BYTES:
        raise ValueError("Provide CSV text up to 1 MiB.")
    reader = csv.reader(
        io.StringIO(text.removeprefix("\ufeff"), newline=""), strict=True
    )
    if next(reader, None) != columns:
        raise ValueError(f"Expected CSV columns {','.join(columns)}.")
    allowed = ["warning", "replacement"]
    if kind == "engine":
        allowed.append("failure")
    histories = defaultdict(list)
    models = {}
    seen = set()
    for number, row in enumerate(reader, 1):
        if number > MAXIMUM_ROWS:
            raise ValueError(f"Use at most {MAXIMUM_ROWS} event rows.")
        if len(row) != len(columns) or any(
            not value.strip() or value != value.strip() or not value.isprintable()
            for value in row
        ):
            raise ValueError(
                f"Row {number} needs {len(columns)} complete fields without surrounding spaces."
            )
        machine = row[0]
        date, event_type, code = row[-3:]
        observed = str(time_series.timestamp(date, number))
        if event_type not in allowed:
            raise ValueError(
                f"Row {number} needs an event_type from {', '.join(allowed)}."
            )
        if kind == "engine" and models.setdefault(machine, row[1]) != row[1]:
            raise ValueError(
                f"Machine model changes at row {number}. Check the machine identifier."
            )
        key = (machine, observed, event_type, code)
        if key in seen:
            raise ValueError(
                f"Row {number} repeats an event for the same machine and time."
            )
        seen.add(key)
        histories[machine].append((observed, event_type, code))
    if not histories:
        raise ValueError("Include event rows after the CSV header.")
    for history in histories.values():
        history.sort()
    return histories, models


def sequences_for(histories):
    sequences = []
    for machine, history in histories.items():
        groups = []
        for observed, group in groupby(history, key=lambda event: event[0]):
            events = [
                {"event_type": kind, "event_code": code} for _, kind, code in group
            ]
            groups.append({"timestamp": observed, "events": events})
        sequences.append({"machine_id": machine, "groups": groups})
    if not any(len(item["groups"]) >= 2 for item in sequences):
        raise ValueError("Provide at least two distinct event times for one machine.")
    return sequences


def graph_for(histories, models):
    machines = [{"machine_id": key, "model": model} for key, model in models.items()]
    events = []
    failures = []
    for machine, history in histories.items():
        for observed, event_type, code in history:
            row = {"machine_id": machine, "timestamp": observed, "event_code": code}
            if event_type == "failure":
                failures.append(row)
            else:
                events.append({**row, "event_type": event_type})
    if not events or not failures:
        raise ValueError("Include failure outcomes and warning or replacement history.")
    return {"machines": machines, "events": events, "failures": failures}


def prepare(kind, text):
    """Validate a CSV and return JSON-compatible training inputs and a preview."""
    try:
        histories, models = parse(kind, text)
    except csv.Error as error:
        raise ValueError("Check the CSV quoting and field lengths.") from error
    summary = {
        "rows": sum(len(history) for history in histories.values()),
        "machines": len(histories),
        "start": min(history[0][0] for history in histories.values()),
        "end": max(history[-1][0] for history in histories.values()),
    }
    if kind == "transaction":
        sequences = sequences_for(histories)
        summary["timeGroups"] = sum(len(item["groups"]) for item in sequences)
        return {"kind": kind, "sequences": sequences}, summary
    graph = graph_for(histories, models)
    summary["failureRows"] = len(graph["failures"])
    return {"kind": kind, **graph}, summary
