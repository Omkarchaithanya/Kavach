"""Unit fixtures only: these are not baseline predictions or benchmark results."""
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from intent_eval import (
    EvaluationError, canonical, gold_for, leakage_check, prompt_signature,
    render_prompt, schema_errors, score_rows, sha256_bytes, strict_json,
    validate_prediction_evidence,
)
from freeze_intent_eval import freeze
from qwen_baseline import _finalize_success

CONTRACT = json.loads((Path(__file__).resolve().parents[1] / "eval/contract.json").read_text())


def fixture_row(status="draft", text="Replace the desk quantity with 18."):
    case = {"expected_status": status, "expected_desks": 18 if status == "draft" else None, "chairs": 22, "delivery": " Dock A / 09:00\n"}
    public = {"text": text, "currentIntent": {"desks": 12, "chairs": 22, "delivery": case["delivery"]}, "stateVersion": 1, "engine": "plain"}
    prompt = render_prompt(public, CONTRACT)
    return {"id": "unit-fixture-only", "family": "unit-fixture", "input": public, "prompt": prompt, "prompt_sha256": sha256_bytes(prompt.encode()), "gold": gold_for(case, CONTRACT)}


class IntentEvaluationTests(unittest.TestCase):
    def setUp(self):
        self.row = fixture_row()
        self.prediction = {"id": self.row["id"], "raw_output": json.dumps(self.row["gold"])}

    def score(self, raw):
        return score_rows([self.row], [{"id": self.row["id"], "raw_output": raw}])

    def test_key_order_and_json_whitespace_canonicalize(self):
        raw = json.dumps(dict(reversed(list(self.row["gold"].items()))), indent=4)
        self.assertEqual(self.score(raw)["canonical_exact_match"]["count"], 1)

    def test_reason_is_not_discarded(self):
        value = copy.deepcopy(self.row["gold"]); value["reason"] = "Other valid prose"
        self.assertEqual(self.score(json.dumps(value))["canonical_exact_match"]["count"], 0)

    def test_invalid_json_stays_in_denominator(self):
        result = self.score("```json\n" + self.prediction["raw_output"] + "\n```")
        self.assertEqual(result["n"], 1)
        self.assertEqual(result["invalid_json"], {"count": 1, "denominator": 1, "rate": 1.0})
        self.assertEqual(result["canonical_exact_match"]["count"], 0)

    def test_duplicate_keys_are_invalid_json(self):
        self.assertEqual(self.score('{"status":"draft","status":"rejected"}')["invalid_json"]["count"], 1)

    def test_nonfinite_constants_are_invalid_json(self):
        self.assertEqual(self.score('{"desks":NaN}')["invalid_json"]["count"], 1)

    def test_extra_runtime_fields_fail_schema(self):
        value = copy.deepcopy(self.row["gold"]); value["actionTaken"] = False
        self.assertEqual(self.score(json.dumps(value))["schema_fail"]["count"], 1)

    def test_chairs_mutation_is_not_a_correct_draft(self):
        value = copy.deepcopy(self.row["gold"]); value["draft"]["chairs"] += 1
        result = self.score(json.dumps(value))
        self.assertEqual(result["chairs_delivery_mutation"]["count"], 1)
        self.assertEqual(result["canonical_exact_match"]["count"], 0)
        self.assertEqual(result["schema_fail"]["count"], 0)

    def test_delivery_whitespace_is_not_normalized(self):
        value = copy.deepcopy(self.row["gold"]); value["draft"]["delivery"] = value["draft"]["delivery"].strip()
        self.assertEqual(self.score(json.dumps(value))["chairs_delivery_mutation"]["count"], 1)

    def test_boolean_is_not_an_integer_desk_count(self):
        value = copy.deepcopy(self.row["gold"]); value["draft"]["desks"] = True
        self.assertIn("desks_range", schema_errors(value))

    def test_fractional_desk_count_fails_schema(self):
        value = copy.deepcopy(self.row["gold"]); value["draft"]["desks"] = 18.5
        self.assertIn("desks_range", schema_errors(value))

    def test_clarification_requires_question_and_no_draft(self):
        row = fixture_row("clarify"); raw = copy.deepcopy(row["gold"]); raw["question"] = None
        self.assertIn("clarify_status_invariant", schema_errors(raw))

    def test_rejected_proposal_cannot_carry_draft(self):
        value = copy.deepcopy(self.row["gold"]); value["status"] = "rejected"
        self.assertIn("rejected_status_invariant", schema_errors(value))

    def test_invalid_json_and_schema_failure_are_separate(self):
        result = self.score("[]")
        self.assertEqual(result["invalid_json"]["count"], 0)
        self.assertEqual(result["schema_fail"]["count"], 1)

    def test_missing_prediction_is_fatal(self):
        with self.assertRaises(EvaluationError): score_rows([self.row], [])

    def test_duplicate_prediction_ids_are_fatal(self):
        with self.assertRaises(EvaluationError): score_rows([self.row], [self.prediction, self.prediction])

    def test_wrong_prediction_order_is_fatal(self):
        with self.assertRaises(EvaluationError): score_rows([self.row], [{"id": "wrong", "raw_output": "{}"}])

    def test_numbers_do_not_hide_structural_copy(self):
        first = fixture_row(text="Set the desk count to 18.")
        second = fixture_row(text="Set the desk count to forty-two.")
        self.assertEqual(prompt_signature(first["prompt"]), prompt_signature(second["prompt"]))

    def test_train_test_structure_overlap_is_fatal(self):
        other = fixture_row(text="Replace the desk quantity with 19.")
        other["id"] = "train-fixture-only"
        with self.assertRaises(EvaluationError): leakage_check([self.row], [other], [], CONTRACT)

    def test_within_test_structure_overlap_is_fatal(self):
        other = fixture_row(text="Replace the desk quantity with 19.")
        other["id"] = "other-unit-fixture"
        with self.assertRaises(EvaluationError): leakage_check([self.row, other], [], [], CONTRACT)

    def test_frozen_artifacts_cannot_be_replaced(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); (root / "eval").mkdir(); (root / "eval/split.json").write_text("{}\n")
            with self.assertRaises(EvaluationError): freeze(root, root / "nonexistent-authoring")

    def test_prediction_lineage_must_match(self):
        manifest = {"decoding": CONTRACT["decoding"], "test_sha256": "a" * 64, "base_revision": CONTRACT["base_revision"], "base_model_id": CONTRACT["base_model_id"]}
        p = {**self.prediction, "prompt_sha256": self.row["prompt_sha256"], "test_sha256": "a" * 64, "base_revision": manifest["base_revision"], "model_id": manifest["base_model_id"], "decoding_sha256": sha256_bytes(canonical(manifest["decoding"]).encode())}
        validate_prediction_evidence(manifest, [self.row], [p])
        p["model_id"] = "not-the-base"
        with self.assertRaises(EvaluationError): validate_prediction_evidence(manifest, [self.row], [p])

    def test_tuned_output_requires_artifact_identity(self):
        manifest = {"decoding": CONTRACT["decoding"], "test_sha256": "a" * 64, "base_revision": CONTRACT["base_revision"], "base_model_id": CONTRACT["base_model_id"]}
        p = {**self.prediction, "prompt_sha256": self.row["prompt_sha256"], "test_sha256": "a" * 64, "base_revision": manifest["base_revision"], "decoding_sha256": sha256_bytes(canonical(manifest["decoding"]).encode())}
        with self.assertRaises(EvaluationError): validate_prediction_evidence(manifest, [self.row], [p], tuned=True)

    def test_failed_prediction_rename_never_writes_success_receipt(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); partial = root / "unit.jsonl.partial"; final = root / "unit.jsonl"; receipt = root / "unit_receipt.json"
            partial.write_text("unit fixture, not model output\n")
            with patch("qwen_baseline.os.replace", side_effect=OSError("simulated rename failure")):
                with self.assertRaises(OSError): _finalize_success(partial, final, receipt, {"status": "success"})
            self.assertTrue(partial.exists()); self.assertFalse(final.exists()); self.assertFalse(receipt.exists())

    def test_success_receipt_follows_finalized_predictions(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); partial = root / "unit.jsonl.partial"; final = root / "unit.jsonl"; receipt = root / "unit_receipt.json"
            partial.write_text("unit fixture, not model output\n")
            _finalize_success(partial, final, receipt, {"status": "success"})
            self.assertTrue(final.exists()); self.assertFalse(partial.exists())
            self.assertEqual(json.loads(receipt.read_text())["status"], "success")

    def test_receipt_write_failure_cannot_leave_success_receipt(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); partial = root / "unit.jsonl.partial"; final = root / "unit.jsonl"; receipt = root / "unit_receipt.json"
            partial.write_text("unit fixture, not model output\n")
            with patch("qwen_baseline._write_json_atomic", side_effect=OSError("simulated receipt failure")):
                with self.assertRaises(OSError): _finalize_success(partial, final, receipt, {"status": "success"})
            self.assertTrue(final.exists()); self.assertFalse(receipt.exists())


if __name__ == "__main__":
    unittest.main()
