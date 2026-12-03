#!/usr/bin/env python3
"""Run the untouched, pinned Qwen baseline against the frozen evaluation rows.

This runner deliberately contains no training path, adapter path, output repair,
filtering, extraction, or judging.  It is intended to be executed only in the
GPU environment where the exact upstream snapshot can be loaded.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import os
import platform
import re
import sys
import tempfile
from collections.abc import Mapping
from pathlib import Path
from typing import Any


MODEL_ID = "Qwen/Qwen3.5-4B"
BASE_REVISION = "851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a"
MAX_INPUT_TOKENS = 4096
MAX_NEW_TOKENS = 384
RUN_NAMES = ("base-run-1", "base-run-2")
EXPECTED_DEPENDENCIES = {
    "transformers": "5.25.1",
    "accelerate": "1.16.0",
    "safetensors": "0.8.0",
    "huggingface_hub": "2.5.0",
}
CONTRACT_METADATA_FILES = {
    "config.json": "base_config_sha256",
    "tokenizer_config.json": "base_tokenizer_config_sha256",
    "chat_template.jinja": "base_chat_template_file_sha256",
}

EXPECTED_DECODING = {
    "do_sample": False,
    "temperature": 0,
    "max_new_tokens": MAX_NEW_TOKENS,
    "enable_thinking": False,
    "dtype": "float16",
    "attention": "eager",
}
_HEX64 = re.compile(r"^[0-9a-fA-F]{64}$")


class BaselineError(RuntimeError):
    """A validation or execution failure that must never produce predictions."""


def _canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
        allow_nan=False,
    ).encode("utf-8")


def _sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def _sha256_json(value: Any) -> str:
    return _sha256_bytes(_canonical_bytes(value))


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _write_json_atomic(path: Path, value: Any) -> None:
    """Write a new JSON file atomically, refusing an existing destination."""
    if path.exists():
        raise BaselineError(f"refusing to overwrite existing output: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary_name = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent)
    )
    temporary = Path(temporary_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(value, handle, ensure_ascii=False, sort_keys=True, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        if path.exists():
            raise BaselineError(f"refusing to overwrite existing output: {path}")
        os.replace(temporary, path)
    finally:
        try:
            temporary.unlink()
        except FileNotFoundError:
            pass


def _finalize_success(partial_path: Path, predictions_path: Path, receipt_path: Path, receipt: dict[str, Any]) -> None:
    """A success receipt may only follow an already-finalized prediction artifact."""
    if predictions_path.exists() or receipt_path.exists():
        raise BaselineError("refusing to overwrite finalized prediction or receipt evidence")
    os.replace(partial_path, predictions_path)
    _write_json_atomic(receipt_path, receipt)


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Run exact pinned Qwen baseline inference over a frozen bundle."
    )
    parser.add_argument("--root", type=Path, required=True, help="Private frozen bundle root")
    parser.add_argument("--out-dir", type=Path, required=True, help="Run output directory")
    parser.add_argument("--run-name", choices=RUN_NAMES, required=True)
    return parser


def _script_import_frozen_loader() -> Any:
    """Import the parent-owned loader from this scripts directory only."""
    script_dir = str(Path(__file__).resolve().parent)
    if script_dir not in sys.path:
        sys.path.insert(0, script_dir)
    try:
        from intent_eval import load_frozen  # type: ignore[import-not-found]
    except ImportError as exc:
        raise BaselineError("scripts/intent_eval.py with load_frozen is required") from exc
    return load_frozen


def _validate_frozen(
    manifest: Any, rows: Any, contract: Any
) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]]:
    if not isinstance(manifest, dict):
        raise BaselineError("load_frozen returned a non-dict manifest")
    if not isinstance(rows, list):
        raise BaselineError("load_frozen returned a non-list rows collection")
    if not isinstance(contract, dict):
        raise BaselineError("load_frozen returned a non-dict contract")

    if manifest.get("base_model_id") != MODEL_ID:
        raise BaselineError("frozen manifest base_model_id is not the pinned Qwen model")
    if manifest.get("base_revision") != BASE_REVISION:
        raise BaselineError("frozen manifest base_revision is not the pinned upstream revision")
    if not isinstance(manifest.get("test_sha256"), str) or not _HEX64.fullmatch(
        manifest["test_sha256"]
    ):
        raise BaselineError("frozen manifest test_sha256 must be a SHA-256 hex digest")
    if not isinstance(manifest.get("seed"), int) or isinstance(manifest["seed"], bool):
        raise BaselineError("frozen manifest seed must be an integer")
    if manifest.get("decoding") != EXPECTED_DECODING:
        raise BaselineError("frozen manifest decoding does not match the required baseline decoding")

    seen_ids: set[str] = set()
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            raise BaselineError(f"frozen row {index} is not an object")
        for field in ("id", "prompt", "prompt_sha256"):
            if field not in row:
                raise BaselineError(f"frozen row {index} is missing {field}")
        row_id = row["id"]
        row_key = json.dumps(row_id, ensure_ascii=False, sort_keys=True)
        if row_key in seen_ids:
            raise BaselineError(f"duplicate frozen row id: {row_id!r}")
        seen_ids.add(row_key)
        if not isinstance(row["prompt"], str):
            raise BaselineError(f"frozen row {index} prompt is not a string")
        prompt_digest = _sha256_bytes(row["prompt"].encode("utf-8"))
        if row["prompt_sha256"] != prompt_digest:
            raise BaselineError(f"prompt_sha256 mismatch for frozen row {row_id!r}")

    weight_files = contract.get("base_weight_files")
    if not isinstance(weight_files, list) or not weight_files:
        raise BaselineError("contract base_weight_files must be a non-empty list")
    for item in weight_files:
        if not isinstance(item, dict):
            raise BaselineError("each base_weight_files entry must be an object")
        relative = item.get("path")
        digest = item.get("sha256")
        if (
            not isinstance(relative, str)
            or not relative
            or Path(relative).is_absolute()
            or ".." in Path(relative).parts
        ):
            raise BaselineError(f"invalid base weight path: {relative!r}")
        if not isinstance(digest, str) or not _HEX64.fullmatch(digest):
            raise BaselineError(f"invalid base weight SHA-256 for {relative!r}")

    if contract.get("input_token_cap") != MAX_INPUT_TOKENS:
        raise BaselineError("frozen input_token_cap is not the required 4096 tokens")
    for field in CONTRACT_METADATA_FILES.values():
        digest = contract.get(field)
        if not isinstance(digest, str) or not _HEX64.fullmatch(digest):
            raise BaselineError(f"contract {field} must be a SHA-256 hex digest")
    dependencies = contract.get("dependencies")
    if not isinstance(dependencies, dict):
        raise BaselineError("contract dependencies must be an object")
    for package, expected in EXPECTED_DEPENDENCIES.items():
        contract_key = package.replace("_", "-") if package == "huggingface_hub" else package
        if dependencies.get(contract_key) != expected:
            raise BaselineError(f"contract dependency {contract_key} is not pinned to {expected}")

    return manifest, rows, contract


def _snapshot_allow_patterns() -> list[str]:
    # Keep this list explicit: no model code or unrelated repository files are
    # fetched, while all Qwen config/tokenizer/safetensor files are available.
    return [
        "config.json",
        "generation_config.json",
        "tokenizer.json",
        "tokenizer_config.json",
        "special_tokens_map.json",
        "chat_template.jinja",
        "*.safetensors",
        "*.safetensors.index.json",
        "*.model",
        "*.model.*",
        "merges.txt",
        "vocab.json",
    ]


def _verify_snapshot_weights(snapshot_dir: Path, contract: dict[str, Any]) -> dict[str, str]:
    digests: dict[str, str] = {}
    for item in contract["base_weight_files"]:
        relative = Path(item["path"])
        path = snapshot_dir / relative
        if not path.is_file():
            raise BaselineError(f"expected upstream base weight is missing: {relative}")
        actual = _sha256_file(path)
        expected = item["sha256"].lower()
        if actual != expected:
            raise BaselineError(
                f"base weight hash mismatch for {relative}: expected {expected}, got {actual}"
            )
        digests[item["path"]] = actual

    adapter_files = sorted(
        path.relative_to(snapshot_dir).as_posix()
        for path in snapshot_dir.rglob("*")
        if path.is_file()
        and (path.name == "adapter_config.json" or path.name.startswith("adapter_model"))
    )
    if adapter_files:
        raise BaselineError(f"adapter artifacts present in upstream snapshot: {adapter_files}")
    return digests


def _verify_snapshot_metadata(snapshot_dir: Path, contract: dict[str, Any]) -> dict[str, str]:
    digests: dict[str, str] = {}
    for filename, contract_field in CONTRACT_METADATA_FILES.items():
        path = snapshot_dir / filename
        if not path.is_file():
            raise BaselineError(f"expected upstream metadata file is missing: {filename}")
        actual = _sha256_file(path)
        expected = contract[contract_field].lower()
        if actual != expected:
            raise BaselineError(
                f"upstream metadata hash mismatch for {filename}: expected {expected}, got {actual}"
            )
        digests[filename] = actual
    return digests


def _package_versions(torch: Any, transformers: Any, huggingface_hub: Any) -> dict[str, str]:
    versions: dict[str, str] = {
        "python": platform.python_version(),
        "torch": str(getattr(torch, "__version__", "unknown")),
        "transformers": str(getattr(transformers, "__version__", "unknown")),
        "huggingface_hub": str(getattr(huggingface_hub, "__version__", "unknown")),
    }
    for package in ("tokenizers", "safetensors", "accelerate"):
        try:
            versions[package] = importlib.metadata.version(package)
        except importlib.metadata.PackageNotFoundError:
            versions[package] = "not-installed"
    return versions


def _validate_dependency_versions(package_versions: dict[str, str]) -> None:
    for package, expected in EXPECTED_DEPENDENCIES.items():
        actual = package_versions[package]
        if actual != expected:
            raise BaselineError(
                f"dependency version mismatch for {package}: expected {expected}, got {actual}"
            )


def _hardware(torch: Any) -> dict[str, Any]:
    if not torch.cuda.is_available():
        raise BaselineError("CUDA GPU is required; torch.cuda.is_available() is false")
    if torch.cuda.device_count() < 1:
        raise BaselineError("CUDA GPU is required; no CUDA devices are visible")
    torch.cuda.set_device(0)
    properties = torch.cuda.get_device_properties(0)
    return {
        "cuda_device": "cuda:0",
        "device_count": int(torch.cuda.device_count()),
        "name": str(properties.name),
        "total_memory_bytes": int(properties.total_memory),
        "compute_capability": [int(properties.major), int(properties.minor)],
        "torch_cuda_version": str(getattr(torch.version, "cuda", "unknown")),
    }


def _seed_reproducibility(torch: Any, seed: int) -> None:
    torch.manual_seed(seed)
    torch.cuda.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    try:
        torch.use_deterministic_algorithms(True)
    except (AttributeError, RuntimeError):
        # Deterministic mode is best effort across supported CUDA releases; the
        # receipt records the requested seed, and the runner makes no hardware
        # independent bitwise-reproducibility claim.
        pass
    if hasattr(torch.backends, "cudnn"):
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False


def _render_prompt(tokenizer: Any, prompt: str, torch: Any) -> Any:
    rendered = tokenizer.apply_chat_template(
        [{"role": "user", "content": prompt}],
        tokenize=True,
        add_generation_prompt=True,
        enable_thinking=False,
        return_tensors="pt",
    )
    if isinstance(rendered, Mapping):
        rendered = rendered.get("input_ids")
    if rendered is None or not hasattr(rendered, "ndim") or rendered.ndim != 2:
        raise BaselineError("tokenizer chat template did not return a rank-2 input tensor")
    if rendered.shape[0] != 1:
        raise BaselineError("tokenizer chat template returned more than one input row")
    input_length = int(rendered.shape[1])
    if input_length > MAX_INPUT_TOKENS:
        raise BaselineError(
            f"rendered prompt has {input_length} tokens; maximum is {MAX_INPUT_TOKENS}; no truncation is allowed"
        )
    if rendered.dtype not in (torch.int64, torch.int32):
        rendered = rendered.to(dtype=torch.long)
    return rendered


def _model_receipt(
    *,
    manifest: dict[str, Any],
    contract: dict[str, Any],
    package_versions: dict[str, str],
    hardware: dict[str, Any],
    model: Any,
    tokenizer: Any,
    metadata_digests: dict[str, str],
    weight_digests: dict[str, str],
) -> dict[str, Any]:
    chat_template = getattr(tokenizer, "chat_template", None)
    if isinstance(chat_template, str):
        chat_template_bytes = chat_template.encode("utf-8")
    else:
        chat_template_bytes = _canonical_bytes(chat_template)
    active_chat_template_digest = _sha256_bytes(chat_template_bytes)
    if active_chat_template_digest != metadata_digests["chat_template.jinja"]:
        raise BaselineError(
            "active tokenizer chat_template hash does not match verified upstream chat_template.jinja"
        )
    model_config = model.config.to_dict()
    return {
        "model_id": MODEL_ID,
        "base_revision": BASE_REVISION,
        "package_versions": package_versions,
        "hardware": hardware,
        "model_config": model_config,
        "upstream_generation_config": model.generation_config.to_dict(),
        "tokenizer_chat_template_sha256": active_chat_template_digest,
        "verified_snapshot_metadata_digests": metadata_digests,
        "weight_digests": weight_digests,
        "determinism_environment": {"CUBLAS_WORKSPACE_CONFIG": os.environ.get("CUBLAS_WORKSPACE_CONFIG")},
        "contract_sources": {
            "model_card": contract.get("base_model_card"),
            "config_file": "config.json",
            "tokenizer_config_file": "tokenizer_config.json",
            "chat_template_file": "chat_template.jinja",
        },
        "base_weight_files": contract["base_weight_files"],
        "seed": manifest["seed"],
        "decoding": manifest["decoding"],
        "generation_args": {
            "do_sample": False,
            "max_new_tokens": MAX_NEW_TOKENS,
            "attention": "eager",
            "dtype": "float16",
        },
        "greedy_rationale": (
            "do_sample=false is the temperature-zero equivalent; temperature=0 is intentionally "
            "not passed with do_sample=false."
        ),
        "reproducibility_note": (
            "The requested seed and deterministic settings are recorded; bitwise reproducibility "
            "across different hardware or CUDA stacks is not promised."
        ),
    }


def _ensure_cuda_fp16_model(model: Any, torch: Any) -> None:
    for parameter in model.parameters():
        if parameter.device.type != "cuda" or parameter.device.index != 0:
            raise BaselineError("model parameter is not resident on CUDA device 0")
        if parameter.dtype != torch.float16:
            raise BaselineError(f"model parameter is not float16: {parameter.dtype}")


def _generated_ids(output: Any, input_length: int) -> list[int]:
    sequences = getattr(output, "sequences", output)
    if not hasattr(sequences, "ndim") or sequences.ndim != 2 or sequences.shape[0] != 1:
        raise BaselineError("model.generate returned an unexpected sequence tensor")
    values = sequences[0, input_length:].detach().to("cpu").tolist()
    if not all(isinstance(value, int) for value in values):
        raise BaselineError("generated token IDs were not integers")
    return values


def _stop_reason(generated_ids: list[int], tokenizer: Any) -> str:
    eos = getattr(tokenizer, "eos_token_id", None)
    if isinstance(eos, int):
        eos_ids = {eos}
    elif isinstance(eos, (list, tuple, set)):
        eos_ids = {int(value) for value in eos}
    else:
        eos_ids = set()
    if eos_ids.intersection(generated_ids):
        return "eos_token"
    if len(generated_ids) >= MAX_NEW_TOKENS:
        return "max_new_tokens"
    return "generation_stop"


def _run(
    root: Path,
    out_dir: Path,
    run_name: str,
) -> tuple[list[Any], Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    predictions_path = out_dir / "base_predictions.jsonl"
    partial_path = out_dir / "base_predictions.jsonl.partial"
    receipt_path = out_dir / "base_receipt.json"
    failure_path = out_dir / "base_failure_receipt.json"
    for path in (predictions_path, partial_path, receipt_path, failure_path):
        if path.exists():
            raise BaselineError(f"refusing to overwrite existing output: {path}")

    completed_ids: list[Any] = []
    partial_handle: Any = None
    manifest: dict[str, Any] = {}
    rows: list[dict[str, Any]] = []
    contract: dict[str, Any] = {}
    model_receipt: dict[str, Any] | None = None
    try:
        load_frozen = _script_import_frozen_loader()
        loaded_manifest, loaded_rows, loaded_contract = load_frozen(root)
        manifest, rows, contract = _validate_frozen(loaded_manifest, loaded_rows, loaded_contract)
        prompt_hashes = [row["prompt_sha256"] for row in rows]

        # Create the partial before any remote/model work so every post-validation
        # failure leaves an explicit non-prediction artifact.
        partial_handle = partial_path.open("x", encoding="utf-8", newline="\n")
        partial_handle.flush()
        os.fsync(partial_handle.fileno())

        # CUDA GEMM needs this environment setting when deterministic algorithms are enabled.
        # Set it before torch import/CUDA initialization, not after the first matrix operation.
        os.environ.setdefault("CUBLAS_WORKSPACE_CONFIG", ":4096:8")
        from huggingface_hub import snapshot_download  # type: ignore[import-not-found]
        import torch  # type: ignore[import-not-found]
        import transformers  # type: ignore[import-not-found]
        from transformers import AutoTokenizer, Qwen3_5ForConditionalGeneration  # type: ignore[import-not-found]

        package_versions = _package_versions(torch, transformers, sys.modules["huggingface_hub"])
        _validate_dependency_versions(package_versions)
        hardware = _hardware(torch)
        _seed_reproducibility(torch, manifest["seed"])

        snapshot_dir = Path(
            snapshot_download(
                repo_id=MODEL_ID,
                revision=BASE_REVISION,
                allow_patterns=_snapshot_allow_patterns(),
            )
        )
        metadata_digests = _verify_snapshot_metadata(snapshot_dir, contract)
        weight_digests = _verify_snapshot_weights(snapshot_dir, contract)

        tokenizer = AutoTokenizer.from_pretrained(
            snapshot_dir,
            revision=BASE_REVISION,
            local_files_only=True,
            trust_remote_code=False,
        )
        model = Qwen3_5ForConditionalGeneration.from_pretrained(
            snapshot_dir,
            revision=BASE_REVISION,
            dtype=torch.float16,
            attn_implementation="eager",
            local_files_only=True,
            trust_remote_code=False,
        )
        model = model.to(device="cuda:0", dtype=torch.float16)
        _ensure_cuda_fp16_model(model, torch)
        model.eval()
        model_receipt = _model_receipt(
            manifest=manifest,
            contract=contract,
            package_versions=package_versions,
            hardware=hardware,
            model=model,
            tokenizer=tokenizer,
            metadata_digests=metadata_digests,
            weight_digests=weight_digests,
        )
        model_receipt_hash = _sha256_json(model_receipt)

        print(f"progress 0/{len(rows)}", file=sys.stderr, flush=True)
        for index, row in enumerate(rows, start=1):
            rendered = _render_prompt(tokenizer, row["prompt"], torch)
            rendered_ids = rendered[0].detach().to("cpu").tolist()
            rendered_digest = _sha256_json(rendered_ids)
            input_length = len(rendered_ids)
            inputs = rendered.to(device="cuda:0")
            attention_mask = torch.ones_like(inputs, device="cuda:0")
            with torch.inference_mode():
                generated = model.generate(
                    input_ids=inputs,
                    attention_mask=attention_mask,
                    do_sample=False,
                    max_new_tokens=MAX_NEW_TOKENS,
                )
            token_ids = _generated_ids(generated, input_length)
            raw_output = tokenizer.decode(
                token_ids,
                skip_special_tokens=True,
                clean_up_tokenization_spaces=False,
            )
            record = {
                "id": row["id"],
                "model_id": MODEL_ID,
                "base_revision": BASE_REVISION,
                "run_name": run_name,
                "raw_output": raw_output,
                "prompt_sha256": row["prompt_sha256"],
                "test_sha256": manifest["test_sha256"],
                "decoding_sha256": _sha256_json(manifest["decoding"]),
                "rendered_token_ids_sha256": rendered_digest,
                "rendered_token_length": input_length,
                "generated_ids": token_ids,
                "generated_ids_sha256": _sha256_json(token_ids),
                "generated_length": len(token_ids),
                "stop_reason": _stop_reason(token_ids, tokenizer),
                "model_receipt_sha256": model_receipt_hash,
            }
            partial_handle.write(json.dumps(record, ensure_ascii=False, sort_keys=True) + "\n")
            partial_handle.flush()
            os.fsync(partial_handle.fileno())
            completed_ids.append(row["id"])
            if index == len(rows) or index % 10 == 0:
                print(f"progress {index}/{len(rows)}", file=sys.stderr, flush=True)

        if len(completed_ids) != len(rows):
            raise BaselineError("completed row count does not equal frozen row count")
        expected_ids = [row["id"] for row in rows]
        if completed_ids != expected_ids:
            raise BaselineError("completed row IDs differ from frozen row order")
        partial_handle.close()
        partial_handle = None

        receipt = {
            "status": "success",
            "model_id": MODEL_ID,
            "base_revision": BASE_REVISION,
            "run_name": run_name,
            "test_sha256": manifest["test_sha256"],
            "seed": manifest["seed"],
            "decoding": manifest["decoding"],
            "decoding_sha256": _sha256_json(manifest["decoding"]),
            "prompt_hashes": prompt_hashes,
            "expected_ids": expected_ids,
            "completed_ids": completed_ids,
            "predictions_filename": predictions_path.name,
            "model_receipt": model_receipt,
            "model_receipt_sha256": _sha256_json(model_receipt),
        }
        _finalize_success(partial_path, predictions_path, receipt_path, receipt)
        return completed_ids, predictions_path, receipt_path
    except BaseException as exc:
        if partial_handle is not None:
            try:
                partial_handle.flush()
                partial_handle.close()
            except Exception:
                pass
        failure = {
            "status": "failed",
            "model_id": MODEL_ID,
            "base_revision": BASE_REVISION,
            "run_name": run_name,
            "completed_ids": completed_ids,
            "expected_count": len(rows),
            "partial_predictions_filename": partial_path.name,
            "final_predictions_exist": predictions_path.exists(),
            "error_type": type(exc).__name__,
            "error": str(exc),
        }
        try:
            _write_json_atomic(failure_path, failure)
        except Exception as receipt_exc:
            print(f"could not write failure receipt: {receipt_exc}", file=sys.stderr)
        raise


def main() -> int:
    args = _parser().parse_args()
    try:
        completed_ids, predictions_path, receipt_path = _run(
            args.root,
            args.out_dir,
            args.run_name,
        )
    except BaseException as exc:
        print(f"baseline failed closed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    print(
        json.dumps(
            {
                "status": "success",
                "completed": len(completed_ids),
                "predictions": str(predictions_path),
                "receipt": str(receipt_path),
            },
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
