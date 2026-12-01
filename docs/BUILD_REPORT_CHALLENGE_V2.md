# RETRACE × KAVACH — challenge-specific build

This project is being built specifically for HackCulture's **Adaptive Intelligence Challenge**, whose theme is **Build, Customize & Release Your Model**. RETRACE is our original use case: a compact model that interprets a changed human goal and proposes the next evidence-grounded recovery step after a tool timeout. KAVACH is a separate conservative triage application of the proposal/evidence/gate boundary, not a mandated organizer track. A working app is the experiment harness, not a complete custom-model submission. [1]

## What is now implemented

The main entry explicitly names the challenge and shows Adaptive Data, AutoScientist, Visualize and the required dual-host open-weight release. A judge walkthrough leads through the original problem, source data, evaluation and evidence board. No paid operation runs from that navigation.

**Intent Compiler** accepts a natural-language desks-only revision and returns a typed draft or clarification. Chairs and delivery must remain exact. Hosted inference can interpret beyond the conservative rules control; runtime schema and preservation checks remain independent. A human must inspect and confirm the draft before applying the revision. Token scope and state-version checks reject stale confirmations. Compilation itself never changes the session or grants approval.

**Twin-World Lab** uses two actual identical public prompts, verified by SHA-256, with opposite private timeout outcomes. Exactly one first proposal is reused against both. The screen shows the real evidence divergence, validator results, preserved effects and read-only stage snapshots. Later continuations are explicitly deterministic controls, not claimed model trajectories. The isolated demo fixes safe simulator contracts and does not issue human approvals.

**Data Lab** now generates separate semantic profiles with 20 families and 2,000 rows per domain: 1,200 training, 400 validation and 400 evaluation. RETRACE has 1,600 recovery and 400 compiler examples; KAVACH has 2,000 raw triage proposals. Task, stage, family, contract, pair and split metadata are inspectable. Hashes reproduce across runs, including metadata. Canonical runtime date/policy/missing-evidence helpers prevent dataset-label drift. Each export has a digest computed over its actual bytes. Only `sft/train.jsonl` may enter Adaptive Data; validation/evaluation stay held out. The combined SFT file is audit-only.

**KAVACH** shows the raw proposed recommendation beside the final gated decision, with missing evidence, policy sources, uncalibrated confidence and `externalActionTaken: false`. Both applications export the same public evidence-envelope format, without pretending procurement and banking form one action chain.

**Evaluation** keeps the authored intent-extraction control separate from raw recovery proposals, gate telemetry and private-oracle-backed executed outcomes. The untouched compact-base and adapted-result fields remain empty. The evidence board maps the five official unweighted criteria to real downloadable artifacts and explicitly missing receipts; it has no fabricated readiness score.

## Actual verification

TypeScript and production build pass. All **64 unit tests pass across ten files**. The new live HTTP integration passes 22/22 checks, including one actual hosted compiler call and one actual hosted twin first-proposal call. These use the existing prompt-only hosted adapter and project credits; they are not Adaption training or compact-model benchmark evidence. The extraction rules control measures 12/12 authored exact status-and-quantity fixtures, without model calls or tool actions. No browser visual acceptance was performed. Existing production-build chunk-size/platform-script warnings remain non-blocking.

The read-only integration review found an approval authorization flaw and a related in-flight-step race. Both are fixed: approval requires an actual runtime-blocked operation and its current state version, is bound to operation/target/quantity/tool/request key/evidence, expires on revision and is consumed on the next attempt. Busy and stale approvals cannot mutate the ledger. The UI displays the exact operation being authorized. No evaluation engine is automatically human-approved. Nine focused authorization tests pass (the in-flight hosted race is mocked, not a paid call), and seven affected real HTTP checks pass after the fix. Historical evidence is preserved; current approval evidence is in `artifacts/http-integration-approval-v2.json`.

## Adaption connection

The user's Adaption organization is connected securely. Read-only verification returned zero datasets and zero AutoScientist runs at connection time, and the available training models were retrieved. This task has not started any credit-consuming Adaption operation. The earlier draft IDs `Qwen/Qwen3.5-0.8B` and `google/gemma-3-4b-it` were absent from the live catalog. Execution now requires an explicit supported model rather than those defaults. The connection receipt contains no key or organization identity.

## What remains before a valid submission

The generated data is not yet a human-validated training corpus. RETRACE currently reports 385 exact duplicate prompts and 785 normalized-signature flagged rows at seed 20261201; these counts are a review queue, not a diversity guarantee. KAVACH language settings and reply templates do not establish multilingual competence. Family-heldout generator rows are not an independently authored benchmark. Effective rows after Adaptive Data remain unknown.

Next, review labels and duplicates, process only the training partition in Adaptive Data, record actual Visualize findings, freeze the exact supported compact base/revision and benchmark it before training. Then run AutoScientist, evaluate genuine adapted weights on the same held-out contracts, download and load-test the checkpoint, and release actual weights on **both Hugging Face and Kaggle** with a final model card and reproducibility documentation. Adaption documents which operations can consume credits and how to estimate adaptation cost; connection authorization did not start any of them. [2]

The official final submission window closes **17 December 2026 at 23:59 IST**. The participant reports registration complete; the HackCulture registration itself has not been independently verified. No final submission, public social post or model publication has been performed. No result or prize is guaranteed. [1]

## References

[1]: https://hackculture.io/hackathons/adaptive-intelligence-challenge "Official Adaptive Intelligence Challenge theme, criteria, deadline and rules"
[2]: https://docs.adaptionlabs.ai/tools/mcp "Official Adaption authentication, dataset/model tools and credit-consuming operations"
