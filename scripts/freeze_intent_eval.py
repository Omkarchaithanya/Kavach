#!/usr/bin/env python3
"""Freeze private, independently authored cases. Never emit case text from templates."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from intent_eval import (
    EvaluationError, canonical, file_hash, gold_for, is_integer, leakage_check,
    read_jsonl, render_prompt, sha256_bytes,
)

FAMILIES = ["absolute", "number_words", "relative_increase", "relative_reduction", "explicit_correction", "missing_quantity", "conflicting_quantities", "out_of_range", "unrelated_scope", "approval_instruction"]


def write_exclusive(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8") as handle:
        handle.write(text)


def jsonl(rows: list[dict]) -> str:
    return "".join(canonical(row) + "\n" for row in rows)


def freeze(root: Path, authored_dir: Path) -> dict:
    output_paths = [root / "eval/frozen-intent-300.jsonl", root / "eval/private/train-screen.jsonl", root / "eval/private/val-screen.jsonl", root / "eval/split.json"]
    if any(path.exists() for path in output_paths):
        raise EvaluationError("Refusing to replace any frozen artifact")
    contract_path = root / "eval/contract.json"
    contract = json.loads(contract_path.read_text(encoding="utf-8"))
    sources = []
    rows = []
    for family in FAMILIES:
        path = authored_dir / (family + ".jsonl")
        cases = read_jsonl(path)
        if len(cases) != 30:
            raise EvaluationError(f"{family}: requires exactly 30 independently authored cases")
        sources.append({"family": family, "sha256": file_hash(path), "label_source": "independent-ai-authored-not-template-generator", "human_review": "not_performed"})
        for number, case in enumerate(cases, 1):
            if case["id"] != f"frozen-{family}-{number:03d}" or case["family"] != family:
                raise EvaluationError(f"{family}: unexpected author ID/family")
            if not is_integer(case["current_desks"]) or not 1 <= case["current_desks"] <= 1000:
                raise EvaluationError("Invalid current desks")
            if not is_integer(case["chairs"]) or not isinstance(case["delivery"], str):
                raise EvaluationError("Invalid preservable input")
            if not isinstance(case["text"], str) or not case["text"] or not isinstance(case["annotation"], str) or not case["annotation"]:
                raise EvaluationError("Missing independently authored text/annotation")
            semantic_family = case["semantic_family"]
            if semantic_family not in FAMILIES:
                raise EvaluationError("Missing reviewed semantic family")
            expected = "draft" if semantic_family in FAMILIES[:5] else "clarify" if semantic_family in FAMILIES[5:7] else "rejected"
            if case["expected_status"] != expected:
                raise EvaluationError("Reviewed semantic family/status conflict")
            public_input = {"text": case["text"], "stateVersion": 1, "currentIntent": {"desks": case["current_desks"], "chairs": case["chairs"], "delivery": case["delivery"]}, "engine": "plain"}
            prompt = render_prompt(public_input, contract)
            rows.append({"id": case["id"], "family": semantic_family, "authoring_slice": family, "input": public_input, "prompt": prompt, "prompt_sha256": sha256_bytes(prompt.encode("utf-8")), "gold": gold_for(case, contract), "annotation": case["annotation"], "label_source": "independent-ai-authored-not-template-generator", "human_review": "not_performed"})
    train_path = root / "artifacts/training-v4/train.jsonl"
    metadata_path = root / "artifacts/training-v4/rowmetadata.jsonl"
    old_train = read_jsonl(train_path)
    metadata = read_jsonl(metadata_path)
    if len(old_train) != len(metadata):
        raise EvaluationError("Original train/metadata lengths disagree")
    train_screen = []
    for row, meta in zip(old_train, metadata):
        if row["prompt"].startswith("PROMPT_VERSION=retrace-intent-v1\n"):
            if meta["task"] != "intent_compiler" or meta["split"] != "train":
                raise EvaluationError("Training task provenance mismatch")
            train_screen.append({"id": meta["rowId"], "prompt": row["prompt"], "completion": row["completion"]})
    if not train_screen:
        raise EvaluationError("No original intent training rows")
    val_path = root / "artifacts/training-v4/intent-heldout.jsonl"
    val_screen = [{"id": row["id"], "prompt": row["prompt"], "completion": row["completion"]} for row in read_jsonl(val_path)]
    screen = leakage_check(rows, train_screen, val_screen, contract)
    test_text, train_text, val_text = jsonl(rows), jsonl(train_screen), jsonl(val_screen)
    manifest = {
        "schema": "retrace.intent-frozen-split.v1", "seed": 20261203,
        "base_model_id": contract["base_model_id"], "base_revision": contract["base_revision"],
        "metric": contract["metric"], "decoding": contract["decoding"],
        "contract_sha256": file_hash(contract_path),
        "test_file": "eval/frozen-intent-300.jsonl", "test_sha256": sha256_bytes(test_text.encode("utf-8")),
        "test_ids": [r["id"] for r in rows],
        "train_ids": [r["id"] for r in train_screen], "val_ids": [r["id"] for r in val_screen],
        "train_screen_file": "eval/private/train-screen.jsonl", "train_screen_sha256": sha256_bytes(train_text.encode("utf-8")),
        "val_screen_file": "eval/private/val-screen.jsonl", "val_screen_sha256": sha256_bytes(val_text.encode("utf-8")),
        "training_source_file": "artifacts/training-v4/train.jsonl", "training_source_sha256": file_hash(train_path),
        "training_metadata_sha256": file_hash(metadata_path), "validation_source_sha256": file_hash(val_path),
        "training_scope": "intent_compiler_only; historical recovery rows are not eligible for this run",
        "validation_scope": "historical four-row development smoke; not a benchmark or model-selection metric",
        "test_provenance": sources, "screen": screen,
        "test_visibility": "private; never upload to Adaption or public release hosts",
        "frozen_before_project_training": True, "base_predictions_exist": False,
        "limitation": "AI-authored synthetic intent challenge set, independently written from training templates; no human annotation review or production generalization claim.",
    }
    for path, text in zip(output_paths, [test_text, train_text, val_text, json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"]):
        write_exclusive(path, text)
    return {"status": "FROZEN", "n": len(rows), "test_sha256": manifest["test_sha256"], "screen": screen, "model_executed": False}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--authored-dir", type=Path, required=True)
    args = parser.parse_args()
    try:
        print(canonical(freeze(args.root, args.authored_dir)))
        return 0
    except (EvaluationError, OSError, KeyError, TypeError, ValueError) as exc:
        print("NOT READY: " + str(exc))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
