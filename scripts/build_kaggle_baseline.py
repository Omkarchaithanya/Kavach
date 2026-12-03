#!/usr/bin/env python3
"""Build the code-only private Kaggle notebook. Does not run inference or upload."""
from __future__ import annotations
import argparse
import json
from pathlib import Path


def build(root: Path, target: Path) -> None:
    cells = []
    def markdown(text: str) -> None:
        cells.append({"cell_type": "markdown", "id": f"cell-{len(cells) + 1:03d}", "metadata": {}, "source": text.splitlines(keepends=True)})
    def code(text: str) -> None:
        cells.append({"cell_type": "code", "id": f"cell-{len(cells) + 1:03d}", "metadata": {}, "execution_count": None, "outputs": [], "source": text.splitlines(keepends=True)})
    markdown("""# RETRACE: untouched Qwen baseline — private execution only

**NOT READY: this notebook has not executed Qwen.** It prepares the exact upstream `Qwen/Qwen3.5-4B` baseline, not a trained model or challenge submission.

Keep this notebook and its attached input **private**; their privacy settings are separate. Never publish the frozen test set, annotations or raw predictions. This notebook contains code, split IDs and hashes only. GPU sessions consume Kaggle GPU quota. No Adaption processing, training, public release or automatic upload exists here.

Import the notebook in Kaggle, select an available GPU under Settings → Accelerator, enable Internet for pinned public model/dependency downloads, and attach the separately approved private input bundle. The final execution cell is disabled until you deliberately set `RUN_BASELINE = True`.

The same frozen prompts are run twice in fresh Python processes. Every raw output is saved, including malformed JSON, with model/tokenizer/weight/decoding evidence. No rules gate, JSON extraction, output repair, adapter, quantization, fallback model or LLM judge is used.\n""")
    code("""from pathlib import Path
import json, sys, subprocess, shutil

ROOT = Path('/kaggle/working/retrace-baseline')
OUTPUT = Path('/kaggle/working/retrace-baseline-results')
# Preparation is not execution approval. Set True only when you choose to spend GPU quota.
RUN_BASELINE = False
# Usually automatic; if more than one input has the frozen filename, set its bundle root explicitly.
PRIVATE_INPUT_ROOT = None
ROOT.mkdir(parents=True, exist_ok=True)
(ROOT / 'scripts').mkdir(exist_ok=True)
(ROOT / 'eval').mkdir(exist_ok=True)
print('Notebook preparation only. Baseline inference is disabled.')
""")
    contract = (root / "eval/contract.json").read_text()
    split = (root / "eval/split.json").read_text()
    code("# Frozen public metadata only: no prompts or gold answers.\n" +
         "CONTRACT_TEXT = " + repr(contract) + "\nSPLIT_TEXT = " + repr(split) + "\n" +
         "(ROOT / 'eval/contract.json').write_text(CONTRACT_TEXT, encoding='utf-8')\n" +
         "(ROOT / 'eval/split.json').write_text(SPLIT_TEXT, encoding='utf-8')\n")
    for name in ["intent_eval.py", "qwen_baseline.py", "reproduce_intent_baseline.py"]:
        text = (root / "scripts" / name).read_text()
        code("# Original repository script, embedded without external code execution.\n" +
             "(ROOT / 'scripts' / " + repr(name) + ").write_text(" + repr(text) + ", encoding='utf-8')\n")
    markdown("""## Install the frozen dependencies

The notebook keeps Kaggle's CUDA-enabled PyTorch instead of installing a different CUDA build. The exact Torch/CUDA/GPU versions are recorded in the output receipt. Internet access is needed; public upstream Qwen files require no pasted credentials. If installation or architecture import fails, stop: do not silently change versions or models.\n""")
    dependencies = json.loads(contract)["dependencies"]
    pins = [key + "==" + dependencies[key] for key in ["transformers", "accelerate", "safetensors", "huggingface-hub"]]
    code("import importlib.metadata, re\n" +
         "if sys.version_info < (3, 11): raise RuntimeError('The frozen dependencies require Python 3.11 or later. Stop rather than change pins.')\n" +
         "torch_version = importlib.metadata.version('torch')\n" +
         "torch_release = tuple(map(int, re.match(r'(\\d+)\\.(\\d+)', torch_version).groups()))\n" +
         "if torch_release < (2, 6): raise RuntimeError('Use a compatible Kaggle environment with Torch >=2.6. Do not replace the CUDA build silently.')\n" +
         "constraints = ROOT / 'torch-constraints.txt'\n" +
         "constraints.write_text('torch==' + torch_version + '\\n')\n" +
         "subprocess.run([sys.executable, '-m', 'pip', 'install', '--disable-pip-version-check', '--constraint', str(constraints), " + ", ".join(repr(pin) for pin in pins) + "], check=True)\n" +
         "subprocess.run([sys.executable, '-c', 'import torch; from transformers import Qwen3_5ForConditionalGeneration; assert torch.cuda.is_available(), \"Enable a GPU in Kaggle Settings > Accelerator\"; print(torch.cuda.get_device_name(0)); print(torch.__version__)'], check=True)\n")
    markdown("""## Mount and verify the private frozen input

Only attach the private bundle after approving its upload to your Kaggle account. When Kaggle extracts an archive, preserve the `eval/` directory layout. Do not paste cases into notebook cells. A mismatch, a duplicate, missing rows, changed gold or an unexpected input path must stop the run. The test-file SHA-256 is the authority, not a filename.\n""")
    code("""if PRIVATE_INPUT_ROOT is None:
    matches = list(Path('/kaggle/input').rglob('frozen-intent-300.jsonl'))
    if len(matches) != 1:
        raise RuntimeError('Mount exactly one private frozen bundle, or set PRIVATE_INPUT_ROOT to its root. No model has run.')
    PRIVATE_INPUT_ROOT = matches[0].parent.parent
else:
    PRIVATE_INPUT_ROOT = Path(PRIVATE_INPUT_ROOT)

for relative in ['eval/frozen-intent-300.jsonl', 'eval/private/train-screen.jsonl', 'eval/private/val-screen.jsonl']:
    source = PRIVATE_INPUT_ROOT / relative
    if not source.is_file():
        raise RuntimeError('Missing private input: ' + relative)
    destination = ROOT / relative
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, destination)

subprocess.run([sys.executable, str(ROOT / 'scripts/intent_eval.py'), '--root', str(ROOT), '--verify-only'], check=True)
""")
    markdown("""## Run the untouched baseline twice — explicit GPU execution

This is the first model-execution step. It downloads the pinned official weights, verifies their digests, and uses CUDA-0 fp16/eager generation with `do_sample=False` (temperature-zero-equivalent greedy decoding), thinking disabled and no truncation. A failed model/row run leaves partial/failure evidence. A success receipt is written only after all predictions are finalized. If receipt writing fails, the full predictions may remain but the run still fails; that file alone is not completed baseline evidence.

The command prints both score tables and writes separate raw predictions and receipts for both runs. Repeatability failure exits nonzero. If a run fails, retain the directory and inspect the failure receipt; do not overwrite evidence or choose a better score. Do not train or edit the frozen prompts after inspecting results.\n""")
    code("""if not RUN_BASELINE:
    raise RuntimeError('STOP: RUN_BASELINE is False. Preparation complete; no model inference executed.')

subprocess.run([
    sys.executable, str(ROOT / 'scripts/reproduce_intent_baseline.py'),
    '--root', str(ROOT), '--out-dir', str(OUTPUT)
], check=True)
""")
    markdown("""## Download private evidence and stop

From Kaggle's Output pane, download `retrace-baseline-results/`. It contains both `base_predictions.jsonl` files, both `base_receipt.json` files, both `base_scores.json` files, both `BASE_RESULTS.md` tables and `REPEATABILITY.json`.

If saving a notebook version, keep its visibility private; notebook outputs can contain the private test inputs indirectly through raw responses. Share the output bundle privately with this task for scoring review. No tuned score, gain, public weights or submission-ready status is implied by a successful baseline. **Stop for explicit Adaption credit-spend confirmation before any Adaptive Data or AutoScientist work.**\n""")
    notebook = {"cells": cells, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}, "language_info": {"name": "python", "version": "3"}, "retrace": {"purpose": "private untouched-base inference only", "executed": False, "contains_private_test_cases": False}}, "nbformat": 4, "nbformat_minor": 5}
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(notebook, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(str(target))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    build(args.root, args.out)
