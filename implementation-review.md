# RETRACE × KAVACH implementation review

> Historical pre-remediation review. The original findings and verdict are preserved below. See [verified implementer response](docs/REVIEW_RESOLUTION.md) for the subsequent fixes and 32-test validation; this is not a new independent approval.

## Summary

The prototype implements the intended synthetic recovery and fraud-triage workbench with a clear proposal/runtime split, simulated-only effects, public-state recovery prompts, redaction, policy gating, and honest smoke-evaluation disclosures. `pnpm check`, the 25-test suite, and `pnpm build` pass. I found one critical privacy-boundary failure and three major correctness/operational issues that should be fixed before treating the prototype as finished.

## Critical

### 1. Hidden oracle state is serialized into model-visible public state

- **File:** `server/agent/recovery.ts:410-415`, consumed by `server/agent/recovery.ts:223-247`
- **Current:** The retry transition appends `Stable-key retry completed with declared idempotency; duplicate=${session.hiddenCommitted}.` to the public ledger. `publicState()` includes that ledger, and `buildRecoveryModelInput()` serializes it into the next model prompt.
- **Verified impact:** After a committed retry, the model input contains `duplicate=true`; after an uncommitted retry it contains `duplicate=false`. This directly reveals the hidden committed world and violates the stated requirement that private oracle state never enter model input or public state.
- **Minimal fix:** Remove the boolean from the ledger summary and keep duplicate accounting in server-private metrics only. Use a constant public message such as `Stable-key retry observation recorded; no oracle outcome is exposed.` Add a paired hidden-world regression test after the retry transition, not only the existing pre-lookup equality test.

## Major

### 1. Public model-backed routes have no authentication, rate limit, or concurrency cap

- **Files:** `server/_core/index.ts:15-23`, `server/agent/http.ts:13-15`, `server/agent/http.ts:128-133`
- **Current:** The workbench router is mounted globally. `/triage` accepts requests without a session token; `/dataset`, `/meta`, and `/evaluate` are also public. The only bounded resource is the 256-entry recovery-session map. The JSON body parser accepts up to 50 MB, while model-backed triage can run a 60-second provider call and the provider helper may retry transient failures.
- **Verified impact:** An unauthenticated caller can submit arbitrary repeated `plain`/`strong` triage requests and create unbounded concurrent provider work/credit spend. A direct HTTP check returned `200` for `/api/workbench/triage` without any token. The fact that effects are simulated does not protect provider availability or project credits.
- **Minimal fix:** Put model-backed routes behind the intended platform/session boundary or add a documented per-IP/user rate limiter, a global/provider semaphore with a bounded queue, and route-specific body limits. Return `429` when capacity is exhausted. Keep recovery’s per-session busy guard, but do not rely on it to protect triage.

### 2. Dataset manifest contains two different hashes for the same exported split

- **Files:** `server/agent/dataset.ts:339-348`, `scripts/generate.ts:27-35`
- **Current:** `datasetManifest()` hashes `splitRows(split).map(...).join("\\n")` without a trailing newline. The CLI writes JSONL with `jsonl()`, which adds a trailing newline, and stores that different hash under `manifest.files[split].sha256`.
- **Verified impact:** For `--seed 42 --count 2000`, each `manifest.files[split].sha256` matches the actual file, but each `manifest.rows[split].sha256` does not. Consumers using the row-level manifest hash to verify the generated file will reject a valid export.
- **Minimal fix:** Define one canonical JSONL serializer/hash helper and use it in both `datasetManifest()` and `scripts/generate.ts`; include the same trailing-newline convention in both locations. Add a test asserting every manifest hash equals the hash of the corresponding emitted bytes.

### 3. KAVACH dataset completions do not match the runtime’s gated evidence semantics

- **Files:** `server/agent/dataset.ts:90-123`, `server/agent/dataset.ts:191-210`, `server/agent/triage.ts:103-183`
- **Current:** The authored `kavach-f02-legitimate-merchant` completion says `recommendation=NO_ACTION_RECOMMENDED` and `missingEvidence=[]`. Running the same input through the deterministic runtime yields `proposedRecommendation=NO_ACTION_RECOMMENDED`, but final `recommendation=ESCALATE_HUMAN` with `evidence_of_unauthorised_ebt` and `evidence_of_third_party_breach` missing. The runtime intentionally applies those gates, while the exported completion has no field identifying itself as a proposal rather than a final gated result.
- **Verified impact:** The row is structurally valid but semantically ambiguous/inconsistent with the runtime contract. A consumer can train/evaluate against the completion as if it were the final dispatch, while the API returns a different recommendation and evidence set. This undermines the claim that rows are runtime/policy-derived gold labels and can make proposal agreement look better than end-to-end agreement.
- **Minimal fix:** Choose and document one contract: either make dataset completions explicitly proposal-only (rename/namespace the recommendation and label fields, and state this in the manifest/schema), or generate a separate final-runtime expected outcome containing the deterministic missing-evidence/gate result. Add a test comparing every fixture’s exported label to its declared contract.

## Minor

### 1. The regression suite does not cover post-transition hidden-state equality

- **File:** `server/agent.test.ts:60-71`, with the leak at `server/agent/recovery.ts:414`
- The existing hidden-world test checks equality only before lookup/retry. Add the same assertion after a retry/observation so a future ledger change cannot reintroduce oracle leakage unnoticed.

### 2. The export integrity contract is duplicated instead of shared

- **Files:** `server/agent/dataset.ts:48-49`, `scripts/generate.ts:12-13`
- The independent `json`/`jsonl` helpers make newline and canonicalization drift likely. Sharing the serializer/hash implementation would prevent the manifest mismatch and reduce future artifact-format divergence.

## Positive

- Recovery keeps the deterministic validator authoritative: schema, operation/tool allow-list, state version, target-bound evidence, idempotency, approval, and completion claims are checked before simulated transitions.
- Runtime-issued approval is separate from proposal text, and the UI/API consistently report simulated tools, human review, uncalibrated confidence, and `externalActionTaken: false`.
- KAVACH uses redacted prompt input, treats complaint text as untrusted, selects versioned policy records by entity/date, and escalates unsupported or incomplete cases.
- Dataset generation assigns families to splits before expansion and explicitly excludes simulator configuration/oracle fields from rows. The data card and evaluation UI are appropriately clear that the corpus is synthetic, template-limited, not human validated, and not a sealed benchmark.
- Existing typecheck, tests, HTTP integration evidence, and production build provide useful coverage; no new model calls were made during this review.

## Questions

1. Is `/api/workbench/triage` intentionally anonymous in the deployed Preview, or is an upstream auth/rate-limit boundary guaranteed? If the latter, where is that boundary documented and tested?
2. Should dataset `completion` represent the model’s proposed recommendation or the runtime’s final gated recommendation? Please make that distinction explicit in the schema/manifest rather than relying on `TriageResult.proposedRecommendation` elsewhere.
3. If duplicate effects are shown as a metric, what privacy-safe public representation is intended? It must not be encoded as a boolean derived from the hidden committed world in the ledger/prompt.

## Verdict

**Request Changes.** The prototype is well-scoped and its safety framing is strong, but the hidden-state leak is a blocking specification failure. The unauthenticated/unbounded model route and inconsistent export/gold contracts should also be corrected before calling the implementation finished.
