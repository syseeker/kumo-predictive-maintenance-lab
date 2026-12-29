import io
import json
import os
import sys
from contextlib import redirect_stdout
from datetime import datetime, timedelta
from importlib.util import find_spec
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock, skipUnless
from urllib.response import addinfourl

from source import lab

RECORD = json.loads(lab.FILE.read_text())
ONE_HOUR = timedelta(hours=1)


class BaselineTests(TestCase):
    def test_cutoff_includes_two_warnings_and_excludes_future_rows(self):
        cutoff = lab.CUTOFF

        def example(future):
            tables = {
                "machines": [("1", "model3", "18")],
                "readings": [
                    ((cutoff + hour * ONE_HOUR).isoformat(), "1", *([str(value)] * 4))
                    for hour, value in [
                        *[(hour, 999) for hour in range(-47, -23)],
                        *[(hour, 100 + hour) for hour in range(-23, 1)],
                        (1, future),
                    ]
                ],
                "errors": [
                    ((cutoff + hour * ONE_HOUR).isoformat(), "1", "error2")
                    for hour in (-24, -1, 0, 1)
                ],
                "failures": [
                    (cutoff.isoformat(), "1", "comp1"),
                    ((cutoff + lab.DAY).isoformat(), "1", "comp2"),
                ],
            }
            with mock.patch.object(lab, "records", side_effect=tables.__getitem__):
                return lab.history()

        snapshots, failures = example(123)
        self.assertEqual(snapshots[cutoff, 1], [18, 88.5, 88.5, 88.5, 88.5, 2])
        self.assertEqual(failures, set())
        self.assertEqual((snapshots, failures), example(987654))

    def test_label_window_and_cutoff_gap(self):
        time = lab.context_times(lab.CUTOFF)[-1]
        self.assertEqual(lab.window_end(time), time)
        self.assertEqual(lab.window_end(time + ONE_HOUR), time + lab.DAY)
        self.assertEqual(lab.window_end(time + lab.DAY), time + lab.DAY)
        self.assertEqual(lab.window_end(time + lab.DAY + ONE_HOUR), time + 2 * lab.DAY)
        self.assertLess(time + lab.DAY, lab.CUTOFF)
        with (
            mock.patch.object(lab, "MACHINES", [1]),
            mock.patch.object(lab, "CONTEXT_DAYS", 1),
        ):
            features = {(time, 1): [1, 2, 3, 4, 5, 6]}
            observed = {(time, 1), (time + 2 * lab.DAY, 1)}
            self.assertEqual(
                lab.training_context(features, observed, lab.CUTOFF)[0][-1], "no"
            )
            observed.add((time + lab.DAY, 1))
            self.assertEqual(
                lab.training_context(features, observed, lab.CUTOFF)[0][-1], "yes"
            )

    @mock.patch("urllib.request.build_opener")
    def test_offline_replay(self, opener):
        result = lab.run(RECORD, 1)
        opener.assert_not_called()
        self.assertEqual(
            result["features"], [18, 169.313256, 363.569517, 102.39888, 38.993781, 2]
        )
        self.assertEqual(result["score"], 0.815037)
        self.assertEqual(result["model"], "XGBoost")
        self.assertEqual(set(RECORD["scores"]), set(map(str, range(1, 101))))
        self.assertEqual(RECORD["positiveRows"], 67)
        self.assertEqual(RECORD["labelsThrough"], "2015-04-18T06:00:00")
        with self.assertRaises(ValueError):
            lab.run(RECORD, 101, live=True)
        opener.assert_not_called()

    def test_daily_backtest(self):
        backtest = RECORD["backtest"]
        self.assertEqual(len(backtest), 14)
        self.assertEqual(sum(len(day["scores"]) for day in backtest), 1400)
        self.assertEqual(sum(len(day["machinesWithFailure"]) for day in backtest), 28)
        for day in backtest:
            self.assertEqual(set(day["scores"]), set(RECORD["scores"]))
            time = datetime.fromisoformat(day["cutoff"])
            self.assertLess(time + lab.DAY, lab.CUTOFF)
            self.assertLess(lab.context_times(time)[-1] + lab.DAY, time)

    @skipUnless(
        find_spec("xgboost")
        and all((lab.DATA / f"{name}.csv").is_file() for name in lab.DIGESTS),
        "Rebuilding requires XGBoost and the Microsoft source files",
    )
    def test_rebuild_matches_recording(self):
        with TemporaryDirectory() as directory:
            destination = Path(directory) / "rebuild.json"
            with mock.patch.object(lab, "FILE", destination):
                lab.prepare()
            self.assertEqual(destination.read_bytes(), lab.FILE.read_bytes())


def fixture_response(body, status=200, headers=None):
    response = addinfourl(
        io.BytesIO(json.dumps(body).encode()),
        headers or {},
        "https://example.invalid",
        status,
    )
    response.msg = "Test response"
    return response


@mock.patch.dict(
    os.environ,
    {
        "NVIDIA_API_KEY": "public-fixture",
        "KUMO_ENDPOINT": "https://example.invalid/predictions",
        "KUMO_API_KEY": "private-fixture",
    },
    clear=True,
)
class HostedPredictionTests(TestCase):
    @mock.patch("urllib.request.HTTPSHandler.https_open")
    def test_prediction_command_submits_only_context_and_one_unlabeled_example(
        self, stub
    ):
        stub.return_value = fixture_response(
            {
                "id": "prediction",
                "model": "kumo-tabular",
                "predictions": [
                    {
                        "id": "q-0",
                        "row_index": 0,
                        "prediction": "no",
                        "probabilities": {"yes": 0.42, "no": 0.58},
                    }
                ],
                "metadata": {"task_kind": "classification"},
            }
        )
        output = io.StringIO()
        with (
            TemporaryDirectory() as directory,
            mock.patch.object(lab, "ROOT", Path(directory)),
            mock.patch.object(sys, "argv", ["lab.py", "predict", "--machine", "1"]),
            redirect_stdout(output),
        ):
            lab.main()
            result = json.loads(output.getvalue())
            self.assertEqual(result["score"], 0.42)
            self.assertEqual(result["serviceRequest"], "prediction")
            self.assertEqual(len(result["requestSha256"]), 64)
            self.assertEqual(result["model"], "kumo-tabular")
            self.assertNotIn("fixture", output.getvalue())
            self.assertEqual(
                json.loads(
                    (lab.ROOT / "runs" / f"{result['request']}.json").read_text()
                ),
                result,
            )
        stub.assert_called_once()
        request = stub.call_args.args[0]
        self.assertEqual(request.full_url, os.environ["KUMO_ENDPOINT"])
        self.assertEqual(request.get_header("Authorization"), "Bearer private-fixture")
        self.assertLess(len(request.data), 200_000)
        envelope = json.loads(request.data)
        context = envelope["context"]["instance_table"]
        query = envelope["predict"]["instance_table"]
        self.assertEqual(envelope["task"]["target"]["positive_class"], "yes")
        self.assertEqual(len(context["rows"]), 3000)
        self.assertEqual([row[1:] for row in context["rows"]], RECORD["context"])
        self.assertEqual(query["columns"], ["row_id", *lab.FEATURES])
        self.assertEqual(query["rows"], [["q-0", *RECORD["features"]["1"]]])
        self.assertNotIn("fixture", request.data.decode())
        self.assertNotIn("scores", envelope)
        self.assertNotIn("backtest", envelope)

    @mock.patch("urllib.request.HTTPSHandler.https_open")
    def test_redirect_does_not_forward_credentials_or_trigger_fallback(self, stub):
        stub.return_value = fixture_response({}, 302, {"Location": lab.PUBLIC})
        with self.assertRaisesRegex(ValueError, "HTTP 302"):
            lab.hosted(b"{}")
        stub.assert_called_once()

    @mock.patch("urllib.request.HTTPSHandler.https_open")
    def test_public_credentials_and_incompatible_responses(self, stub):
        del os.environ["KUMO_ENDPOINT"]
        original = lab.FILE.read_bytes()
        for score in (True, -0.1, 1.1, float("nan"), "0.42", None):
            stub.return_value = fixture_response(
                {
                    "model": "kumo-tabular",
                    "predictions": [{"row_index": 0, "probabilities": {"yes": score}}],
                }
            )
            with self.assertRaisesRegex(ValueError, "incompatible"):
                lab.hosted(b"{}")
            request = stub.call_args.args[0]
            self.assertEqual(request.full_url, lab.PUBLIC)
            self.assertEqual(
                request.get_header("Authorization"), "Bearer public-fixture"
            )
        stub.return_value = fixture_response({})
        with (
            TemporaryDirectory() as directory,
            mock.patch.object(lab, "ROOT", Path(directory)),
        ):
            with self.assertRaisesRegex(ValueError, "incompatible"):
                lab.run(RECORD, 1, live=True)
            self.assertFalse((lab.ROOT / "runs").exists())
        self.assertEqual(original, lab.FILE.read_bytes())

    @mock.patch("urllib.request.build_opener")
    def test_private_service_requires_own_key_and_https(self, opener):
        del os.environ["KUMO_API_KEY"]
        with self.assertRaisesRegex(ValueError, "own server credential"):
            lab.hosted(b"{}")
        os.environ.update(
            KUMO_ENDPOINT="http://example.invalid", KUMO_API_KEY="private-fixture"
        )
        with self.assertRaisesRegex(ValueError, "HTTPS"):
            lab.hosted(b"{}")
        opener.assert_not_called()
