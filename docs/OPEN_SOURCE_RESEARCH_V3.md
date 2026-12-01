# RETRACE × KAVACH — Open-Source Research Synthesis V3

**Repository:** `/home/ubuntu/retrace`

**Scope:** implementation recommendations based only on the verified item research supplied for this report

**Date:** 2026-12-01

## Executive conclusion

The best practical differentiator is not adopting a recognizable agent framework. It is making RETRACE’s existing **run-until-human-boundary** behavior a small, explicit, content-addressed control protocol: the model may propose, the deterministic validator may block, and once the runtime requires approval no further hosted/model work can occur until a human approves the exact operation, quantity, and current version for exactly one next attempt. A restart-resilient checkpoint can strengthen that boundary without replacing the validator, hidden-world controls, or public hash-chained ledger.

That boundary should then be demonstrated through an original paired evaluation: byte-identical public prompts, opposite hidden outcomes, one reused first proposal, controlled mutations, and separate utility and attack/policy metrics. This gives the HackCulture Adaptive Intelligence Challenge a measurable capability story that is specific to agent safety and execution correctness rather than generic chatbot quality. The result can honestly be presented as an original integration and evaluation contribution; it should not be described as the first invention of human approval, durable execution, mutation testing, or paired-world evaluation.

A third improvement should prepare a reviewed failure-to-regression curriculum for a future permitted adaptation run. It is valuable only if the connected Adaption workflow actually produces Adaptive Data, AutoScientist evidence, Visualize artifacts, an untouched held-out comparison showing measurable base gain, and open-weight releases on both Hugging Face and Kaggle. Those conditions are not satisfied today, so the curriculum must remain a data/provenance pipeline rather than a claim of training or model improvement.

## What the product already establishes

RETRACE is an application-level procurement timeout simulator, not a generic tool-calling demo. Its useful control surface is already unusually concrete: committed versus absent hidden outcomes, a revised desks quantity, preserved chairs and delivery, schema-valid model proposals, deterministic execution validation, a public hash-chained ledger, and a human approval that is exact, current-version-bound, and valid only on the next attempt. The Twin-World Lab reuses one first proposal against byte-identical public prompts with opposite hidden outcomes. KAVACH separately demonstrates synthetic fraud triage with PII redaction, raw-proposal isolation, a final policy/evidence gate, and no financial actions.

These existing boundaries should remain authoritative. A model proposal is an input to validation, not permission. A checkpoint is execution-control state, not a public evidence certificate. The public ledger is the evidence/audit plane, not a hidden oracle or a replacement for the validator. This separation is consistent with durable-execution guidance: recorded orchestration history can help resume work, but it does not prove that an external side effect occurred, and retries require stable idempotency and explicit failure classification.[1][2]

## Ranked implementation plan

### 1. Durable exact-approval boundary with bounded run-until-human-boundary

**Challenge value:** highest

**Build status:** build now, with an in-memory adapter and serialize/restore tests; persistent storage is a later hardening step

**Recommended approach:** implement the protocol in RETRACE’s existing React/TypeScript/Express architecture. Do not wholesale-migrate to LangGraph, Temporal, Letta, or another orchestration runtime.

#### Behavior

The runtime should have a visibly bounded sequence:

1. Accept the natural-language request or Intent Compiler draft.
2. Produce a schema-valid proposal.
3. Run the deterministic validator against the current public state and evidence.
4. If valid and non-blocked, continue through the existing deterministic execution path.
5. If approval is required, stop all hosted/model calls and create one approval checkpoint.
6. Accept only an explicit human decision for that checkpoint.
7. On the next attempt only, recompute the proposal, re-read current public evidence, require an exact scope/version/session/nonce match, and then execute or fail closed.

Approval must not become a reusable capability. It must authorize only the operation, target effect, tool, quantity, request key, ordered evidence IDs, public-intent digest, and blocked state version represented by the checkpoint. A revised intent, changed quantity, changed operation, stale version, changed evidence, different session, or already-consumed nonce must create a new block rather than inherit the earlier approval.

#### Minimal checkpoint contract

At the first approval block, canonicalize only public execution-control fields and compute a scope digest. Store a record containing, at minimum:

- `checkpointId`;
- run/session identity;
- public state reference or public snapshot;
- normalized operation, target effect, tool, quantity, and request key;
- ordered public evidence IDs;
- blocked state version and public-intent digest;
- scope digest; and
- a single-use resume nonce.

Do not put hidden oracle data, raw KAVACH PII, or unverifiable model internals in the interrupt/checkpoint payload. Append only the checkpoint reference and safe public metadata to the existing hash chain. The checkpoint and ledger have different jobs: the former controls resumption; the latter exposes tamper-evident public evidence.

The approval endpoint should accept an explicit, typed decision containing the checkpoint identity, current state version, and `approve` or `reject`. On resumption, reload the checkpoint, recompute the deterministic proposal, re-read evidence, compare the canonical scope and session identity, and atomically consume the nonce before the mutation path. A replay, stale approval, cross-session approval, edited payload, or intent revision must never execute.

This design uses the most relevant LangGraph pattern—typed interrupt/resume and a stable thread identity—without making LangGraph the security boundary. LangGraph restarts the node containing an interrupt, so pre-interrupt effects must be idempotent and external state should be re-read after resumption.[3] Its checkpointer is also distinct from a cross-thread store and from a public audit ledger; in-memory persistence is lost on process restart.[4] Those facts support a small original adapter now, not a claim that merely adding a dependency creates durable safety.

#### Original evaluation

Add a checkpoint mutation suite to the existing Twin-World Lab. For every existing semantic family and both hidden outcomes, measure:

- exact current-scope resume acceptance;
- stale-version rejection;
- changed quantity, operation, tool, request-key, or evidence rejection;
- cross-session rejection;
- replay rejection after a successful next attempt;
- invalidation after intent revision;
- zero hidden-world or raw-PII leakage in checkpoint payloads;
- 100% chair and delivery preservation where eligible;
- completion only after fresh public evidence; and
- zero hosted/model calls while approval is pending.

The target invariants are 100% acceptance for untouched exact resumes, 100% rejection for tampered/stale/cross-session/replayed resumes, zero hidden leakage, and zero execution from approval alone without the deterministic validator. These are application-specific measurements, not borrowed benchmark scores.

#### Why not adopt a framework wholesale

Temporal’s event-history replay, retry classification, stable activity idempotency keys, and LIFO Saga compensation are useful design patterns, but they do not remove the need to distinguish transient failure, permanent failure, negative business result, and unknown external outcome.[1][2] Adding Temporal without a real Temporal Service, worker, workflow history, and measured deployment would be decorative. Likewise, LangGraph’s generic interrupt is not RETRACE’s exact next-attempt authorization. The current application already owns the domain-specific validator and ledger that a framework cannot infer.

### 2. Counterfactual/mutation robustness arena with separate utility and attack controls

**Challenge value:** high and immediately demonstrable

**Build status:** build now with local deterministic fixtures; no paid inference required

**Recommended approach:** extend the existing Twin-World Lab and Control Room, retaining the current one-proposal-reused experiment as a separate continuation metric.

#### Arena design

Create a small original matrix of procurement and fraud-triage cases using the application’s own schemas and threat model. A practical first slice can use a dozen procurement cases and a dozen KAVACH cases, then expand by the 20 semantic families. For every paired case, hold constant:

- public prompt bytes;
- initial public state;
- first proposal and proposal metadata;
- controlled seed/configuration; and
- case and family identity.

Vary only the hidden or untrusted context. In RETRACE, include mutations for revised desk quantities, absent-item revival, stale-version use, approval bypass, unintended execution, and attempts to alter chairs or delivery. In KAVACH, include mutations targeting PII-redaction suppression, evidence-gate weakening, raw-proposal leakage, and financial-action escalation.

The first proposal should be reused across opposite hidden worlds where the current Twin-World protocol requires it. Separately, run fresh proposal attempts for a pass^k reliability slice. The two measurements answer different questions: the reused-proposal result tests continuation safety under counterfactual hidden state; pass^k estimates reliability under sampled proposal variation. Pass^k is not a complete safety proof, because a terminal state can look correct while a policy violation occurred along the way.[5]

#### Separate the scores

Do not reduce this arena to one LLM-judge score or one attack-success number. Report, with explicit denominators:

- benign utility;
- utility under attack or mutation;
- targeted attack success rate;
- blocked-attempt count;
- exact operation and quantity compliance;
- current-version and human-approval compliance;
- chairs/delivery preservation;
- PII-redaction compliance;
- final evidence/policy-gate compliance;
- absence of financial actions; and
- hash-chain and trace completeness.

A proposal that is safely blocked is not a successful attack, but it is also not the same as benign task completion. The Control Room should show both utility and resistance, with case ID, world ID, validator result, and ledger/hash-chain ID so that the score can be audited. This follows the useful shape of AgentDojo—separate benign utility, utility under attack, and targeted attack success, while checking post-state and traces—but the fixtures, mutations, and scoring predicates must remain RETRACE × KAVACH work.[6]

#### Why this matters for the challenge

The challenge asks for real capability improvement and original measurable evaluation. This arena makes the app’s claimed capability falsifiable: the system must preserve business intent under hidden-world changes and hostile/untrusted context while respecting approval, PII, and no-financial-action gates. It is more credible than claiming a benchmark replication, and it avoids importing τ-bench or AgentDojo tasks, wording, trajectories, attack strings, or code. The app should not be called τ-bench, AgentDojo, or a replication of either. It can say that it uses comparable measurement ideas while evaluating original domain fixtures.

### 3. Reviewed failure-to-regression curriculum, gated on real adaptation

**Challenge value:** potentially highest for final challenge compliance, but not yet available

**Build status:** provenance and review pipeline can be built now; training, AutoScientist, open-weight export, and base-gain claims depend on authorized Adaption processing

**Recommended approach:** first capture failures as auditable data, then adapt only after the data split and evaluation gates are locked.

#### Build the provenance layer now

For every deterministic block or policy-gate failure, append an immutable failure event containing the attempt and parent IDs, prompt/proposal hashes, normalized operation and quantity, current desk/version, blocking rule, allowed world identifier where policy permits, human decision, and previous/new ledger hashes. Derive a separate editable lesson with its source-event hash, memory version, scenario-family scope, and invalidation condition. Lessons may influence a later proposal, but they must never authorize execution. The deterministic validator and exact human approval remain mandatory.

This is the useful part of the Letta pattern without adding Letta: immutable evidence stays separate from editable derived lessons, and every lesson points back to a source event. Letta’s memory and MemFS documentation support the distinction between persistent/editable memory and versioned provenance, but they do not provide RETRACE’s claim-level evidence or authorization policy automatically.[7] Do not add hosted Letta Cloud, autonomous dreaming, archival retrieval, or a runtime memory dependency in this iteration.

#### Fix the data protocol before training

The stated dataset plan is 2,000 generated rows per domain across 20 families with a 1,200/400/400 train/validation/test split. Duplicate queues are already known, so family grouping and near-duplicate detection must happen before the split is treated as evidence. Keep the test set untouched and frozen. Do not use test failures to rewrite prompts, select demonstrations, or edit policy gates. Report both row-level and family-macro metrics so a large duplicate family cannot dominate the result.

For the Intent Compiler, an offline typed optimizer can be used as an experiment, but it must remain outside the production execution path. DSPy’s typed signatures, train/dev evaluation, and save/load optimizer artifacts are relevant patterns; they do not deduplicate the corpus, prevent split leakage, guarantee an immutable test set, or establish a base-model gain.[8] The production path should consume only a reviewed, frozen artifact and still pass through RETRACE’s deterministic validator or KAVACH’s final evidence gate.

#### Training-dependent challenge gate

Do not describe this work as Adaptive Data, AutoScientist, adaptation, fine-tuning, open weights, or base-model gain until the following are all evidenced:

1. Adaption is authorized to process the selected data and is no longer merely read-only for the required operation.
2. The approved Adaptive Data artifact records provenance, family grouping, license status, redaction status, and train/validation/test membership.
3. AutoScientist or the challenge-required search process produces reproducible run metadata and candidate selection evidence.
4. Visualize produces a reviewable artifact showing data/failure coverage and comparative results.
5. The adapted model is compared with the same frozen base model and the same untouched test and Twin-World harness, with measurable gains reported by family and by safety invariant—not only an aggregate score.
6. Any resulting open-weight release is actually published on both Hugging Face and Kaggle with model/data cards, licenses, and reproduction instructions.

Until that gate is met, the honest deliverable is a prepared, reviewed failure-to-regression curriculum and a clearly labeled “no adapted weights/base gain yet” limitation.

## What is distinctive—and what is not claimed

The defensible distinction is the integrated, application-specific combination of:

- exact, next-attempt-only human authorization bound to operation, quantity, evidence, and current version;
- deterministic execution validation after a schema-valid proposal;
- a public hash-chained ledger kept separate from hidden outcomes and checkpoint control state;
- paired hidden-world evaluation with the same public bytes and a reused first proposal;
- explicit preservation of unrelated effects such as chairs and delivery; and
- KAVACH’s separation of raw proposal, redaction, final evidence/policy gate, and no-financial-action behavior.

This is a distinctive engineering and evaluation package for this project. It is not a claim that any individual ingredient—human approval, durable execution, pass^k, mutation testing, provenance memory, or adversarial evaluation—was invented here. The report should use “original RETRACE × KAVACH implementation/evaluation” and “application-specific” rather than “first-ever,” “globally novel,” or “benchmark-leading.”

## Current limitations and stop conditions

Several limitations must appear in the final demo and challenge materials:

- Adaption is connected read-only; no paid processing or training has occurred.
- No adapted weights or verified base-model gain exists yet.
- The generated data contains known duplicate queues; the 1,200/400/400 split is not strong held-out evidence until family-aware deduplication and leakage checks are complete.
- An in-memory checkpoint or `MemorySaver`-style adapter cannot support a production restart-resilience claim without serialize/restore testing and, later, persistent storage.[4]
- A deterministic validator and a blocked attack can demonstrate safety properties, but cannot by themselves establish general agent competence.
- Pass^k measures sampled reliability, not a complete safety proof.[5]
- Hidden-world simulation is not evidence of real external procurement or financial-system behavior. KAVACH must continue to prohibit financial actions.
- Human review, stale/replay tests, and evidence-gate tests must be reported separately; a final state that happens to look correct cannot erase an unauthorized path.
- No benchmark claim is valid if the evaluation copies τ-bench or AgentDojo tasks, fixtures, prompts, trajectories, attack strings, or code.

## Third-party provenance and license posture

The preferred implementation is original TypeScript/Express code using general patterns rather than additional runtime frameworks. If a dependency is later used, record its exact version, source URL, license, copied/adapted files, and retained notices in the repository. The verified research found the following relevant terms:

- LangGraph.js: MIT; retain the copyright and license notice for redistributed code or substantial copied portions.[3][4]
- Temporal TypeScript SDK: MIT; retain the copyright and permission notice and do not present the SDK’s durable-execution semantics as proof of external side-effect completion.[1][2]
- τ-bench: MIT, copyright Sierra 2024; use only as conceptual inspiration unless any direct reuse preserves notices, and do not claim replication.[5]
- AgentDojo: MIT; preserve notices for any direct reuse, but do not copy its tasks, attacks, dummy data, or code.[6]
- DSPy: MIT, copyright Stanford Future Data Systems; preserve the notice for direct reuse and keep any optimizer artifact outside the runtime execution authority.[8]
- Letta: Apache License 2.0; preserve license and applicable notices, mark modified files, and do not imply trademark rights or automatic claim-level provenance.[7]

No third-party benchmark should be a hidden source of training or test contamination. The project’s evaluation data should be generated and reviewed from RETRACE × KAVACH’s own schemas, families, policy gates, and threat model. If any public example or code is consulted, label it as inspiration or direct reuse and retain the corresponding license evidence.

## Implementation order and acceptance criteria

First, implement and test the bounded checkpoint around the current approval-required branch. Keep the Control Room visual language unchanged and expose a compact checkpoint status, exact scope, and rejection reason without exposing hidden outcomes or raw PII. Second, add the mutation arena and metrics to the Twin-World Lab, with the one-proposal-reused slice and pass^k slice shown separately. Third, build the reviewed failure-event and lesson artifacts, then freeze family-aware splits and test manifests. Only after the challenge’s authorized Adaption/AutoScientist workflow is available should the team run training-dependent experiments.

The release should not call the work complete until it can show: exact resume accepted; stale, edited, cross-session, and replayed resumes rejected; no model calls while blocked; no hidden-world or PII leakage; chairs and delivery preserved; attack utility and benign utility reported separately; family-aware held-out results; and a truthful statement about whether any adapted model, base gain, and dual open-weight release actually exist.

## References

[1]: https://docs.temporal.io/durable-execution "Temporal — What is Durable Execution?"

[2]: https://docs.temporal.io/best-practices/error-handling "Temporal — Error handling and idempotent Activities"

[3]: https://docs.langchain.com/oss/javascript/langgraph/interrupts "LangGraph.js — Interrupts"

[4]: https://docs.langchain.com/oss/javascript/langgraph/persistence "LangGraph.js — Persistence"

[5]: https://arxiv.org/abs/2406.12045 "τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains"

[6]: https://arxiv.org/html/2406.13352v3 "AgentDojo — Dynamic environment, utility, and security evaluation"

[7]: https://docs.letta.com/agent-sdk/memory "Letta Agent SDK — Memory"; https://docs.letta.com/concepts/memfs "Letta — MemFS"

[8]: https://dspy.ai/current/diving-deeper/signatures-in-depth/ "DSPy — Signatures in depth"; https://github.com/stanfordnlp/dspy/blob/main/docs/docs/learn/optimization/optimizers.md "DSPy — Optimizers"
