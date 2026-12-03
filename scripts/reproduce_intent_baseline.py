#!/usr/bin/env python3
"""Run the exact untouched baseline twice. This starts GPU inference when invoked."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

from intent_eval import EvaluationError, file_hash, load_frozen, read_jsonl


def reproduce(root: Path, output: Path) -> int:
    manifest, rows, _ = load_frozen(root)
    if output.exists():
        raise EvaluationError("Refusing to overwrite any prior two-run evidence")
    output.mkdir(parents=True)
    scripts = Path(__file__).resolve().parent
    for name in ("base-run-1", "base-run-2"):
        destination = output / name
        print("\n" + name + ": exact untouched model inference", flush=True)
        subprocess.run([sys.executable, str(scripts / "qwen_baseline.py"), "--root", str(root), "--out-dir", str(destination), "--run-name", name], check=True)
        print(name + ": deterministic scoring", flush=True)
        subprocess.run([sys.executable, str(scripts / "intent_eval.py"), "--root", str(root), "--predictions", str(destination / "base_predictions.jsonl"), "--out-dir", str(destination)], check=True)
    first = read_jsonl(output / "base-run-1/base_predictions.jsonl")
    second = read_jsonl(output / "base-run-2/base_predictions.jsonl")
    differences = [left["id"] for left, right in zip(first, second) if any(left.get(k) != right.get(k) for k in ("id", "raw_output", "generated_ids", "rendered_token_ids_sha256", "model_receipt_sha256", "decoding_sha256"))]
    comparison = {
        "schema": "retrace.base-repeatability.v1", "base_model_id": manifest["base_model_id"],
        "base_revision": manifest["base_revision"], "test_sha256": manifest["test_sha256"], "n": len(rows),
        "run_1_predictions_sha256": file_hash(output / "base-run-1/base_predictions.jsonl"),
        "run_2_predictions_sha256": file_hash(output / "base-run-2/base_predictions.jsonl"),
        "different_row_ids": differences, "matched_rows": len(rows) - len(differences),
        "status": "matched" if not differences else "NOT READY: repeated baseline differs",
        "tuned_model_executed": False,
    }
    (output / "REPEATABILITY.json").write_text(json.dumps(comparison, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(comparison, indent=2), flush=True)
    if differences:
        return 1
    print("BASELINE CAPTURED TWICE. STOP: do not start training without explicit Adaption credit-spend approval.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--out-dir", type=Path, required=True)
    args = parser.parse_args()
    try:
        return reproduce(args.root, args.out_dir)
    except (EvaluationError, OSError, ValueError, KeyError, subprocess.CalledProcessError) as exc:
        print("NOT READY: " + str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
