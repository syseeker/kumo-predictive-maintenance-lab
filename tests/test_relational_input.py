"""Check the public equipment example without installing the model runtime."""

from unittest import TestCase, skipUnless

from source import lab, relational_input


@skipUnless((lab.DATA / "errors.csv").exists(), "Prepare the Microsoft tables first")
class RelationalInputTests(TestCase):
    def setUp(self):
        self.request = relational_input.example()
        self.context = self.request["context"]["instance_table"]
        self.query = self.request["predict"]["instance_table"]
        self.events = self.request["predict"]["related_tables"]["warnings"]["rows"]

    def test_snapshot_and_label_boundaries(self):
        self.request["metadata"] = {"request_id": "ignored"}
        result, summary = relational_input.prepare(self.request)
        self.assertNotIn("metadata", result)
        self.assertEqual(summary["contextRows"], 100)
        self.assertEqual(summary["positiveRows"], 2)
        self.assertEqual(summary["relatedRows"], 116)
        self.assertEqual(self.query["rows"], [[100, 1, "2015-04-19T06:00:00.000000Z"]])
        self.assertNotIn(summary["target"], self.query["columns"])
        self.assertEqual([row[3] for row in self.events], ["error2", "error3"])
        for row in self.events:
            self.assertEqual(row[2], self.query["rows"][0][2])
        for row in self.context["rows"]:
            self.assertEqual(row[2], "2015-04-17T06:00:00.000000Z")

    def test_reject_invalid_input(self):
        for row, index, value in (
            (self.context["rows"][0], 0, 1),  # Duplicate snapshot
            (self.context["rows"][0], 2, "2015-04-20T06:00:00Z"),
            (self.context["rows"][0], 3, "false"),  # String label
            (self.query["rows"][0], 0, 0),  # Reused snapshot
            (self.events[0], 0, 0),  # Wrong snapshot
            (self.events[0], 1, 1),  # Duplicate event key
            (self.events[0], 2, "2015-04-19T06:00:01Z"),
            (self.events[0], 4, 2),  # Wrong machine
        ):
            with self.subTest(index=index, value=value):
                previous, row[index] = row[index], value
                with self.assertRaises(ValueError):
                    relational_input.prepare(self.request)
                row[index] = previous

    def test_reject_label_in_prediction(self):
        self.query["columns"].append(self.request["task"]["target"]["column_name"])
        self.query["rows"][0].append(True)
        with self.assertRaisesRegex(ValueError, "Omit the target"):
            relational_input.prepare(self.request)

    def test_reject_uninformative_labels(self):
        for row in self.context["rows"]:
            row[-1] = False
        with self.assertRaisesRegex(ValueError, "both true and false"):
            relational_input.prepare(self.request)
