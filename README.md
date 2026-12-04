# Kavach — RETRACE intent compiler
**Status: NOT READY — no tuned Adaption checkpoint has been produced and rescored.**
Problem/user: procurement planners need desk revisions resolved without changing chairs or delivery or granting execution authority.
Task: `retrace-intent-v1`; exact untouched baseline: `Qwen/Qwen3.5-4B`.
Primary metric: canonical exact match over every frozen row; n: **300**, produced by `scripts/freeze_intent_eval.py`.
Base score: **248/300 in both fresh-process runs**, scored by `scripts/intent_eval.py`; tuned score and absolute/relative delta: not measured.
Hugging Face weights: not released; no model URL exists.
Kaggle weights/dataset: not released; no release URL exists.

## Reproduce the untouched baseline in one command

On a GPU environment with the pinned notebook dependencies and the separately provided private input mounted:

```bash
python3 scripts/reproduce_intent_baseline.py --root /path/to/private-bundle --out-dir /path/to/new-output-directory
```

This performs two fresh-process runs of the exact untouched weights and prints both deterministic score tables. It saves every raw response, model/tokenizer/weight receipts, per-family diagnostics and a repeatability report. It exits nonzero if a run fails or repeated raw output/evidence differs. It does not train, use Adaption offline, or publish anything.

The authorized private Kaggle baseline has already completed; **do not rerun it for training preparation**. See [EVAL.md](EVAL.md) and the [aggregate baseline receipt](artifacts/baseline/qwen-untouched-20261204.json). The [code-only notebook](notebooks/retrace_qwen_baseline.ipynb) remains off by default for reproducibility; no frozen cases, raw predictions or notebook outputs are committed. Privacy is an account setting, not a property the IPYNB can enforce.

## Limitations and outstanding evidence

The frozen cases are independently AI-authored synthetic data, not emitted by the training template generator and not human-reviewed. They measure this artifact, not production generalization. The scorer compares all four output fields; its fixed reason/question strings are disclosed to both models in the frozen contract. No output repair, rules gate or LLM judge is used. See [EVAL.md](EVAL.md).

The baseline snapshot is upstream post-trained but untouched by this project, not a pretraining-only model. Its pinned revision and weight/config/tokenizer digests are in [eval/contract.json](eval/contract.json). The frozen split/hash was committed before any project training change. Test data and raw outputs are private and must never be pushed to this repo or a public release host. Never send the frozen test to Adaption.

The current application runs explicitly labeled rules, hosted inference, or an illustrative replay—not tuned weights. It is supporting workbench code and is not the competition model demo. The previous product README is preserved as [historical workbench documentation](docs/WORKBENCH_README_HISTORICAL.md).

Adaptive Data, real Visualize queries, AutoScientist training, tuned predictions, generated base-versus-tuned results, model card, license file, public Hugging Face/Kaggle weights and submission blurb remain pending. The historical uploaded seed and its quote are not authorization to process the newly restricted intent-only training task. Training stays on Adaption and requires explicit credit-spend confirmation after actual base predictions exist.

## Local code checks

```bash
python3 -m unittest discover -s tests -p 'test_intent_eval.py'
pnpm install --frozen-lockfile
pnpm check
pnpm test
```

Unit-test fixtures and frozen-input verification are not model-performance measurements. Do not fill missing model scores, run IDs, public links or readiness claims from those checks. Never commit secrets or `.env` files; never force-push or rewrite history.
