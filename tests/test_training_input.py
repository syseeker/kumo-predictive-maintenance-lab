"""Check the two local training input formats without running training."""

import json
from unittest import TestCase, skipUnless

from source import maintenance_data, training_input

TRANSACTION = "machine_id,timestamp,event_type,event_code\n"
ENGINE = "machine_id,model,timestamp,event_type,event_code\n"


class TrainingInputTests(TestCase):
    def test_chronological_groups_preserve_simultaneous_events(self):
        payload, summary = training_input.prepare(
            "transaction",
            "\ufeff"
            + TRANSACTION
            + "001,2015-04-19 06:00,warning,error3\n"
            + "001,2015-04-19T06:00:00,warning,error2\n"
            + "001,2015-04-18 04:00:00,replacement,comp3\n",
        )
        self.assertEqual(summary["timeGroups"], 2)
        (sequence,) = payload["sequences"]
        self.assertEqual(sequence["machine_id"], "001")
        before, after = sequence["groups"]
        self.assertEqual(before["timestamp"], "2015-04-18 04:00:00")
        self.assertEqual(
            {e["event_code"] for e in after["events"]}, {"error2", "error3"}
        )

    def test_engine_splits_outcomes_and_keeps_model_links(self):
        payload, summary = training_input.prepare(
            "engine",
            ENGINE
            + "A,m1,2015-04-17 06:00,warning,warning1\n"
            + "B,m1,2015-04-17 06:00,replacement,part2\n"
            + "A,m1,2015-04-18 06:00,failure,part2\n",
        )
        self.assertEqual(summary["machines"], 2)
        self.assertEqual(summary["failureRows"], 1)
        self.assertEqual([row["machine_id"] for row in payload["machines"]], ["A", "B"])
        self.assertEqual(
            [row["event_type"] for row in payload["events"]], ["warning", "replacement"]
        )
        self.assertEqual(
            payload["failures"],
            [
                {
                    "machine_id": "A",
                    "timestamp": "2015-04-18 06:00:00",
                    "event_code": "part2",
                }
            ],
        )

    def test_invalid_input_is_rejected(self):
        event = "1,2015-04-19 06:00,warning,error1\n"
        engine = ENGINE + "1,m1,2015-04-17 06:00,warning,error1\n"
        for kind, text in (
            ("unknown", TRANSACTION),
            ("transaction", ENGINE),
            ("transaction", TRANSACTION),
            ("transaction", TRANSACTION + event),
            ("transaction", TRANSACTION + event * 2),
            ("transaction", TRANSACTION + event + "1,2015-04-20 06:00,failure,part1\n"),
            ("transaction", TRANSACTION + event + "1,2015-04-40 06:00,warning,x\n"),
            ("transaction", TRANSACTION + event + "1,2015-04-20 06:00,warning,\n"),
            ("transaction", TRANSACTION + event + '"unterminated'),
            ("transaction", " " * (training_input.MAXIMUM_BYTES + 1)),
            ("engine", engine),
            ("engine", engine + "1,m2,2015-04-18 06:00,failure,part1\n"),
        ):
            with self.subTest(kind=kind, text=text[:80]), self.assertRaises(ValueError):
                training_input.prepare(kind, text)

    @skipUnless(
        (maintenance_data.DIRECTORY / "errors.csv").exists(),
        "Prepare Microsoft tables first",
    )
    def test_public_examples_end_at_cutoff(self):
        for kind, rows in (("transaction", 1112), ("engine", 1239)):
            payload, summary = training_input.prepare(
                kind, training_input.example(kind)
            )
            self.assertEqual(summary["end"], str(maintenance_data.CUTOFF))
            self.assertEqual(summary["machines"], 100)
            self.assertEqual(summary["rows"], rows)
            self.assertEqual(json.loads(json.dumps(payload)), payload)
            if kind == "transaction":
                self.assertEqual(summary["timeGroups"], 953)
                self.assertEqual(
                    len(payload["sequences"][0]["groups"][-1]["events"]), 2
                )
            else:
                self.assertEqual(summary["failureRows"], 127)
                self.assertEqual(len(payload["events"]), 1112)
