#!/usr/bin/env python3
"""Adaption workflow guardrail.

Default mode validates a plan locally and never calls Adaption. Execution is
intentionally opt-in because it can spend account credits. The SDK method names
used for create/status/download follow the official workflow documented in
https://docs.adaptionlabs.ai/autoscientist/overview/ and
https://docs.adaptionlabs.ai/autoscientist/download-the-model/.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

SUPPORTED_DEFAULTS = {
    "retrace": None,
    "kavach": None,
}


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser()
    p.add_argument("--domain", choices=sorted(SUPPORTED_DEFAULTS), required=True)
    p.add_argument("--dataset-id", help="A real processed Adaptive Data dataset ID; never invented by this script")
    p.add_argument("--model", help="Exact model ID returned by autoscientist.list_models")
    p.add_argument("--output", type=Path, default=Path("artifacts/adaption/checkpoint.tar"))
    p.add_argument("--completed-run-json", type=Path, help="Saved run identifier input; status is re-read from Adaption before download")
    p.add_argument("--execute", action="store_true", help="Actually call the account SDK; otherwise only validate and print the plan")
    return p


def _field(value: object, name: str) -> object:
    if isinstance(value, dict):
        return value.get(name)
    return getattr(value, name, None)


def main() -> int:
    args = parser().parse_args()
    model = args.model or SUPPORTED_DEFAULTS[args.domain]
    plan = {
        "domain": args.domain,
        "dataset_id": args.dataset_id,
        "model": model,
        "training_method": "instruction",
        "execute": args.execute,
        "note": "SFT requires at least 1,000 effective rows; preference alignment is a separate 12,000-row path and is not generated here.",
    }
    if not args.execute:
        print(json.dumps(plan, indent=2))
        return 0
    if not os.environ.get("ADAPTION_API_KEY"):
        raise SystemExit("--execute requires ADAPTION_API_KEY; no request was sent")

    try:
        from adaption import Adaption  # type: ignore[import-not-found]
    except ImportError as exc:
        raise SystemExit("Install the official Adaption SDK in the training environment; no request was sent") from exc

    client = Adaption(api_key=os.environ["ADAPTION_API_KEY"])

    # Download-only mode needs only the real run ID. It deliberately does not
    # call list_models or require a dataset ID.
    if args.completed_run_json:
        saved = json.loads(args.completed_run_json.read_text())
        run_id = saved.get("id")
        if not isinstance(run_id, str) or not run_id:
            raise SystemExit("Completed-run JSON must contain the real run id")
        run = client.autoscientist.get(run_id)
        if _field(run, "status") != "succeeded" or _field(run, "download_available") is not True:
            raise SystemExit("Refusing download: fresh run status is not succeeded with download_available=true")
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with client.autoscientist.with_streaming_response.download(run_id) as response:
            response.stream_to_file(str(args.output))
        print(json.dumps({"downloaded": str(args.output), "run_id": run_id}, indent=2))
        return 0

    if not args.dataset_id:
        raise SystemExit("Training execution requires a real processed --dataset-id; no ID is fabricated")
    if not model:
        raise SystemExit("Training execution requires an explicit --model from the live account catalog; old draft defaults are not available")

    model_response = client.autoscientist.list_models()
    models = _field(model_response, "models")
    if not isinstance(models, (list, tuple)):
        raise SystemExit("autoscientist.list_models did not return its documented models collection")
    available_ids = {
        _field(item, "id") for item in models
        if isinstance(_field(item, "id"), str)
    }
    if model not in available_ids:
        raise SystemExit(f"Model {model!r} is not listed by autoscientist.list_models")

    run = client.autoscientist.create(
        dataset_id=args.dataset_id,
        model=model,
        training_method="instruction",
    )
    run_id = _field(run, "id")
    print(json.dumps({"created_run_id": run_id, "next_step": "Wait for a succeeded run status, save its id as completed-run JSON, then rerun with --completed-run-json."}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
