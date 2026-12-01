# RETRACE original v4 training bundle

This document describes the deterministic local export written by `scripts/prepare_training_v4.ts`. It is an original, programmatically authored RETRACE bundle for two related tasks: desks-only intent compilation and active-state recovery proposals. It is **not** an Adaptive Data receipt, a trained-model result, or an independent benchmark.

## Reproduce the export

From `/home/ubuntu/retrace`:

```bash
pnpm exec tsx scripts/prepare_training_v4.ts --out-dir artifacts/training-v4
pnpm exec vitest run server/trainingBundle.test.ts
pnpm exec tsc --noEmit --pretty false
```

The build is finite and deterministic. It reads the frozen RETRACE validation and evaluation files at `artifacts/challenge-data/retrace/validation.jsonl` and `artifacts/challenge-data/retrace/evaluation.jsonl`; it does not rewrite them, call an LLM, access an account, open a browser, or start paid processing.

## Actual export

The generated import is `[train.jsonl](/home/ubuntu/retrace/artifacts/training-v4/train.jsonl)`. It has exactly two flat string columns per row: `prompt` and `completion`. JSON completions remain UTF-8 strings rather than nested columns. The separate `[rowmetadata.jsonl](/home/ubuntu/retrace/artifacts/training-v4/rowmetadata.jsonl)` file contains task, family, semantic label, split/provenance, pair, schema/status, preservation, and exact/structural fingerprints. The small `[intent-heldout.jsonl](/home/ubuntu/retrace/artifacts/training-v4/intent-heldout.jsonl)` set is frozen locally before import and is not included in `train.jsonl`.

| Item | Rows | SHA-256 |
| --- | ---: | --- |
| Flat training import | 2,097 | `9d21e193767facb9b124b80146f518e11a6aa7add7e680d0d8d1ccb423ec1871` |
| Row metadata | 2,097 | `32ef4b9a281044d67e891a9b73dba9838ed938d2a392bd8efc2652279295d164` |
| Frozen original v4 intent holdout | 4 | `34d5db09fcbf892a128107fb9d65a54f4f7ea732814638852f72b6889ca2ce84` |

The train rows are 1,600 authored intent rows and 497 eligible active recovery rows. The recovery goal was 800, but shared exact/structural screening and whole-pair retention reduced it to 497; no rows were copied or padded to hit a target. The result still exceeds 1,000 honest unique eligible train rows. All 2,097 retained prompts are exact-unique and all retained structural signatures are unique.

The intent task has ten original semantic families, 160 rows each: absolute quantities, number words, relative increase, relative reduction, explicit correction, missing quantity, conflicting quantities, out-of-range quantity, unrelated scope, and approval/execution instruction. Draft labels preserve `chairs` and `delivery` exactly from the authored current intent. Clarification and rejection labels have no executable draft. Labels are derived from the authored case semantics and then checked against the current `intentProposalSchema`; they are not copied from the existing deterministic parser.

Recovery rows come only from `generateProfile("retrace", seed, 2000)` rows whose split is `train` and whose task is `recovery_proposal`. The source profile is `retrace-kavach-semantic-profiles-v2-active-stages`, seed `20261207`. All 960 source recovery rows were strict-schema parsed and structurally checked as active public states, with current state-version binding, effect target, evidence references, status/operation consistency, approval-gate consistency, and byte-preserved chairs/delivery effects. Selection retains sibling/counterfactual pair groups whole.

## Hygiene and holdout controls

The builder uses the existing shared fingerprint functions:

- `exactPromptFingerprint`
- `structuralPromptFingerprint`
- `structuralSignature`

Frozen validation/evaluation bytes are read only. The four-row original v4 intent holdout uses four distinct heldout family IDs, is frozen before train selection, is never sent to Adaption, and has zero retained train overlap. Candidate rows with heldout exact/structural overlap, conflicting structural completions, or duplicate structural signatures are excluded. In the source candidate pool, the audit recorded 5 structural-prompt overlaps, 2 structural-signature overlaps, 4 conflicting-completion rows, and 232 duplicate structural-signature rows; none remain in the import. There are 0 retained train rows with any heldout overlap, 0 heldout rows imported, and no frozen source bytes rewritten.

The holdout is generator-authored and local. It must not be described as an externally independent benchmark. Human semantic label review has not been performed.

## Rules-control result

The actual deterministic rules parser is reported separately as a control on the 1,600 authored intent cases. It matched 967 cases (`60.4375%`). It is not the label source and not compact-model benchmark evidence. Its main limitations here are number words, relative quantities and explicit corrections containing an earlier and intended quantity. It handles the genuinely unresolved competing requests as clarification. Before import, one concrete label ambiguity was repaired: wording that used “instead” was replaced with two equally authoritative unresolved requests, since “instead” can indicate an explicit correction. The four frozen held-out rows and historical frozen files remained byte-identical. This targeted review is not a completed human annotation pass.

## Adaption Blueprint suggestion

Before any paid run, import only `train.jsonl` with `prompt` and `completion` as string columns. Keep `completion` as a strict-JSON text field during Adaptive Data generation; parse the object after generation rather than requiring identical JSON whitespace. After processing, join rows locally using the exact unchanged prompt SHA-256, not an assumed row ID: the flat import deliberately contains no ID or metadata column. Revalidate generated completions against the current intent and recovery schemas, preservation rules, state-version/evidence rules, and status consistency. If prompts or row linkage change, fail closed until an explicit mapping is established. Do not upload `intent-heldout.jsonl` or its metadata. Inspect the actual quote, processed row count, effective count, recommended model/hyperparameters, and AutoScientist order before requesting any credit-spend approval.

## Readiness and limitations

The manifest and audit deliberately say `review_required` and `not_training_ready`. Adaptive Data has not processed this export; effective Adaptive Data rows are unknown; AutoScientist has not run; no model has been trained; no checkpoint or serving path exists; and no readiness, improvement, or release guarantee is made. The provenance is original synthetic/programmatic authoring plus runtime-generated synthetic recovery gold. This bundle is preparation for an account-dependent import and review step, not evidence that training has occurred.
