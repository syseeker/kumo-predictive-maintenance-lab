import io
import json
import os
import sys
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock

from source import time_series


class TimeSeriesTests(TestCase):
    def test_command_keeps_progress_messages_out_of_json(self):
        payload, _ = time_series.prepare("forecast", time_series.example("forecast"))

        def predict(kind, submitted):
            self.assertEqual(kind, "forecast")
            self.assertEqual(submitted, payload)
            print("Library progress")
            return {"model": "kumo-forecast", "result": []}

        self.enterContext(mock.patch.object(time_series, "predict", predict))
        for options in [[], ["--example"]]:
            stdin = mock.Mock(buffer=io.BytesIO(json.dumps(payload).encode()))
            stdout = io.StringIO()
            stderr = io.StringIO()
            with mock.patch.multiple(
                sys,
                argv=["time_series.py", "forecast", *options],
                stdin=stdin,
                stdout=stdout,
                stderr=stderr,
            ):
                time_series.main()
            self.assertEqual(json.loads(stdout.getvalue())["model"], "kumo-forecast")
            self.assertEqual(stderr.getvalue(), "Library progress\n")

    def test_examples_stop_at_the_observation_time(self):
        for kind, count, outputs in [("forecast", 512, 24), ("anomaly", 100, 100)]:
            with self.subTest(kind=kind):
                text = time_series.example(kind)
                payload, summary = time_series.prepare(kind, text)
                self.assertEqual(len(payload["rows"]), count)
                self.assertEqual(summary["outputRows"], outputs)
                self.assertEqual(summary["end"], "2015-04-19 06:00:00")
                self.assertEqual(payload["rows"][-1][-1], 37.4360590505033)
                self.assertEqual(
                    payload, json.loads(json.dumps(payload, allow_nan=False))
                )

    def test_forecast_checks_every_row_but_uses_only_the_latest_window(self):
        header, rows = time_series.example("forecast").split("\n", 1)
        text = f"\ufeff{header}\n2015-03-28T22:00,5.5\n{rows}"
        payload, summary = time_series.prepare("forecast", text)
        self.assertEqual(summary["rows"], 513)
        self.assertEqual(summary["inputRows"], 512)
        self.assertEqual(payload["rows"][0][0], "2015-03-28 23:00:00")
        with self.assertRaisesRegex(ValueError, "one hour"):
            time_series.prepare("forecast", text.replace("T22:00", "T21:00"))

    def test_bad_csv_never_reaches_a_model(self):
        for kind in ["forecast", "anomaly"]:
            header, row, remaining = time_series.example(kind).split("\n", 2)
            date, values = row.split(",", 1)
            bad = [
                f"{header}\n{remaining}",
                f"{header}\n{row}\n{row}\n{remaining}",
                f"{header}\n{date}Z,{values}\n{remaining}",
                f"{header}\n2015-02-31 00:00:00,{values}\n{remaining}",
                f"{header}\n{date}\n{remaining}",
                f"{header},label\n{row}\n{remaining}",
                f'{header}\n"unfinished',
            ]
            for invalid in ["", "NaN", "Inf", "1e39", "file.csv"]:
                bad.append(f"{header}\n{row.rsplit(',', 1)[0]},{invalid}\n{remaining}")
            for text in bad:
                with (
                    self.subTest(kind=kind, start=text[:100]),
                    self.assertRaises(ValueError),
                ):
                    time_series.prepare(kind, text)

    @mock.patch.object(time_series, "model_files")
    def test_runner_rechecks_input_before_loading_files(self, model_files):
        table, _ = time_series.prepare("forecast", time_series.example("forecast"))
        with self.assertRaises(ValueError):
            time_series.predict("forecast", {**table, "model_path": "untrusted"})
        for value in [True, None, float("nan"), 10**400, "/tmp/input.csv"]:
            table["rows"][0][-1] = value
            with self.assertRaises(ValueError):
                time_series.predict("forecast", table)
        model_files.assert_not_called()

    @mock.patch.dict(os.environ)
    def test_missing_or_changed_checkpoint_stops_offline(self):
        directory = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(mock.patch.object(sys, "prefix", str(directory)))
        downloader = mock.Mock()
        self.enterContext(mock.patch.dict(sys.modules, {"huggingface_hub": downloader}))
        for kind, name in [
            ("forecast", "run8_best_model_cr.pt"),
            ("anomaly", "final_model.pth"),
        ]:
            with self.assertRaisesRegex(ValueError, "Missing"):
                time_series.model_files(kind)
            self.assertEqual(os.environ["HF_HUB_OFFLINE"], "1")
            (directory / "weights").mkdir(exist_ok=True)
            (directory / "weights" / name).write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "checksum mismatch"):
                time_series.model_files(kind)
        downloader.hf_hub_download.assert_not_called()

    def test_forecast_checks_output_hours_and_values(self):
        sdk = mock.Mock()
        self.enterContext(mock.patch.dict(sys.modules, {"sdk.forecasting": sdk}))
        cutoff = datetime(2015, 4, 19, 6)
        frame = {"timestamp": mock.Mock(iloc=[str(cutoff)])}
        dates = [cutoff + step * time_series.HOUR for step in range(1, 25)]
        values = [40.5] * 24
        sdk.perform_forecasting.return_value = {
            "timestamp": mock.Mock(tolist=lambda: dates),
            "vibration_forecast": mock.Mock(tolist=lambda: values),
        }
        result = time_series.forecast(frame, Path("weights"))
        self.assertEqual(
            result[0], {"timestamp": "2015-04-19 07:00:00", "forecast": 40.5}
        )
        self.assertEqual(result[-1]["timestamp"], "2015-04-20 06:00:00")
        self.assertTrue(sdk.ForecastingConfig.call_args.kwargs["local_files_only"])
        dates[0] = cutoff
        with self.assertRaises(ValueError):
            time_series.forecast(frame, Path("weights"))
        dates[0] += time_series.HOUR
        values[0] = float("nan")
        with self.assertRaises(ValueError):
            time_series.forecast(frame, Path("weights"))

    def test_anomaly_excludes_timestamps_and_checks_flags(self):
        sdk = mock.Mock()
        self.enterContext(mock.patch.dict(sys.modules, {"sdk.anomaly_analysis": sdk}))
        frame = mock.MagicMock()
        frame.__getitem__.return_value = ["2015-04-19 06:00:00"]
        output = sdk.perform_anomaly_analysis_with_diffusion.return_value = (
            mock.MagicMock()
        )
        values = {"MAE": [0.8], "Anomaly": [1]}
        output.__getitem__.side_effect = values.__getitem__
        result = time_series.anomaly(frame, Path("weights"))
        frame.drop.assert_called_once_with(columns=["timestamp"])
        self.assertEqual(
            result,
            [{"timestamp": "2015-04-19 06:00:00", "score": 0.8, "flagged": True}],
        )
        values["Anomaly"] = [2]
        with self.assertRaises(ValueError):
            time_series.anomaly(frame, Path("weights"))
        output.index.equals.return_value = False
        with self.assertRaisesRegex(ValueError, "different set of rows"):
            time_series.anomaly(frame, Path("weights"))
