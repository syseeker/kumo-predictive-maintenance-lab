import hashlib
import io
import json
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock

from source import maintenance_data


class MaintenanceDataTests(TestCase):
    def setUp(self):
        self.directory = Path(self.enterContext(TemporaryDirectory()))
        self.download = self.enterContext(mock.patch("urllib.request.urlopen"))

    def test_checksum_and_offline_cache(self):
        path = self.directory / "readings.csv"
        checksum = hashlib.sha256(b"example\n").hexdigest()
        self.download.return_value = io.BytesIO(b"truncated")
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            maintenance_data.ensure_source(self.directory, "readings", checksum)
        self.assertFalse(path.exists())

        self.download.return_value = io.BytesIO(b"example\r\n")
        maintenance_data.ensure_source(self.directory, "readings", checksum)
        self.assertTrue(self.download.call_args.args[0].endswith("/PdM_telemetry.csv"))
        self.download.reset_mock()
        maintenance_data.ensure_source(self.directory, "readings", checksum)
        path.write_bytes(b"changed\n")
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            maintenance_data.ensure_source(self.directory, "readings", checksum)
        self.download.assert_not_called()
        self.assertEqual(path.read_bytes(), b"changed\n")

    def test_prepare_single_machine(self):
        start = datetime(2015, 1, 1, 6)
        tables = {
            "machines": "machineID,model,age\n1,model2,7\n",
            "errors": "datetime,machineID,errorID\n2015-04-19 06:00:00,1,error3\n",
            "maint": "datetime,machineID,comp\n2014-12-31 06:00:00,1,comp2\n",
            "failures": "datetime,machineID,failure\n2015-04-20 06:00:00,1,comp2\n",
            "readings": "datetime,machineID,volt,rotate,pressure,vibration\n"
            + "".join(
                f"{start + timedelta(hours=index)},1,{index},2.00000000001,3,{index}\n"
                for index in range(8761)
            ),
        }
        checksums = {}
        for name, contents in tables.items():
            (self.directory / f"{name}.csv").write_bytes(contents.encode())
            checksums[name] = hashlib.sha256(contents.encode()).hexdigest()
        self.enterContext(
            mock.patch.multiple(
                maintenance_data,
                MACHINE_COUNT=1,
                CHECKSUMS=checksums,
                EVENT_TABLES=[(*row[:-1], 1) for row in maintenance_data.EVENT_TABLES],
            )
        )
        maintenance_data.prepare(self.directory)
        self.download.assert_not_called()
        summary = self.directory / "overview.json"
        result = json.loads(summary.read_text())
        self.assertEqual(result["machines"], [None, [2, 7]])
        self.assertEqual(
            result["events"], [[-18, 1, 3, 2], [2598, 1, 2, 3], [2622, 1, 4, 2]]
        )
        days = result["days"][0]
        self.assertEqual(len(days), 366)
        self.assertEqual([days[0][0], days[1][0], days[-1][0]], [8.5, 29.5, 8757])
        self.assertEqual(result["cutoffMeans"], [[2589, 2, 3, 2589]])
        self.assertEqual(
            result["samples"][0],
            [[2580.5, 2, 3, 2580.5], 24, list(range(2569, 2617))],
        )
        hourly = self.directory / "hourly" / "1.csv"
        lines = hourly.read_text().splitlines()
        self.assertEqual(len(lines), 8761)
        self.assertEqual(lines[0], "0,2.00000000001,3,0")
        self.assertEqual(lines[-1], "8760,2.00000000001,3,8760")

        broken = tables["readings"].replace("2015-01-01 07:", "2015-01-01 08:").encode()
        (self.directory / "readings.csv").write_bytes(broken)
        checksums["readings"] = hashlib.sha256(broken).hexdigest()
        with self.assertRaisesRegex(ValueError, "timestamp"):
            maintenance_data.prepare(self.directory)
        self.assertEqual(json.loads(summary.read_text()), result)
        self.assertEqual(hourly.read_text().splitlines(), lines)

    def test_future_does_not_affect_observed_means(self):
        readings = [(1, 2, 3, 4)] * 2593 + [(5, 6, 7, 8)] * 24
        _, cutoff_means, sample = maintenance_data.summarize(readings)
        self.assertEqual(cutoff_means, [1, 2, 3, 4])
        self.assertEqual(sample, [[1, 2, 3, 4], 4, [4] * 24 + [8] * 24])
