# Challenge v2 — integration review resolution

One read-only integration reviewer traced the approved v2 plan, UI/API connections, credit budgets, public/private simulator boundaries, dataset labels and split hashes, artifact allowlist and training/release claims. No browser acceptance or repeat paid integration run was performed.

## Confirmed findings

**P1 — unbound pre-approval.** The recovery approval endpoint accepted a fresh active session and did not require its viewed state version. The runtime retained a session-wide boolean approval. This could authorize a later consequential simulator transition that the human had not inspected.

**P2 — in-flight hosted-step race.** Approval could mutate the state while a hosted proposal was being generated, invalidating the paid result and recording a misleading approval event.

## Resolution

The approval endpoint now requires `sessionId` and the exact current `stateVersion`, authenticated to the issued session token. The runtime also checks these conditions directly: not busy, status `human_review`, an actual runtime approval block, a pending transition, and matching pending/current versions. Rejected approval requests do not mutate state or ledger.

The pending scope binds operation, target effect, quantity, allowlisted tool, semantic request key and evidence IDs. Approval clears the pending block and creates a grant for the new current version only. A revision clears the grant. Every attempted transition consumes the grant, including malformed or stale attempts; a later consequential transition needs a new matching approval. The UI shows the exact operation/target/quantity/version being authorized. The model does not receive the session token or an approval tool.

Blocked and terminal sessions are rejected at the step endpoint before a model budget is reserved or hosted inference is invoked. The deterministic smoke evaluator no longer injects implicit approval: every engine stops for the same real human boundary. Historical smoke receipts are preserved rather than relabeled as current measurements.

## Measured checks

- `pnpm check` passes.
- `pnpm build` passes, with the existing nonblocking chunk-size/platform-script warnings.
- `pnpm test` passes **64 tests across ten files**, including nine focused approval tests. These cover pre-approval, exact scope, stale versions after revision, single-attempt consumption, no automatic evaluation approval, both committed/absent happy paths, and approval during an in-flight hosted step. The hosted race uses a controlled mock, not paid inference.
- `python3 tests/integration_http.py --out artifacts/http-integration-approval-v2.json` passes **7/7 actual HTTP checks**, with zero hosted calls. Both amendment and fresh-create paths block, accept a version-bound human approval, preserve chairs/delivery, and then certify from evidence.
- The earlier challenge integration receipt remains **22/22**, with the two actual hosted compiler/twin calls clearly identified. It is not compact-base or adapted-model evidence.
- RETRACE frozen profile exports were regenerated after approval-dependent public state changed; fixed family counts/splits and duplicate-review disclosures are preserved.

## Remaining limitations

This is a verified simulation/experiment harness, not production authorization infrastructure or proof of model training. Sessions and ledgers are temporary. Synthetic labels, duplicate review, effective Adaptive Data rows, row-backed Visualize findings, untouched compact-base measurements, an AutoScientist run, genuine adapted-weight evaluation and dual-host weight release remain incomplete. The review does not certify a hackathon submission or guarantee an award.
