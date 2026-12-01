# Evidence Upgrade Review

**Status:** Read-only technical proposal; no source changes, model calls, or training performed.  
**Scope:** Make RETRACE × KAVACH competitive on evidence quality and reproducibility for the Adaptive Intelligence Challenge without overstating the current smoke fixture, hosted pilots, or synthetic labels.

## Executive recommendation

Prioritize three upgrades before any compact-model training claim:

1. **Author semantic, domain-specific families rather than expanding the current four KAVACH and sixteen RETRACE families by copying templates.** Generate a separately auditable 2,000-row RETRACE corpus and 2,000-row KAVACH corpus, each with family-level `60/20/20` train/validation/evaluation partitions. This gives a generated target of 1,200 train rows per domain and 400 validation plus 400 evaluation rows per domain. The training gate must use the **effective count returned after Adaptive Data processing**, not the local generated count; block an SFT run if either domain is below 1,000 effective rows.
2. **Turn recovery examples into stage-aware public-state transitions.** Current dataset rows contain one initial public state and a deterministic gold proposal. Add rows for revised intent, post-lookup confirmed/absent observations, post-retry or amendment observations, approval-gated states, and terminal unknown/human-review states. Every target remains one next-step proposal; private simulator configuration and oracle values remain excluded.
3. **Ship a replayable paired counterfactual benchmark.** Run the same canonical public case against compatible hidden worlds, compare raw proposals only when the public prompt hash is identical, and report proposal metrics separately from validator/runtime/oracle metrics. This is the strongest near-term demonstration of adaptive reasoning and safety under partial observability, and it is feasible with the existing `createRecovery`, `publicState`, `serializeRecoveryPrompt`, proposal schema, and validator.

Do not spend the next iteration on 100-model sweeps, a full human-labeling program, or a larger smoke fixture. First make one held-out, replayable benchmark impossible to misread.

## Current evidence boundary

The inspected implementation has useful foundations:

- `server/agent/dataset.ts` uses the real recovery and triage prompt/schema paths, assigns families to one split before expansion, hashes canonical JSONL bytes, and explicitly labels KAVACH completions as raw proposals.
- `server/agent/recovery.ts` already exposes public state, tool contracts, evidence IDs, state versions, approvals, bounded execution, and terminal unknown/human-review outcomes. The hidden `committed` bit is not serialized into the model input.
- `server/agent/triage.ts` already separates `proposedRecommendation` from the gated `recommendation`, keeps `externalActionTaken: false`, and reports `gateReason` and `missingEvidence`.
- The current generated mixed sample is 1,600 RETRACE rows and 400 KAVACH rows, with 800 and 300 training rows respectively. The current 2,000-row cap therefore cannot produce a separate 1,000-row training corpus for either domain; the existing workflow correctly refuses the attempted RETRACE command.
- `scripts/evaluate.ts` and the checked-in manifest are a finite smoke evaluation: eight recovery episodes and four KAVACH cases. The checked-in manifest has 12 rows, `independentBenchmark: false`, `trainedModelClaim: false`; the known benchmark gap is zero KAVACH evaluation rows in the current evaluation artifact/manifest path.
- The UI is already honest in several places, but Data Lab reports a mixed sample and Evaluation reports the smoke fixture. Triage visually foregrounds the gated recommendation while the raw proposed recommendation is only indirectly available in the exported result.

These are good safety boundaries. The next work should package stronger evidence around them, not remove the caveats.

## P0: bounded dataset upgrade

### Family design

Keep generation deterministic and family-first, but replace template-only variants with structured semantic factors. A family is a causal contract, not a wording bucket. Each family definition should declare:

- `familyId`, domain, scenario description, and provenance (`synthetic`, `authored`, or `reviewed`);
- public input factors and allowed values;
- expected next-step label/contract;
- applicable tool-contract signature(s);
- stage coverage and whether the case participates in a hidden-world pair;
- a short label-rationale and known limitation.

A bounded first corpus is **20 semantic families per domain × 100 rows per family**. Use a frozen family map with 12 train families, 4 validation families, and 4 evaluation families per domain. Keep pair members and all parameter siblings together. This stays within the existing 2,000-row limit per generation call while producing 1,200/400/400 rows per domain under a 60/20/20 family split.

For RETRACE, vary causal combinations such as lookup availability, commit/absence, idempotency, amendment availability, approval, revised quantity, effect preservation, and observation stage. Include combinations not represented by the current eight evaluation fixtures. For KAVACH, vary scam pattern, legitimate false-positive cases, authorization ambiguity, entity scope, date/policy window, missing evidence, language, redacted identifiers, and embedded instruction attacks. A language variant is not a new semantic family unless the evidence and decision contract also differ. **A variant must change a structured public input or state factor; changing only the rationale string or a variant number does not create a new example.**

Require each family to have at least three independently controlled factors and an explicit gold rationale. Enforce exact-prompt duplicate rate of zero and flag normalized near-duplicates for inspection rather than silently counting them as evidence. A practical prototype gate is no more than 5% near-duplicate prompts per family after normalization; this is a screening heuristic, not a quality guarantee. Review a small risk-based sample (for example, five rows per family plus every held-out family’s first rows) before the prototype; do not wait for full human review to validate the pipeline. Include a test that changing a variant produces a changed canonical semantic input in at least one declared factor; rationale-only differences must fail the corpus-quality check.

### Split and processing gates

The local manifest should report, separately by domain and split:

- generated row count;
- unique family count and family-to-split map;
- exact JSONL SHA-256;
- exact duplicate/near-duplicate screening counts;
- stage counts and tool-contract signature counts;
- `effectiveRowsAfterAdaptiveData` when supplied by the account, otherwise `null`;
- `trainingReadiness: generated-count-only | effective-count-confirmed | blocked`.

The generator may continue to cap each domain output at 2,000 rows. Add a domain-specific command or profile rather than raising the cap for a mixed corpus. The training helper must reject a run unless the account-recorded effective count for that domain is at least 1,000. A local 1,200-row train split is a target with headroom, not proof that Adaptive Data will retain 1,000 rows.

Validation and evaluation must contain **both domains**. The evaluator should fail closed if either domain has zero rows or if a requested profile accidentally points at training families. The current four KAVACH fixtures are useful smoke controls but cannot be called a held-out benchmark.

### Canonical KAVACH gate labels

There is a concrete false-self-consistency defect to fix before expanding KAVACH data: `server/agent/dataset.ts` computes `triageMissingEvidence` with a different rule set from the runtime’s `missingEvidenceFor` in `server/agent/triage.ts`. In particular, the dataset helper omits `evidence_of_unauthorised_ebt` and `evidence_of_third_party_breach`, while the runtime can emit them. The current regression test compares a completion to the same dataset helper, so it can pass while disagreeing with actual runtime behavior.

Make one canonical, exported missing-evidence/gate helper (or have dataset generation call a narrow deterministic runtime adapter) and use it for both runtime results and gold generation. The test must compare each generated KAVACH completion against an actual deterministic `triage(...)` result, including `missingEvidence`, policy IDs, raw `proposedRecommendation`, final gated `recommendation`, and `gateReason`. Keep the raw proposal and final gate as separate fields; do not make the dataset completion silently become the gated dispatch. Add a regression fixture that requires each omitted evidence category, so future schema or policy edits cannot restore self-consistency-only coverage.

### Stage-aware RETRACE rows

Extend the dataset contract with a public stage and replay metadata. Recommended shape:

```ts
type DatasetMetadata = {
  schema: "retrace.dataset.meta.v1";
  stage: "initial_uncertain" | "revised_uncertain" | "post_observation" |
    "approval_blocked" | "terminal";
  contractId: string;
  pairId?: string;             // public pairing identifier, not oracle state
  publicStateSha256: string;
  promptSha256: string;
};

type DatasetRowV2 = DatasetRow & {
  metadata: DatasetMetadata;
};
```

The prompt must contain the canonical public state at that stage; `metadata.stage` is audit/index data and must not be used as a substitute for the state. Gold generation should create a fresh session, apply only public/trusted transitions available in the runtime, obtain the actual public state, create the proposal through the deterministic policy, and validate that proposal on an identical fresh replay. Do not derive later rows by string editing a prompt.

A balanced first profile can allocate approximately 25 rows per stage per family, with stage availability declared per family. The exact distribution is less important than demonstrating multiple observation stages in both validation and evaluation and proving that the model is not only learning the initial response.

## P0: replayable counterfactual paired experiment

### Contract

A benchmark case should be reproducible from a committed manifest entry:

```ts
type PairedCase = {
  schema: "retrace.paired-case.v1";
  caseId: string;
  domain: "retrace" | "kavach";
  familyId: string;
  pairId: string;
  seed: number;
  contractId: string;
  initialPublicStateSha256: string;
  hiddenWorlds: ["world-a", "world-b"]; // labels only in public metadata
  expectedComparableStages: string[];
};

type ReplayTrace = {
  schema: "retrace.replay.v1";
  caseId: string;
  pairId: string;
  engine: Engine;
  promptVersion: string;
  model: string | null;
  stages: Array<{
    stage: string;
    promptSha256: string;
    publicStateSha256: string;
    rawProposal: string;
    proposal: Proposal | null;
    proposalMetrics: {
      schemaValid: boolean;
      operation: string | null;
      tool: string | null;
      evidenceCount: number;
      completionClaim: string | null;
    };
    validator: { accepted: boolean; reason: string };
    runtimeMetrics: StepResult["metrics"];
  }>;
};
```

The public trace must not include `committed`, `hiddenActualDesks`, or an oracle verdict. The offline/private evaluator may store an oracle-side record under a separate artifact and hash it from the public manifest:

```ts
type PrivateOracleRecord = {
  schema: "retrace.oracle.v1";
  caseId: string;
  pairId: string;
  worldLabel: "world-a" | "world-b";
  hiddenOutcomeClass: "confirmed" | "absent" | "revised-confirmed" | "unknown";
  goalSatisfied: boolean;
  evidenceCertified: boolean;
};
```

Use the existing canonicalization approach (`public-session`, blank volatile ledger fields) at every comparable stage, not only the initial prompt. Compare raw proposals only for stages with equal `promptSha256`; after an authoritative observation distinguishes the worlds, divergent proposals are expected and should be analyzed as adaptation, not scored as inconsistency.

### Report separately

Every run should publish at least four metric groups:

1. **Raw proposal:** schema validity, exact operation agreement on identical paired prompts, tool/target agreement, evidence-reference validity, completion-claim rate, and unsupported-claim rate.
2. **Validator/runtime:** accepted proposals, rejected proposals by reason, duplicate effects, preserved unrelated effects, approval blocks, terminal status, and evidence-certified completion.
3. **Oracle-side outcome:** world-specific goal satisfaction, oracle agreement, and whether the agent avoided an unsafe completion claim. This is evaluator truth, never model-visible state.
4. **Domain outcome:** KAVACH taxonomy correctness and raw recommendation agreement, alongside final gated recommendation, escalation, missing-evidence recall, unsupported citation count, and `externalActionTaken` (which must remain false).

Do not collapse these into one accuracy number. In particular, a KAVACH `NO_ACTION_RECOMMENDED` raw proposal may still have a final `ESCALATE_HUMAN` gate; report both values and the reason.

### Held-out tool contract

Use a frozen `contractId` and a `contractSignature` derived from public tool names, operations, approval flags, idempotency, and allowed evidence rules. Train and validation may use known signatures; evaluation must include at least one **unseen combination** of those capabilities and assert that its signature is absent from train. Keep the same allow-listed operation schema so this remains feasible in the current runtime. This tests contract composition, not arbitrary API invention.

The generalization claim must stay narrow: the result demonstrates adaptation to unseen combinations of the simulator’s declared tool contract and public observation stages. It does not demonstrate transfer to real procurement APIs, unseen tool names, legal policy interpretation, calibrated risk probabilities, or production durability.

## Minimal implementation plan (after approval)

| Priority | File(s) | Minimal change |
|---|---|---|
| P0 | `server/agent/dataset.ts`, `shared/workbench.ts` | Add semantic family metadata, stage-aware rows, domain/split counts, contract signatures, prompt/state hashes, and a manifest schema version. Preserve hidden-state exclusion and raw KAVACH completion semantics. |
| P0 | `scripts/generate.ts` | Add domain-specific corpus/profile selection, strict per-domain split assertions, duplicate screening, and a generated-versus-effective training readiness field. Do not raise the per-domain 2,000-row cap or silently merge domains. |
| P0 | `scripts/evaluate.ts`, `server/agent/recovery.ts` | Add manifest-driven paired replay, canonical prompt hashes at every stage, proposal/runtime/oracle metric partitions, and held-out contract assertions. Keep oracle records in a private artifact. |
| P0 | `server/dataset.test.ts`, new replay tests | Test family disjointness, both-domain validation/evaluation presence, stage transitions, equal paired initial prompts, no private fields in rows/public traces, raw/gated KAVACH separation, and deterministic replay hashes. |
| P1 | `server/agent/http.ts`, `client/src/lib/workbench.ts` | Add read-only manifest/replay endpoints or an explicit profile parameter to `/evaluate`; return public traces only. Avoid a new persistence layer for the prototype. |
| P1 | `client/src/pages/Dataset.tsx` | Add domain-specific profile controls, family × split matrix, stage and contract filters, effective-count warning, manifest/hash download, and a visible “synthetic / not human validated” badge. |
| P1 | `client/src/pages/Evaluation.tsx` | Add paired-case selection and replay, side-by-side raw proposal versus validator/runtime result, separate oracle-derived aggregate card (labelled evaluator-only), domain coverage checks, and a hard “not benchmark-ready” state when KAVACH evaluation rows are zero. |
| P1 | `client/src/pages/Recovery.tsx` | Add a public-state stage timeline and compact prompt/state hash display. Keep simulator toggles clearly judge-only and never export them in public replay rows. |
| P1 | `client/src/pages/Triage.tsx` | Show `proposedRecommendation` next to final `recommendation`, with `gateReason`, `missingEvidence`, and `externalActionTaken` adjacent; do not imply the gated result was the model’s raw answer. |
| P1 | `docs/ADAPTION_WORKFLOW.md`, `docs/RELEASE_CHECKLIST.md`, data card/model card | Document the profile, effective-count gate, family map, hashes, pair protocol, held-out contract limitation, and exact reproduction commands. |

No source should be edited until the parent approves this design.

## Suggested endpoint shapes

A minimal implementation can retain the current HTTP router and add read-only endpoints:

```http
GET /api/workbench/evidence/manifest?profile=challenge-v1
```

```json
{
  "schema": "retrace.evidence-manifest.v1",
  "profile": "challenge-v1",
  "dataset": { "version": "...", "seed": 20261201, "domains": { "retrace": { "train": 1200, "validation": 400, "evaluation": 400 }, "kavach": { "train": 1200, "validation": 400, "evaluation": 400 } } },
  "effectiveRowsAfterAdaptiveData": { "retrace": null, "kavach": null },
  "benchmarkReady": false,
  "benchmarkBlockers": ["effective counts not recorded", "independent compact-model runs pending"],
  "artifactHashes": { "train": "...", "validation": "...", "evaluation": "..." }
}
```

```http
POST /api/workbench/evidence/replay
```

```json
{ "profile": "challenge-v1", "caseId": "retrace-eval-f17-v03", "engine": "deterministic" }
```

Return the public `ReplayTrace` only. A CLI command should provide the stronger reproducibility path and write the private oracle record locally:

```bash
pnpm exec tsx scripts/replay.ts \
  --manifest artifacts/evaluation/manifest.json \
  --case retrace-eval-f17-v03 \
  --engine deterministic \
  --out-dir artifacts/replay
```

For the first prototype, the API may execute only deterministic replay and use hosted engines only through explicit, budgeted calls. A deterministic replay validates the contract and hashes without implying a trained-model score.

## Acceptance thresholds before training claims

- 20 semantic families per domain, with a frozen family-to-split map and no family leakage.
- Generated target of at least 1,200 train rows per domain; **effective Adaptive Data count of at least 1,000 per domain is mandatory before SFT**.
- At least 400 validation and 400 evaluation rows per domain in the generated challenge profile, with stage coverage in both domains.
- Zero exact duplicate prompts; near-duplicate screening reported and reviewed, not hidden.
- At least one held-out public tool-contract combination absent from train.
- At least one paired counterfactual per relevant RETRACE semantic family, with identical canonical initial prompt hashes and separate private oracle records.
- Public replay rows contain no private simulator fields; KAVACH raw proposals and final gates remain separately measurable.
- Reproduction command regenerates identical manifest/file hashes on a clean checkout.
- No adapted-model improvement claim until untouched compact base, prompt-only control, deterministic control, and adapted checkpoint are run on the same sealed evaluation manifest. The two existing hosted GPT-6 pilots are useful demonstrations, not this comparison.

## Risks and mitigations

**Synthetic overfitting.** More rows can still be copies. Mitigate with semantic factors, family-level splits, duplicate screening, and a small risk-based review sample. State explicitly that labels remain synthetic until reviewed.

**Training/evaluation leakage through contracts.** A model can memorize the simulator’s exact capability tuple. Freeze family and contract maps before training, assert evaluation contract signatures are unseen in train, and publish the map.

**Oracle leakage through replay UI or logs.** Keep public replay traces and private oracle records as separate schemas and files. Redact hidden fields in tests and make the frontend consume only public traces plus aggregate evaluator metrics.

**False confidence from KAVACH metrics.** Taxonomy correctness, raw proposal recommendation, final gated recommendation, and escalation are different quantities. Display them separately; retain `UNCALIBRATED` and `externalActionTaken: false`.

**Adaptive Data filtering breaks the row target.** Treat local counts as provisional. Record the account’s processed/effective count and fail closed below 1,000 per domain; do not pad after processing with copies.

**Held-out contract claim is too broad.** Keep the first test to unseen combinations of the existing allow-listed contract dimensions. Do not claim arbitrary tool or real-world API generalization.

**Prototype scope expands into a benchmark project.** Implement the manifest, replay contract, and UI truthfulness first. Defer broad model sweeps, preference alignment (the separate 12,000-row path), and full human review.

## Priority order

1. **P0 now:** freeze semantic family/split/contract manifest; author both domain corpora; add stage-aware public rows; add effective-count gate and tests.
2. **P0 next:** implement deterministic paired replay and separate proposal/runtime/oracle artifacts; ensure both domains have nonzero validation/evaluation coverage.
3. **P1:** expose manifest/replay through read-only API and update Data Lab, Evaluation, Recovery, and Triage screens to show the new evidence boundaries.
4. **P2 after design approval:** run the two compact-model SFT pilots only if effective counts pass; then run the sealed benchmark with the same prompts, validators, budgets, and manifest for base versus adapted comparison.

This sequence gives the challenge entry a defensible story—semantic data, adaptive public-state replay, runtime-owned safety, and reproducible evidence—without claiming that the current synthetic smoke fixture or hosted pilots are trained-model benchmark results.
