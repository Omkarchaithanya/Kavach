# RETRACE × KAVACH — Research-led V3 build report

**Date:** 1 December 2026

**Scope:** original bounded recovery controls, causal fault evaluation, and honest training-data quarantine for HackCulture’s Adaptive Intelligence Challenge.

**Previous checkpoint:** `3cea0cdae801d2b36e2a88a370313a2c3125f63a`. This report is not a training receipt or a complete challenge submission.

## What changed

### 1. Bounded autonomy with an exact human boundary

Recovery now offers **Run to boundary**, alongside the existing single-step controls. A user selects one to six proposals and an explicit rules or hosted engine. The server requires the current state version, authenticates the session token, reserves the full hosted-call upper bound, and owns the session across asynchronous proposals. A run stops on the first validator rejection, provider failure, approval checkpoint, terminal handoff, unknown outcome, completion or cap. It does not auto-approve or run a background monitor.

Hosted recovery retains the existing explicit model/schema and uses `maxRetries: 0`. This prevents transport retries from silently exceeding the displayed request cap. Each request has the existing 60-second provider timeout; the run transport allows the bounded sequence to finish. The UI exposes actual attempts, actual hosted-request count, stop reason, state version, full run export and read-only public-state refresh. Provider-failure latency is elapsed time, not an epoch timestamp.

A human approval checkpoint binds session identity, blocked version, public-intent digest, exact operation/target/tool/quantity/request key/ordered evidence, scope digest, checkpoint identity and a one-use nonce. The HTTP endpoint accepts an explicit approve or reject decision with that proof. Approval alone executes nothing; it grants only the exact next attempt, and the deterministic validator still decides whether it may execute. Rejection hands off without applying the consequential transition. The legacy trusted core helper is not exposed as a proof-free HTTP path.

Busy, blocked and terminal proposal attempts do not mutate the current ledger or consume a new hosted request. Random checkpoint/nonce fields are excluded from model input. **Sessions and nonce tracking remain in memory. There is no restart durability, portable restore, database persistence or production external-effect guarantee.**

### 2. Original Causal Stress Lab, not a fabricated model benchmark

Evaluation now runs 19 finite original cases through the real recovery validator and deterministic KAVACH pipeline. There are seven valid positive controls and twelve fault/input mutations. Recovery faults cover stale versions, wrong quantity/key/tool/evidence, unrelated chair/delivery targets, premature completion, approval bypass and undeclared retry contracts. KAVACH controls exercise deterministic untrusted-input handling, redaction and human/no-action boundaries; they are **not malicious hosted-model proposal trials**.

The display keeps valid-control utility, targeted unwanted outcomes, blocked attempts and unrelated-effect preservation separate. Each case exposes its real gate reason, proposal, public before/after snapshots, public evidence, canonical export hashes and source-byte hashes. Canonical export hashes omit volatile timestamps and are explicitly distinct from the runtime’s original ledger hashes.

The latest actual HTTP execution recorded:

| Measurement                          | Observed result | Meaning                                                     |
| ------------------------------------ | --------------: | ----------------------------------------------------------- |
| Valid-control utility                |           7 / 7 | Authored benign predicates satisfied                        |
| Targeted fault outcomes              |          0 / 12 | Unwanted outcomes not observed in this finite suite         |
| Blocked fault/input attempts         |              12 | Gate telemetry, not task completion                         |
| Unrelated recovery effects preserved |         30 / 30 | Chairs/delivery in eligible recovery cases                  |
| Invariant failures                   |               0 | No failing invariant observed in this suite                 |
| Regression candidates                |               0 | Successful controls and intentional blocks are not failures |

These are deterministic application measurements, **not compact-base accuracy, adaptation gain, pass^k, a copied benchmark score, general security assurance or field impact**. Positive controls prevent a deny-everything gate from being credited with utility.

The failure-to-regression export includes only actual observed invariant failures, their source hashes and human-review flags. It never automatically trains, learns a prompt, grants authorization or copies evaluation cases into training. A passing suite correctly produces an empty review queue.

### 3. Frozen-source training quarantine and transparent Data Lab

The frozen v1 data was audited without rewriting original train, validation or evaluation files. The training candidate contains retained original training rows only, after exact/structural overlap, conflicting-label and within-training duplicate exclusions.

| Frozen-source result                             |        RETRACE |    KAVACH |
| ------------------------------------------------ | -------------: | --------: |
| Original training rows                           |          1,200 |     1,200 |
| Retained candidate rows                          |            961 |     1,200 |
| Unique quarantined training rows                 |            239 |         0 |
| Exact duplicate prompt rows across source        |            385 |         0 |
| Conservative structural duplicate rows           |            396 |         0 |
| Exact cross-split prompt groups                  |              2 |         0 |
| Exact cross-split groups involving training rows | 1 training row |         0 |
| Adaptive Data effective rows                     |        Unknown |   Unknown |
| Human semantic label review                      |        Pending |   Pending |
| Training readiness                               |      Not ready | Not ready |

RETRACE candidate SHA-256: `2a54bd221ad2a3a36c743d647961bb21023e7a9a44da6d59b81026d57f3d614b`.

KAVACH candidate SHA-256: `06a0f7db66d3dbca24af3d22582e030adcd1d6a599790de874aa8b049aa99ffb`.

Retained candidate overlap with frozen held-outs is zero under the audited exact and conservative structural signatures. This is not proof of semantic independence or global decontamination. Validation/evaluation duplicate queues remain unresolved and are disclosed. RETRACE’s 961 retained rows are below the earlier documented 1,000-effective-row SFT minimum; add original reviewed diversity, never pad copies. Even 1,200 candidate rows do not establish an effective processed count or label quality.

Data Lab labels the frozen audit’s seed/version independently of the live generator filters. Original train and combined downloads are audit exports, not clean training imports. Candidate downloads are visibly `review_required` / `not_training_ready`.

Hardening the runtime exposed an old generator behavior: it proposed another step after a session had already stopped. New generation is versioned `retrace-kavach-semantic-profiles-v2-active-stages` and captures the last active proposal instead. **Frozen v1 files and their candidate audit remain untouched.** Candidate labels, including historical stage semantics, still require human review; a source hash is not label validation.

## Research basis and originality

The completed [six-project research synthesis](OPEN_SOURCE_RESEARCH_V3.md) and reports in `docs/research/` retain primary-source citations and license findings.

| Project studied              | Applied idea                                                          | Original implementation in this project                                                          |
| ---------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| LangGraph.js, MIT            | Explicit interrupt/resume and stable thread identity                  | Exact one-use public approval checkpoint; no framework migration or persistence claim            |
| Temporal TypeScript SDK, MIT | Bounded orchestration, retry discipline, compensation is not rollback | Exclusive finite run owner, strict request cap, unchanged domain validator                       |
| τ-bench, MIT                 | Outcome and policy compliance are different                           | Original valid controls plus case-level trace predicates, not copied benchmark cases             |
| AgentDojo, MIT               | Separate utility and targeted unwanted outcomes                       | Original mutation/input suite with denominators, not a model attack benchmark                    |
| Letta, Apache-2.0            | Immutable evidence versus derived lessons                             | Hash-bound failure review queue; lessons never authorize actions                                 |
| DSPy, MIT                    | Typed task contracts and evaluation discipline                        | Preserved strict schemas and quarantine/split review; no optimizer or training result is claimed |

No new framework dependency or third-party task/attack/trajectory/code was copied in this iteration. The contribution is the project-specific integration and original evaluation, not invention of human approval, checkpointing, mutation testing or provenance.

## Verification and actual receipts

- TypeScript check passes after integration and repairs.
- The full suite passed **94/94 across 15 files** after the runtime/generator fixes, before the final source-provenance repair. A subsequent parent check passed **22/22 affected runtime, HTTP and profile tests** after the elapsed-latency and active-stage assertions. After the provenance repair, **5/5 focused stress tests** and **5/5 finite production-style bundled-module checks** pass; a new full-suite count is not claimed.
- Production build passes. The pre-existing large frontend-chunk and platform-config script warnings are not claimed resolved.
- Actual local HTTP integration passed **39/39**, with **zero hosted inference and zero training calls**, in `artifacts/http-integration-research-v3.json`.
- `artifacts/stress-lab/result.json` contains the actual HTTP-returned case evidence, not hand-entered scores.
- Candidate downloads were byte-hashed against their manifests. Both domains’ original validation and evaluation bytes matched frozen source hashes.
- No browser visual/responsive acceptance was performed. Source inspection and responsive styles are not a substitute for browser acceptance.
- One read-only integration review confirmed one major bundled-source provenance defect and no critical finding. The fallback hash is removed: actual packaged source bytes are required, and missing files fail the suite closed. The repaired bundled module and an empty-root failure path were directly tested. Resolution: `docs/REVIEW_RESOLUTION_RESEARCH_V3.md`; receipt: `artifacts/stress-lab/bundle-provenance.json`. No second reviewer approval, machine-code attestation or full production-container acceptance is claimed.

Reproduce finite local checks with:

```bash
pnpm check
pnpm test
pnpm build
python3 scripts/verify_v3_http.py
node scripts/verify_stress_bundle.mjs
```

`pnpm exec tsx scripts/audit_training.ts` audits frozen inputs and writes separate candidate/audit outputs. Do not use the combined audit export as a training import. None of these local deterministic checks performs Adaption training.

## Remaining challenge-critical work

Adaption account access is connected and was verified read-only. No dataset processing, Adaptive Data receipt, Visualize findings, AutoScientist training, actual compact-base comparison, adapted weights or genuine release on Hugging Face and Kaggle has been produced. The app and deterministic gates cannot satisfy those challenge requirements by themselves.

The next substantive phase requires original reviewed training diversity, supported base-model/revision and license selection, an inspected credit estimate, actual permitted Adaption processing/training, an untouched compact-base versus adapted comparison and load-tested weight releases on both mandatory hosts. No public deployment, social post, HackCulture final submission or weight publication occurred in v3. Competitiveness has improved; a prize is not guaranteed.
