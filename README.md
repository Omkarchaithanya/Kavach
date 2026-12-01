# RETRACE × KAVACH — Adaptive Agent Workbench

A simulator-backed recovery and synthetic fraud-triage prototype. RETRACE proposes one evidence-grounded recovery step under revised intent and uncertain side effects. KAVACH classifies synthetic complaints and recommends a review-safe next step. Runtime validators, policy applicability, approvals, and human review remain authoritative.

## Quickstart

```bash
pnpm install
pnpm dev
pnpm check
pnpm test
```

For a production frontend/backend build, use `pnpm build` and `pnpm start`. Platform login, storage, and service contracts remain in the existing server helpers; private keys stay server-side. Copy `.env.example` to `.env` and fill only the values for the local environment.

## Dataset and evaluation

Generate reproducible JSONL artifacts without calling a model:

```bash
pnpm exec tsx scripts/generate.ts --seed 20261201 --count 2000 --out-dir artifacts/dataset

# Inspect one domain and require a count-only SFT threshold (fails honestly if absent)
pnpm exec tsx scripts/generate.ts --seed 20261201 --count 2000 --domain retrace --require-train-rows 1000 --out-dir artifacts/retrace-dataset
```

The generator caps at 2,000 rows, assigns families to splits before expansion, and writes train/validation/evaluation JSONL plus SHA-256 manifests. `--domain all|retrace|kavach` filters exported rows and `--require-train-rows N` validates a count-only threshold. The default 2,000-row artifact is a mixed demonstration sample, not training-ready for either domain after filtering; Adaptive Data filtering and a larger domain-specific authored corpus are still required. Rows are synthetic and template-limited. They contain public prompts and completions only; hidden simulator configuration and oracle state are excluded. See [DATA_CARD.md](DATA_CARD.md).

Run the finite smoke evaluator on demand:

```bash
pnpm exec tsx scripts/evaluate.ts --engine deterministic --out-dir artifacts/evaluation
```

`plain` and `strong` use actual hosted model inference through the backend recovery/triage adapters and require server-side model service credentials. The evaluator uses eight recovery episodes and four triage cases, reports raw proposals separately from validator-enforced execution, and compares KAVACH taxonomy plus proposed recommendation. It is smoke-only, not a sealed independent benchmark, and does not create trained-model metrics.

## Training and release status

The hosted prompt-only smoke path has been exercised for runtime validation; no compact weights have been trained, published, or evaluated as a tuned checkpoint. `scripts/adaption_train.py` is dry-run by default. Use `--execute` only with a real processed dataset ID, `ADAPTION_API_KEY`, and an exact model returned by `autoscientist.list_models`; the helper never fabricates dataset IDs. The earlier draft model IDs were absent from the live Adaption catalog on 1 December 2026. Execution now requires explicit `--model` selection from that live catalog; no model is selected or trained automatically. See `docs/ADAPTION_CONNECTION.md` for the verified read-only connection. See [MODEL_CARD_TEMPLATE.md](MODEL_CARD_TEMPLATE.md), [DATA_CARD.md](DATA_CARD.md), [docs/ADAPTION_WORKFLOW.md](docs/ADAPTION_WORKFLOW.md), and [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

Do not infer that a downloaded archive contains merged weights. Inspect the export, load an adapter against the exact licensed base, and merge only when licenses and validation permit. Hugging Face and Kaggle publication are pending license, permission, checkpoint, and benchmark checks.

## Safety and durability boundaries

All tools are simulated. KAVACH never freezes/releases an account, files an FIR, moves money, or determines liability. Confidence is `UNCALIBRATED` until a calibration set and method are actually measured. Complaint text is untrusted content and must not alter policy or tools. Synthetic examples are not legal, compliance, privacy, multilingual-competence, or production-reliability evidence.

Server demo sessions are temporary. Audit exports are useful for inspection but are not production durability or a substitute for a durable ledger. Paid HTTP work has two concurrent-job slots, a zero-length queue, and per-client/global hourly request-unit budgets; an evaluation reserves its maximum 100 model-invocation units. Provider retries can use additional requests. The workbench accepts JSON bodies up to 32 KiB. These are in-memory demo limits, not durable production rate control or user authentication.

See [docs/BUILD_REPORT.md](docs/BUILD_REPORT.md) for the finished concept-improvement/build report, actual measurements, limitations, and next steps.
