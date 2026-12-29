"""Validate a one-hop subset of Kumo Relational's arrays-format JSON.

See the binary example in NVIDIA's public prediction API reference:
https://docs.api.nvidia.com/nim/reference/nvidia-kumo-relational-statuspolling
Only the six required sections are forwarded. The caller owns request metadata.
"""

import json
import math
from datetime import datetime

if __package__:
    from . import lab
else:
    import lab


INSTANCE = "instance_id"
REFERENCE = "__kumo_entity_ref_0"
ANCHOR = "__kumo_anchor_time"
IDENTIFIER = {"dtype": "int64", "stype": "ID", "nullable": False}
TIMESTAMP = {"dtype": "timestamp[us]", "stype": "timestamp"}
CATEGORY = {"dtype": "string", "stype": "categorical"}
NUMERICAL = {"dtype": "float64", "stype": "numerical"}
REQUIRED = {"model", "task", "schema", "context", "predict", "output"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def task_for(entity, target):
    return {
        "kind": "binary_classification",
        "target": {
            "column_name": target,
            "dtype": "bool",
            "classes": ["false", "true"],
            "positive_class": "true",
        },
        "entity_table_names": [entity],
        "anchor_time_column": ANCHOR,
    }


def instance_schema(target):
    return {
        "primary_key": INSTANCE,
        "columns": {
            INSTANCE: IDENTIFIER.copy(),
            REFERENCE: {"dtype": "int64", "stype": "ID"},
            ANCHOR: {**TIMESTAMP, "nullable": False},
            target: {"dtype": "bool", "stype": "categorical"},
        },
    }


def linked_schema(entity, key, facts):
    links = [
        {"source_columns": [REFERENCE], "target_table": entity, "target_columns": [key]}
    ]
    for table, foreign_key in facts.items():
        links.append(
            {
                "source_table": table,
                "source_columns": [foreign_key],
                "target_table": entity,
                "target_columns": [key],
            }
        )
    return links


def check_structure(payload):
    require(payload["model"] == "kumo-relational", "Choose the Kumo Relational model.")
    task = payload["task"]
    (entity,) = task["entity_table_names"]
    target = task["target"]["column_name"]
    require(
        isinstance(entity, str)
        and entity.strip()
        and isinstance(target, str)
        and target.strip()
        and target not in (INSTANCE, REFERENCE, ANCHOR)
        and task == task_for(entity, target),
        "Use one entity table and a Boolean binary_classification target.",
    )
    require(
        payload["output"] == {"fields": ["prediction", "probabilities"]},
        "Request prediction and probabilities.",
    )
    schema = payload["schema"]
    tables = schema["related_tables"]
    require(
        set(schema) == {"instance_table", "related_tables", "relationships"}
        and schema["instance_table"] == instance_schema(target),
        "Use the instance_table schema in the example, including the Boolean target.",
    )
    require(
        isinstance(tables, dict) and entity in tables and len(tables) >= 2,
        "Include an entity table and at least one linked event table.",
    )
    key = tables[entity]["primary_key"][1]
    facts = {}
    for link in schema["relationships"]:
        if "source_table" in link:
            (foreign_key,) = link["source_columns"]
            facts[link["source_table"]] = foreign_key
    links = linked_schema(entity, key, facts)
    require(
        set(facts) == set(tables) - {entity}
        and len(links) == len(schema["relationships"])
        and all(link in schema["relationships"] for link in links),
        "Link each event table and the task directly to the entity key.",
    )
    for name, table in tables.items():
        columns = table["columns"]
        row_key = table["primary_key"][1]
        require(
            isinstance(name, str)
            and name.strip()
            and isinstance(columns, dict)
            and all(isinstance(c, str) and c.strip() for c in columns)
            and target not in columns
            and row_key in columns
            and row_key != INSTANCE
            and set(table) == {"columns", "primary_key"}
            and table["primary_key"] == [INSTANCE, row_key]
            and columns[INSTANCE] == IDENTIFIER,
            "Use instance_id and a row key for every related table. Exclude the target.",
        )
        keys = {INSTANCE, row_key}
        if name != entity:
            require(
                facts[name] not in keys and facts[name] in columns,
                "Event rows need a distinct entity reference.",
            )
            keys.add(facts[name])
        require(
            len(columns) > len(keys),
            "Include at least one feature in each related table.",
        )
        for column, spec in columns.items():
            if column in keys:
                require(
                    spec["dtype"] == "int64"
                    and spec.get("stype", "ID") == "ID"
                    and set(spec) <= {"dtype", "stype", "nullable"}
                    and spec.get("nullable", False) is False,
                    "Use non-null int64 keys in related tables.",
                )
            else:
                require(
                    spec
                    in (
                        CATEGORY,
                        NUMERICAL,
                        TIMESTAMP,
                        {"dtype": "int64", "stype": "numerical"},
                    ),
                    "Use numerical int64 or float64, categorical strings or timestamps.",
                )
    return entity, target, key, facts


def timestamp(value):
    require(
        isinstance(value, str) and value.endswith("Z") and "T" in value,
        "Use ISO timestamps ending in Z for all cutoffs and events.",
    )
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        raise ValueError("Invalid date or time in a table.") from None


def rows(table, columns):
    names = table["columns"]
    require(
        set(table) == {"format", "columns", "rows"}
        and table["format"] == "arrays"
        and isinstance(table["rows"], list)
        and isinstance(names, list)
        and len(names) == len(columns)
        and set(names) == set(columns),
        "Use arrays with unique columns matching the schema. Omit the target in predict.",
    )
    for index, row in enumerate(table["rows"], 1):
        require(
            isinstance(row, list) and len(row) == len(names),
            f"Row {index} must have one value per column.",
        )
        values = dict(zip(names, row))
        for name, value in values.items():
            dtype = columns[name]["dtype"]
            match dtype:
                case "int64":
                    valid = type(value) is int and -(2**63) <= value < 2**63
                case "float64":
                    valid = type(value) in (int, float) and math.isfinite(value)
                case "bool":
                    valid = type(value) is bool
                case "string":
                    valid = isinstance(value, str) and value.strip()
                case "timestamp[us]":
                    values[name] = timestamp(value)
                    continue
            require(
                valid, f"Check row {index}. Expected a {dtype} value in column {name}."
            )
        yield values


def check_block(block, schema, entity, target, key, facts, labeled):
    tables = block["related_tables"]
    require(
        set(block) == {"instance_table", "related_tables"}
        and isinstance(tables, dict)
        and set(tables) == set(schema["related_tables"]),
        "Include all declared related tables in both context and predict.",
    )
    columns = schema["instance_table"]["columns"].copy()
    if not labeled:
        columns.pop(target)
    instances = {}
    for row in rows(block["instance_table"], columns):
        require(
            row[INSTANCE] not in instances, "Each snapshot needs its own instance_id."
        )
        instances[row[INSTANCE]] = row
    if labeled:
        require(
            {r[target] for r in instances.values()} == {False, True},
            "Provide labeled context examples of both true and false.",
        )
    else:
        require(len(instances) == 1, "Include exactly one unlabeled prediction row.")

    for name, table in tables.items():
        definition = schema["related_tables"][name]
        row_key = definition["primary_key"][1]
        seen = set()
        for row in rows(table, definition["columns"]):
            snapshot = instances.get(row[INSTANCE])
            require(
                snapshot is not None
                and row[facts.get(name, key)] == snapshot[REFERENCE],
                "Each related row must match its snapshot and entity.",
            )
            pair = (row[INSTANCE], row[row_key])
            require(pair not in seen, "Duplicate primary key in a related table.")
            seen.add(pair)
            require(
                all(
                    v <= snapshot[ANCHOR]
                    for v in row.values()
                    if isinstance(v, datetime)
                ),
                "Remove events later than their snapshot cutoff.",
            )
        if name == entity:
            require(len(seen) == len(instances), "Include one entity row per snapshot.")
    return instances


def prepare(payload):
    """Check an already sampled request. Remove any caller metadata or inference options."""
    try:
        require(
            isinstance(payload, dict)
            and REQUIRED <= payload.keys()
            and payload.keys() <= REQUIRED | {"metadata", "inference"},
            "Provide a Kumo Relational request with model, task, schema, context, predict and output.",
        )
        structure = check_structure(payload)
        schema = payload["schema"]
        context = check_block(payload["context"], schema, *structure, labeled=True)
        query = check_block(payload["predict"], schema, *structure, labeled=False)
    except (AttributeError, KeyError, TypeError, IndexError, OverflowError):
        raise ValueError(
            "Check the request structure, keys and column types against the example."
        ) from None
    require(
        context.keys().isdisjoint(query), "Use a new instance_id for the prediction."
    )
    cutoff = next(iter(query.values()))[ANCHOR]
    require(
        all(row[ANCHOR] < cutoff for row in context.values()),
        "All context snapshots must precede the prediction cutoff.",
    )
    target = structure[1]
    summary = {
        "model": payload["model"],
        "target": target,
        "positiveClass": "true",
        "contextRows": len(context),
        "positiveRows": sum(row[target] for row in context.values()),
        "queryRows": 1,
        "cutoff": cutoff.isoformat().replace("+00:00", "Z"),
        "relatedTables": list(schema["related_tables"]),
        "relatedRows": sum(
            len(t["rows"])
            for part in ("context", "predict")
            for t in payload[part]["related_tables"].values()
        ),
    }
    return {key: payload[key] for key in payload if key in REQUIRED}, summary


def example():
    """Predict Machine 1 from the final eligible fleet snapshot and raw warnings.

    Keep Microsoft's recorded clock unchanged. The wire format uses a common Z
    suffix as a convention because the simulation has no recorded time zone.
    """
    record = json.loads(lab.FILE.read_text())
    end = lab.context_times(lab.CUTOFF)[-1]
    require(
        record["sha256"] == lab.DIGESTS
        and record["cutoff"] == lab.CUTOFF.isoformat()
        and record["trainingEnd"] == end.isoformat()
        and record["labelsThrough"] == (end + lab.DAY).isoformat()
        and end + lab.DAY < lab.CUTOFF
        and record["horizonHours"] == record["windowHours"] == 24
        and record["featureNames"] == lab.FEATURES
        and len(record["context"]) == len(lab.MACHINES) * lab.CONTEXT_DAYS,
        "Rebuild the Microsoft recording for the 24-hour exercise.",
    )
    machines = {int(i): (model, int(age)) for i, model, age in lab.records("machines")}
    warnings = {}
    for date, identifier, code in lab.records("errors"):
        time = datetime.fromisoformat(date)
        if time <= lab.CUTOFF:
            warnings.setdefault((lab.window_end(time), int(identifier)), []).append(
                (time, code)
            )

    def wire_time(value):
        return value.isoformat(timespec="microseconds") + "Z"

    target = "failure_within_24_hours"
    definitions = {
        "machines": {
            "primary_key": [INSTANCE, "machine_id"],
            "columns": {
                INSTANCE: IDENTIFIER.copy(),
                "machine_id": {"dtype": "int64", "nullable": False},
                "model": CATEGORY.copy(),
                "age_years": {"dtype": "int64", "stype": "numerical"},
                **{feature: NUMERICAL.copy() for feature in lab.FEATURES[1:-1]},
            },
        },
        "warnings": {
            "primary_key": [INSTANCE, "__node_id"],
            "columns": {
                INSTANCE: IDENTIFIER.copy(),
                "__node_id": IDENTIFIER.copy(),
                "warning_time": TIMESTAMP.copy(),
                "warning_code": CATEGORY.copy(),
                "machine_id": {"dtype": "int64", "stype": "ID"},
            },
        },
    }

    def table(columns):
        return {"format": "arrays", "columns": list(columns), "rows": []}

    def block(time, samples, labeled):
        instances = table([INSTANCE, REFERENCE, ANCHOR] + ([target] if labeled else []))
        related = {name: table(spec["columns"]) for name, spec in definitions.items()}
        for machine, sample in enumerate(samples, 1):
            index = machine - 1 if labeled else len(lab.MACHINES)
            model, age = machines[machine]
            events = warnings.get((time, machine), [])
            require(
                age == sample[0] and len(events) == sample[5],
                "Machine metadata or warnings disagree with the recorded snapshot.",
            )
            row = [index, machine, wire_time(time)]
            if labeled:
                require(sample[-1] in ("yes", "no"), "Missing recorded failure label.")
                row.append(sample[-1] == "yes")
            instances["rows"].append(row)
            related["machines"]["rows"].append(
                [index, machine, model, age, *sample[1:5]]
            )
            for node, (observed, code) in enumerate(events):
                related["warnings"]["rows"].append(
                    [index, node, wire_time(observed), code, machine]
                )
        return {"instance_table": instances, "related_tables": related}

    return {
        "model": "kumo-relational",
        "task": task_for("machines", target),
        "schema": {
            "instance_table": instance_schema(target),
            "related_tables": definitions,
            "relationships": linked_schema(
                "machines", "machine_id", {"warnings": "machine_id"}
            ),
        },
        "context": block(end, record["context"][-len(lab.MACHINES) :], True),
        "predict": block(lab.CUTOFF, [record["features"]["1"]], False),
        "output": {"fields": ["prediction", "probabilities"]},
    }
