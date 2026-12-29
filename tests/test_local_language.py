import hashlib
import json
import os
import sys
from importlib.util import find_spec
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock, skipUnless

from source import lab, local_language


class LanguageInputTests(TestCase):
    def setUp(self):
        record = json.loads(lab.FILE.read_text())
        self.request = lab.payload(record, record["features"]["1"], "language-test")
        self.request["description"] = "Predict a failure during the next 24 hours."

    def test_feature_order_and_context(self):
        self.request["columns"] = {"error_count": " Errors in the previous day. "}
        features, labels, description, columns = local_language.language_inputs(
            self.request
        )
        self.assertEqual((len(features), len(labels)), (3001, 3000))
        self.assertEqual(
            features[-1], self.request["predict"]["instance_table"]["rows"][0][1:]
        )
        self.assertEqual(list(columns), lab.FEATURES)
        self.assertEqual(columns["error_count"], "Errors in the previous day.")
        self.assertEqual(description, self.request["description"])

    def test_invalid_context_fails_before_loading_any_model(self):
        with mock.patch.object(local_language, "checkpoint") as checkpoint:
            for invalid in [
                {"description": None},
                {"description": " "},
                {"columns": {"target_col": "Future outcome"}},
                {"columns": {"age_years": 1}},
                {"columns": ["age_years"]},
            ]:
                with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                    local_language.predict(self.request | invalid)
            checkpoint.assert_not_called()

    def test_inference_uses_only_local_files_and_setup_checks_digest(self):
        stub = mock.Mock()
        content = b"test"
        with (
            TemporaryDirectory() as directory,
            mock.patch.dict(sys.modules, {"huggingface_hub": stub}),
            mock.patch.dict(os.environ),
            mock.patch.object(local_language, "FILES", ("lm/config.json",)),
            mock.patch.object(
                local_language,
                "WEIGHTS",
                {"test": (len(content), hashlib.sha256(content).hexdigest())},
            ),
        ):
            snapshot = Path(directory) / local_language.COMMIT
            (snapshot / "lm").mkdir(parents=True)
            (snapshot / "lm/config.json").write_text("{}")
            (snapshot / "tokenizer").mkdir()
            stub.snapshot_download.return_value = str(snapshot)
            (snapshot / "test").write_bytes(content)
            local_language.checkpoint(prepare=True)
            self.assertTrue(
                (snapshot / "tokenizer/config.json").samefile(
                    snapshot / "lm/config.json"
                )
            )
            local_language.checkpoint()
            self.assertEqual(os.environ["HF_HUB_OFFLINE"], "1")
            self.assertTrue(stub.snapshot_download.call_args.kwargs["local_files_only"])
            self.assertFalse(stub.snapshot_download.call_args.kwargs["token"])
            (snapshot / "test").write_bytes(b"fail")
            with self.assertRaisesRegex(ValueError, "checksum mismatch"):
                local_language.checkpoint(prepare=True)

    @skipUnless(
        find_spec("sdm"), "Requires the optional Structured Data Models library"
    )
    def test_real_tensor_shapes_without_model_weights(self):
        import sdm
        import torch

        # Explicitly stub the model output and put 'yes' first to test label lookup.
        with (
            mock.patch.object(local_language, "checkpoint"),
            mock.patch.object(torch.cuda, "is_available", return_value=False),
            mock.patch.object(torch, "set_num_threads"),
            mock.patch.object(sdm.models, "KumoLabsTLP") as model,
        ):
            model.return_value.return_value = sdm.TableTensor.from_tensor(
                torch.tensor([[0.25, 0.75]]), columns=["yes", "no"]
            )
            result = local_language.predict(self.request)
            self.assertEqual(result["score"], 0.25)
            self.assertEqual(result["model"], "tabular-language-predictor")
            arguments = model.return_value.call_args.kwargs
        self.assertEqual(arguments["x_context"].shape, (3000, 6))
        self.assertEqual(arguments["y_context"].shape, (3000, 1))
        self.assertEqual(arguments["x_query"].shape, (1, 6))
        self.assertEqual(arguments["generator"].initial_seed(), 42)
        self.assertEqual(arguments["description"], self.request["description"])
