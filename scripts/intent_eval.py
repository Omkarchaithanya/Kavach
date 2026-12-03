#!/usr/bin/env python3
"""Strict, model-independent scoring for the private RETRACE intent evaluation.

No output repair, runtime gates, canned-model engine, or LLM judge is used.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any


class EvaluationError(ValueError):
    """Invalid or mismatched evidence; callers must fail closed."""


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def file_hash(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def canonical(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def _unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for key, value in pairs:
        if key in out:
            raise EvaluationError(f"Duplicate JSON key: {key}")
        out[key] = value
    return out


def strict_json(text: str) -> Any:
    def reject_constant(value: str) -> Any:
        raise EvaluationError(f"Non-JSON constant: {value}")
    return json.loads(text, object_pairs_hook=_unique_object, parse_constant=reject_constant)


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows = []
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            raise EvaluationError(f"{path.name}:{line_number}: blank JSONL row")
        item = strict_json(line)
        if not isinstance(item, dict):
            raise EvaluationError(f"{path.name}:{line_number}: expected object")
        rows.append(item)
    return rows


def is_integer(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def schema_errors(value: Any) -> list[str]:
    """Mirror the strict four-field schema and status-specific invariants."""
    if not isinstance(value, dict):
        return ["proposal_not_object"]
    errors = []
    if set(value) != {"status", "draft", "question", "reason"}:
        errors.append("proposal_keys")
    status, draft = value.get("status"), value.get("draft")
    question, reason = value.get("question"), value.get("reason")
    if status not in ("draft", "clarify", "rejected"):
        errors.append("status")
    if not isinstance(reason, str) or not 1 <= len(reason) <= 500:
        errors.append("reason")
    if question is not None and (not isinstance(question, str) or not 1 <= len(question) <= 300):
        errors.append("question")
    if draft is not None:
        if not isinstance(draft, dict):
            errors.append("draft_not_object")
        else:
            if set(draft) != {"desks", "chairs", "delivery"}:
                errors.append("draft_keys")
            if not is_integer(draft.get("desks")) or not 1 <= draft.get("desks", 0) <= 1000:
                errors.append("desks_range")
            if not is_integer(draft.get("chairs")):
                errors.append("chairs_type")
            if not isinstance(draft.get("delivery"), str):
                errors.append("delivery_type")
    if status == "draft" and (not isinstance(draft, dict) or question is not None):
        errors.append("draft_status_invariant")
    if status == "clarify" and (draft is not None or not isinstance(question, str) or not question):
        errors.append("clarify_status_invariant")
    if status == "rejected" and (draft is not None or question is not None):
        errors.append("rejected_status_invariant")
    return errors


def gold_for(case: dict[str, Any], contract: dict[str, Any]) -> dict[str, Any]:
    status = case["expected_status"]
    if status not in ("draft", "clarify", "rejected"):
        raise EvaluationError("Invalid authored status")
    desks = case["expected_desks"]
    if status == "draft" and (not is_integer(desks) or not 1 <= desks <= 1000):
        raise EvaluationError("Invalid authored desk target")
    if status != "draft" and desks is not None:
        raise EvaluationError("Non-draft carries a gold desk target")
    return {
        "status": status,
        "draft": {"desks": desks, "chairs": case["chairs"], "delivery": case["delivery"]} if status == "draft" else None,
        "question": contract["canonical_question"] if status == "clarify" else None,
        "reason": contract["canonical_reasons"][status],
    }


def render_prompt(public_input: dict[str, Any], contract: dict[str, Any]) -> str:
    """Same frozen instructions for every row; no per-row gold or family included."""
    return "\n".join(contract["instructions"] + ["PUBLIC_INPUT_JSON:", canonical(public_input)])


def public_input_from_prompt(prompt: str) -> dict[str, Any]:
    marker = "PUBLIC_INPUT_JSON:\n"
    if marker not in prompt:
        raise EvaluationError("Intent prompt has no public input marker")
    value = strict_json(prompt.rsplit(marker, 1)[1])
    if not isinstance(value, dict) or not isinstance(value.get("text"), str):
        raise EvaluationError("Invalid public input")
    return value


NUMBER_WORDS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand dozen".split()


def linguistic_signature(text: str) -> str:
    """Mask surface quantities, not arbitrary case-specific IDs or target labels."""
    text = text.casefold()
    text = re.sub(r"[+-]?\d+(?:\.\d+)?", " <num> ", text)
    text = re.sub(r"\b(?:" + "|".join(NUMBER_WORDS) + r")\b", " <num> ", text)
    text = re.sub(r"[^\w<>]+", " ", text, flags=re.UNICODE)
    text = re.sub(r"(?:<num>\s*)+", "<num> ", text)
    return " ".join(text.split())


def prompt_signature(prompt: str) -> str:
    # State/desk/chair quantities and opaque delivery do not hide paraphrase copies.
    return sha256_bytes(linguistic_signature(public_input_from_prompt(prompt)["text"]).encode("utf-8"))


def _shingles(text: str, size: int = 3) -> set[tuple[str, ...]]:
    tokens = linguistic_signature(text).split()
    return {tuple(tokens[i:i + size]) for i in range(max(0, len(tokens) - size + 1))}


def leakage_check(test: list[dict[str, Any]], train: list[dict[str, Any]], val: list[dict[str, Any]], contract: dict[str, Any]) -> dict[str, Any]:
    """Fail on exact/quantity-masked structure or conservative trigram overlap."""
    reference = [("train", row) for row in train] + [("val", row) for row in val]
    signatures: dict[str, list[str]] = {}
    prepared = []
    for split, row in reference:
        sig = prompt_signature(row["prompt"])
        signatures.setdefault(sig, []).append(f"{split}:{row['id']}")
        prepared.append((split, row["id"], _shingles(public_input_from_prompt(row["prompt"])["text"])))
    test_seen: dict[str, str] = {}
    collisions = []
    near = []
    threshold = contract["dedup"]["trigram_jaccard_threshold"]
    for row in test:
        sig = prompt_signature(row["prompt"])
        if sig in signatures:
            collisions.append({"test_id": row["id"], "reference_ids": signatures[sig]})
        if sig in test_seen:
            collisions.append({"test_id": row["id"], "reference_ids": ["test:" + test_seen[sig]]})
        test_seen[sig] = row["id"]
        test_shingles = _shingles(public_input_from_prompt(row["prompt"])["text"])
        for split, ref_id, ref_shingles in prepared:
            union = test_shingles | ref_shingles
            score = len(test_shingles & ref_shingles) / len(union) if union else 0.0
            if score >= threshold and min(len(test_shingles), len(ref_shingles)) >= 3:
                near.append({"test_id": row["id"], "reference_id": ref_id, "reference_split": split, "jaccard": score})
        prepared.append(("test", row["id"], test_shingles))
    if collisions or near:
        raise EvaluationError("Leakage/duplicate screen failed: " + canonical({"structural": collisions, "near": near}))
    return {"structural_collisions": 0, "near_duplicate_collisions": 0, "test_rows": len(test), "train_screen_rows": len(train), "val_screen_rows": len(val), "threshold": threshold}


def load_frozen(root: str | Path) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]]:
    root = Path(root)
    manifest = strict_json((root / "eval/split.json").read_text(encoding="utf-8"))
    contract_path = root / "eval/contract.json"
    contract = strict_json(contract_path.read_text(encoding="utf-8"))
    if file_hash(contract_path) != manifest["contract_sha256"]:
        raise EvaluationError("Frozen contract hash mismatch")
    if contract["base_model_id"] != manifest["base_model_id"] or contract["base_revision"] != manifest["base_revision"]:
        raise EvaluationError("Frozen base identity mismatch")
    if contract["decoding"] != manifest["decoding"]:
        raise EvaluationError("Frozen decoding mismatch")
    test_path = root / manifest["test_file"]
    if file_hash(test_path) != manifest["test_sha256"]:
        raise EvaluationError("Frozen test hash mismatch")
    rows = read_jsonl(test_path)
    ids = [row["id"] for row in rows]
    if len(rows) < 300 or ids != manifest["test_ids"] or len(set(ids)) != len(ids):
        raise EvaluationError("Frozen test IDs/count mismatch")
    for row in rows:
        if row["prompt_sha256"] != sha256_bytes(row["prompt"].encode("utf-8")):
            raise EvaluationError("Frozen row prompt hash mismatch: " + row["id"])
        if row["prompt"] != render_prompt(row["input"], contract):
            raise EvaluationError("Frozen row prompt contract mismatch: " + row["id"])
        if schema_errors(row["gold"]):
            raise EvaluationError("Invalid frozen gold: " + row["id"])
        expected = row["gold"].get("draft")
        current = row["input"]["currentIntent"]
        if isinstance(expected, dict) and (expected["chairs"] != current["chairs"] or expected["delivery"] != current["delivery"]):
            raise EvaluationError("Frozen gold changes a preserved field: " + row["id"])
    screens = []
    for split in ("train", "val"):
        path = root / manifest[split + "_screen_file"]
        if file_hash(path) != manifest[split + "_screen_sha256"]:
            raise EvaluationError(split + " screen hash mismatch")
        screen = read_jsonl(path)
        if [r["id"] for r in screen] != manifest[split + "_ids"]:
            raise EvaluationError(split + " screen IDs mismatch")
        screens.append(screen)
    leakage_check(rows, screens[0], screens[1], contract)
    leakage_check(screens[1], screens[0], [], contract)
    return manifest, rows, contract


def score_rows(rows: list[dict[str, Any]], predictions: list[dict[str, Any]]) -> dict[str, Any]:
    expected_ids = [r["id"] for r in rows]
    actual_ids = [p.get("id") for p in predictions]
    if actual_ids != expected_ids or len(set(actual_ids)) != len(actual_ids):
        raise EvaluationError("Predictions must contain every frozen ID once, in frozen order")
    counts: Counter[str] = Counter()
    families: dict[str, Counter[str]] = {}
    details = []
    for row, prediction in zip(rows, predictions):
        family = families.setdefault(row["family"], Counter())
        flags = {"n": 1, "canonical_exact_match": 0, "invalid_json": 0, "schema_fail": 0, "chairs_delivery_mutation": 0}
        errors = []
        decoded = None
        try:
            raw = prediction["raw_output"]
            if not isinstance(raw, str):
                raise EvaluationError("raw_output must be a string")
            decoded = strict_json(raw)
        except (ValueError, TypeError, KeyError) as exc:
            flags["invalid_json"] = 1
            errors = [str(exc)]
        if not flags["invalid_json"]:
            errors = schema_errors(decoded)
            if errors:
                flags["schema_fail"] = 1
            draft = decoded.get("draft") if isinstance(decoded, dict) else None
            current = row["input"]["currentIntent"]
            if isinstance(draft, dict) and (draft.get("chairs") != current["chairs"] or draft.get("delivery") != current["delivery"]):
                flags["chairs_delivery_mutation"] = 1
            if not errors and not flags["chairs_delivery_mutation"] and canonical(decoded) == canonical(row["gold"]):
                flags["canonical_exact_match"] = 1
        counts.update(flags)
        family.update(flags)
        details.append({"id": row["id"], "family": row["family"], **flags, "errors": errors})
    def report(c: Counter[str]) -> dict[str, Any]:
        n = c["n"]
        return {"n": n, **{key: {"count": c[key], "denominator": n, "rate": c[key] / n if n else None} for key in ("canonical_exact_match", "invalid_json", "schema_fail", "chairs_delivery_mutation")}}
    return {**report(counts), "per_family": {key: report(value) for key, value in sorted(families.items())}, "details": details}


def validate_prediction_evidence(manifest: dict[str, Any], rows: list[dict[str, Any]], predictions: list[dict[str, Any]], *, tuned: bool = False) -> None:
    if len(predictions) != len(rows):
        raise EvaluationError("Incomplete predictions")
    decoding_hash = sha256_bytes(canonical(manifest["decoding"]).encode("utf-8"))
    for row, p in zip(rows, predictions):
        for key, expected in (("id", row["id"]), ("prompt_sha256", row["prompt_sha256"]), ("test_sha256", manifest["test_sha256"]), ("base_revision", manifest["base_revision"]), ("decoding_sha256", decoding_hash)):
            if p.get(key) != expected:
                raise EvaluationError(f"Prediction {row['id']} evidence mismatch: {key}")
        if not tuned and p.get("model_id") != manifest["base_model_id"]:
            raise EvaluationError("Wrong baseline model ID")
        if tuned and not p.get("tuned_artifact_id"):
            raise EvaluationError("Tuned prediction has no verified artifact identity")


def format_table(result: dict[str, Any]) -> str:
    lines = ["| Slice | n | Exact match | Invalid JSON | Schema fail | Chairs/delivery mutation |", "|:--|--:|--:|--:|--:|--:|"]
    for label, r in [("all", result)] + list(result["per_family"].items()):
        values = [f"{r[k]['count']}/{r['n']}" for k in ("canonical_exact_match", "invalid_json", "schema_fail", "chairs_delivery_mutation")]
        lines.append("| " + " | ".join([label, str(r["n"])] + values) + " |")
    return "\n".join(lines) + "\n"


def score_file(root: Path, predictions_path: Path) -> tuple[dict[str, Any], str]:
    manifest, rows, _ = load_frozen(root)
    predictions = read_jsonl(predictions_path)
    validate_prediction_evidence(manifest, rows, predictions)
    result = {"schema": "retrace.intent-score.v1", "model_id": manifest["base_model_id"], "base_revision": manifest["base_revision"], "test_sha256": manifest["test_sha256"], "predictions_sha256": file_hash(predictions_path), "metric": manifest["metric"], "seed": manifest["seed"], **score_rows(rows, predictions)}
    return result, format_table(result)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--predictions", type=Path)
    parser.add_argument("--out-dir", type=Path)
    args = parser.parse_args()
    try:
        if args.verify_only:
            manifest, rows, _ = load_frozen(args.root)
            print(canonical({"status": "FROZEN_INPUT_VERIFIED", "n": len(rows), "test_sha256": manifest["test_sha256"], "base_model_id": manifest["base_model_id"], "model_executed": False}))
            return 0
        if args.predictions is None or args.out_dir is None:
            raise EvaluationError("Scoring requires --predictions and --out-dir")
        result, table = score_file(args.root, args.predictions)
        args.out_dir.mkdir(parents=True, exist_ok=True)
        for name, text in (("base_scores.json", json.dumps(result, ensure_ascii=False, indent=2) + "\n"), ("BASE_RESULTS.md", "# Untouched base result\n\n" + table)):
            target = args.out_dir / name
            if target.exists():
                raise EvaluationError("Refusing to overwrite score evidence: " + str(target))
            target.write_text(text, encoding="utf-8")
        print(table)
        return 0
    except (EvaluationError, OSError, KeyError, TypeError, ValueError) as exc:
        print("NOT READY: " + str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
