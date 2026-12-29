"""Prepare Microsoft's simulated predictive maintenance data for local exploration."""

import argparse
import csv
import hashlib
import json
import math
import shutil
import urllib.request
from datetime import datetime, timedelta
from itertools import groupby
from pathlib import Path
from tempfile import TemporaryDirectory

DIRECTORY = Path(__file__).resolve().parents[1] / "data" / "microsoft"
SOURCE = (
    "https://raw.githubusercontent.com/microsoft/sqlworkshops/master/"
    "SQLServerAndAzureMachineLearning/ML%20Services%20for%20SQL%20Server/data/"
)
# SHA-256 over the original CSV bytes with CRLF converted to LF.
CHECKSUMS = {
    "machines": "711f25f2e88ebd77ba1633f347edb0fd8144bfd7a1ff1ba30fe245e7e04dafb0",
    "readings": "e580dec49d9088a3657b11a6f1b5dc99641af360597d0a6f0ea001aed1bcca3b",
    "errors": "585ce81fe71a71091f554045fd31de5fdfbda959150f2f76b26f8901c3b4e812",
    "maint": "a1e853a87d4f94badf92597b8665e7059e432272e6c9a1006f8476466ac4c639",
    "failures": "6715d70a5fdd71196be4c98bbc9075438869270a0893f0b3b3f945dbef9bc59f",
}
BASE = datetime(2015, 1, 1)
FIRST_READING = datetime(2015, 1, 1, 6)
CUTOFF = datetime(2015, 4, 19, 6)
HOUR = timedelta(hours=1)
MACHINE_COUNT = 100
READING_COUNT = 8761
EVENT_TABLES = (
    # Source table, code column, event kind, code prefix, highest code, row count.
    ("errors", "errorID", 2, "error", 5, 3919),
    ("maint", "comp", 3, "comp", 4, 3286),
    ("failures", "failure", 4, "comp", 4, 761),
)


def verify(path, checksum):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for line in stream:
            digest.update(line.replace(b"\r\n", b"\n"))
    if digest.hexdigest() != checksum:
        raise ValueError(f"Unexpected SHA-256 checksum for {path.name}")


def ensure_source(directory, name, checksum):
    path = directory / f"{name}.csv"
    if path.exists():
        verify(path, checksum)
        return
    table = "telemetry" if name == "readings" else name
    with TemporaryDirectory(dir=directory) as temporary:
        download = Path(temporary) / path.name
        with (
            urllib.request.urlopen(f"{SOURCE}PdM_{table}.csv", timeout=90) as response,
            download.open("wb") as output,
        ):
            shutil.copyfileobj(response, output)
        verify(download, checksum)
        download.replace(path)


def records(directory, name, columns):
    with (directory / f"{name}.csv").open(encoding="ascii", newline="") as stream:
        reader = csv.reader(stream)
        if next(reader, None) != columns.split():
            raise ValueError(f"Unexpected columns in {name}.csv")
        yield from reader


def machines(directory):
    # Only this lookup uses the original one-based machine IDs as array indices.
    result = [None]
    for identifier, model, age in records(directory, "machines", "machineID model age"):
        if (
            int(identifier) != len(result)
            or model not in {"model1", "model2", "model3", "model4"}
            or int(age) < 0
        ):
            raise ValueError(f"Invalid metadata for machine {identifier}")
        result.append([int(model[-1]), int(age)])
    if len(result) != MACHINE_COUNT + 1:
        raise ValueError("Incomplete machine list")
    return result


def events(directory):
    result = []
    for name, column, kind, prefix, maximum, count in EVENT_TABLES:
        codes = {f"{prefix}{number}": number for number in range(1, maximum + 1)}
        start = len(result)
        for timestamp, identifier, code in records(
            directory, name, f"datetime machineID {column}"
        ):
            elapsed = datetime.fromisoformat(timestamp) - BASE
            machine = int(identifier)
            if elapsed % HOUR or not 1 <= machine <= MACHINE_COUNT or code not in codes:
                raise ValueError(f"Invalid event in {name}.csv at {timestamp}")
            result.append([elapsed // HOUR, machine, kind, codes[code]])
        if len(result) - start != count:
            raise ValueError(f"Unexpected row count in {name}.csv")
    return sorted(result)


def means(rows):
    return [sum(column) / len(rows) for column in zip(*rows)]


def rounded(values):
    return [round(value, 2) for value in values]


def summarize(readings):
    """Group by calendar day and keep the case's final partial day separate."""
    days = []
    for midnight in range(0, FIRST_READING.hour + len(readings), 24):
        start = midnight - FIRST_READING.hour
        days.append(rounded(means(readings[max(0, start) : start + 24])))

    # The cutoff reading belongs to the history. The first forecast is one hour later.
    end = (CUTOFF - FIRST_READING) // HOUR + 1
    cutoff_means = rounded(means(readings[end - CUTOFF.hour - 1 : end]))
    history = readings[end - 24 : end]
    future = readings[end : end + 24]
    reference = means(history)
    error = sum(abs(row[3] - reference[3]) for row in future) / 24
    vibration = rounded(row[3] for row in history + future)
    return days, cutoff_means, [rounded(reference), round(error, 2), vibration]


def build_overview(directory, hourly):
    overview = {
        "machines": machines(directory),
        "events": events(directory),
        "days": [],
        "cutoffMeans": [],
        "samples": [],
    }
    timestamps = [str(FIRST_READING + index * HOUR) for index in range(READING_COUNT)]
    rows = records(
        directory, "readings", "datetime machineID volt rotate pressure vibration"
    )
    for identifier, series in groupby(rows, key=lambda row: int(row[1])):
        if identifier != len(overview["days"]) + 1 or identifier > MACHINE_COUNT:
            raise ValueError(f"Unexpected machine {identifier} in readings.csv")
        readings = []
        lines = []
        for timestamp, _, *fields in series:
            index = len(readings)
            if index >= READING_COUNT or timestamp != timestamps[index]:
                raise ValueError(
                    f"Unexpected timestamp for machine {identifier}: {timestamp}"
                )
            values = tuple(map(float, fields))
            if len(values) != 4 or not all(map(math.isfinite, values)):
                raise ValueError(
                    f"Invalid readings for machine {identifier} at {timestamp}"
                )
            readings.append(values)
            lines.append(",".join(fields))
        if len(readings) != READING_COUNT:
            raise ValueError(f"Incomplete readings for machine {identifier}")
        (hourly / f"{identifier}.csv").write_text("\n".join(lines), encoding="ascii")
        days, cutoff_means, sample = summarize(readings)
        overview["days"].append(days)
        overview["cutoffMeans"].append(cutoff_means)
        overview["samples"].append(sample)
    if len(overview["days"]) != MACHINE_COUNT:
        raise ValueError("Missing machine in readings.csv")
    return overview


def prepare(directory=DIRECTORY):
    directory.mkdir(exist_ok=True, parents=True)
    for name, checksum in CHECKSUMS.items():
        ensure_source(directory, name, checksum)
    # Finish validating every machine before replacing any generated file.
    with TemporaryDirectory(dir=directory) as temporary:
        staging = Path(temporary)
        overview = build_overview(directory, staging)
        summary = staging / "overview.json"
        summary.write_text(
            json.dumps(overview, separators=(",", ":")), encoding="ascii"
        )
        hourly = directory / "hourly"
        hourly.mkdir(exist_ok=True)
        for file in staging.glob("*.csv"):
            file.replace(hourly / file.name)
        summary.replace(directory / summary.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["prepare"])
    parser.parse_args()
    try:
        prepare()
    except (OSError, ValueError, csv.Error) as error:
        parser.error(str(error))
    print(f"Prepared {MACHINE_COUNT} machines in {DIRECTORY}")
