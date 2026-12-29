"""Check file handling, inference boundaries and hosted failures without network access."""

import io
import json
import os
import unittest
import urllib.error
from unittest.mock import patch

from source import bring_data, lab, local_kumo


class BringDataTest(unittest.TestCase):
    def setUp(self):
        self.data = {
            "kind": "tabular",
            "action": "validate",
            "text": "temperature,pressure,target\n75,101,no\n77,98,\n90,87,yes\n",
        }

    def test_own_fields_and_query_order(self):
        payload, summary = bring_data.prepare("tabular", self.data["text"], "request")
        self.assertEqual(summary["queryLine"], 3)
        self.assertEqual(
            payload["predict"]["instance_table"]["columns"],
            ["row_id", "temperature", "pressure"],
        )
        self.assertEqual(
            local_kumo.inputs(payload), ([[75, 101], [90, 87], [77, 98]], ["no", "yes"])
        )

    def test_language_sample_uses_one_morning_and_preserves_user_rows(self):
        sample = bring_data.example(bring_data.LANGUAGE)
        full = bring_data.example("tabular")
        summaries = [
            bring_data.prepare(
                bring_data.LANGUAGE, text, "check", bring_data.DESCRIPTION
            )[1]
            for text in (sample, full)
        ]
        self.assertEqual([s["contextRows"] for s in summaries], [100, 3000])
        self.assertEqual([s["positiveRows"] for s in summaries], [2, 67])
        self.assertEqual(sample.splitlines()[-101:], full.splitlines()[-101:])

    def test_malformed_input_does_not_reach_service(self):
        with patch.object(lab, "hosted") as service:
            for text in [
                "x,target\n1,no\n2,yes\n",
                "x,target\n1,no\n2,\n",
                "x,target\n1,no\n2,yes\n3,\n4,\n",
                "x,target\n1,no\n2,yes\nNaN,\n",
                "x,target\n1,no\n2,yes\n=1+1,\n",
                "x,x,target\n1,2,no\n2,3,yes\n3,4,\n",
                "row_id,target\n1,no\n2,yes\n3,\n",
                "x,target\n1,no\n2,yes\n3,4,\n",
                "x" * (bring_data.LIMIT + 1),
            ]:
                with self.subTest(prefix=text[:15]), self.assertRaises(ValueError):
                    bring_data.handle(
                        {**self.data, "text": text, "action": "run", "engine": "hosted"}
                    )
            service.assert_not_called()

    def test_validation_alone_cannot_trigger_runner(self):
        with (
            patch.object(lab, "hosted") as hosted,
            patch.object(bring_data, "execute_local") as local,
        ):
            for kind in (*bring_data.RUNNERS, *bring_data.TRAINING):
                public = bring_data.handle({"kind": kind, "action": "example"})
                preview = bring_data.handle(
                    {**public, "kind": kind, "action": "validate", "engine": "hosted"}
                )
                self.assertEqual(set(preview), {"summary"})
                self.assertTrue(preview["summary"])
            hosted.assert_not_called()
            local.assert_not_called()

    def test_local_inference_does_not_receive_hosted_keys(self):
        with (
            patch.dict(
                os.environ, {"NVIDIA_API_KEY": "fixture", "KUMO_API_KEY": "fixture"}
            ),
            patch("subprocess.run") as run,
        ):
            run.return_value.stdout = json.dumps(
                {
                    "model": "kumo-tabular",
                    "checkpoint": "test",
                    "version": "1",
                    "score": 0.625,
                }
            )
            answer = bring_data.handle(
                {**self.data, "action": "run", "engine": "local"}
            )
            self.assertEqual(answer["score"], 0.625)
            self.assertEqual(answer["engine"], "local")
            self.assertNotIn("NVIDIA_API_KEY", run.call_args.kwargs["env"])
            self.assertNotIn("KUMO_API_KEY", run.call_args.kwargs["env"])
            self.assertNotIn("temperature", str(run.call_args.args))
            self.assertNotIn(
                "temperature",
                json.dumps({k: v for k, v in answer.items() if k != "summary"}),
            )

    def test_service_degradation_has_no_fallback(self):
        with (
            patch.dict(os.environ, {"NVIDIA_API_KEY": "fixture"}, clear=True),
            patch("urllib.request.build_opener") as opener,
            patch.object(bring_data, "execute_local") as local,
        ):
            opener.return_value.open.side_effect = urllib.error.HTTPError(
                lab.PUBLIC,
                400,
                "Bad Request",
                {},
                io.BytesIO(
                    b'{"detail":"internal id: DEGRADED function cannot be invoked"}'
                ),
            )
            with self.assertRaisesRegex(ValueError, "degraded") as problem:
                bring_data.handle({**self.data, "action": "run", "engine": "hosted"})
            self.assertNotIn("internal id", str(problem.exception))
            local.assert_not_called()

    def test_relational_private_service_has_separate_credentials(self):
        with (
            patch.dict(
                os.environ,
                {
                    "KUMO_RELATIONAL_ENDPOINT": "https://service.invalid",
                    "KUMO_API_KEY": "fixture",
                    "NVIDIA_API_KEY": "fixture",
                },
                clear=True,
            ),
            patch("urllib.request.build_opener") as opener,
        ):
            with self.assertRaisesRegex(ValueError, "own server credential"):
                lab.hosted(b"{}", "kumo-relational")
            opener.assert_not_called()
