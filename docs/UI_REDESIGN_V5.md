# Evidence-first agent workspace — 2 December 2026

The five existing routes now share a more readable research-workbench frame with stronger navigation, contextual workflow guidance, and consistent evidence surfaces. The original logo, Space Grotesk/JetBrains Mono, carbon/off-white/citron palette, theme/density controls, route labels, APIs and approval behavior are preserved. The early viewable increment was saved to GitHub main as checkpoint `2cc6b01` before deeper page refinements.

## What changed

Recovery now separates **Agent overview** from **Recovery workspace**. The overview contains a user-triggered synthetic replay with five inspectable stages: intent, evidence, proposal, validation, and human review. Play/pause, previous/next and direct stage selection are functional. Playback stops at human review, when the panel becomes hidden, and when the browser tab becomes hidden. Reduced motion switches to manual progression. This replay makes no network calls and grants no approvals. The actual simulator remains separately available through the view switch and a direct `/#recovery-workspace` link.

The actual Recovery view now shows the latest public ledger events and an activity label derived only from runtime state and the actual pending request. A terminal handoff is not rendered as an approvable step. The optional natural-language compiler is progressively disclosed; all existing handlers, confirmation and one-use checkpoint payloads remain unchanged.

Fraud triage prioritizes the raw proposal, runtime gate and human handoff. Results are explicitly marked as a previous request after the intake changes, so a prior dispatch does not appear current. All intake fields, warnings, policy evidence and exports remain.

Data lab leads with the actual uploaded V4 seed, measured-or-unknown processed rows, recorded training status, estimate disclosure and next action. Dataset identity, hashes and exact artifact downloads are expandable. Historical RETRACE/KAVACH generation and row review remain in a clearly separate disclosure; they are not presented as the uploaded V4 bundle.

Evaluation gives the real application smoke experiment one dominant surface while keeping the missing untouched-base and adapted-checkpoint comparison distinct. Extraction and stress controls remain accessible in a detailed-tools disclosure. Training & release leads with the actual API-backed pipeline and blockers, with rubric, artifact ledger, dual-host evidence and reproducibility commands still available.

## Validation and current limits

`pnpm check`, `pnpm build`, and all **114 unit tests across 18 files** pass. Seven new helper tests cover replay-stage bounds, the no-execution end state, actual pending request labels, human approval stops and terminal handoff distinctions. These are unit checks, not browser interaction coverage.

The existing deterministic runtime HTTP smoke suite passes **7/7** after its stale approval request was updated to include the current checkpoint ID, scope digest, one-use nonce and explicit decision. The original failure was a legacy test-harness contract mismatch, not a change to runtime authority. Evidence: `artifacts/http-integration-ui-v5.json`.

Read-only HTTP checks pass **13/13** for the five routes, route manifest, no-store snapshot, pending trained-model boundary and exact hash-matched training-seed/quote/request downloads. Evidence: `artifacts/ui-routes-evidence-v5.json`. No hosted-model calls, paid Adaption operations or external account actions were made. The existing large-bundle and runtime-config script build warnings remain non-blocking. Source-level responsive/reduced-motion rules are present; browser visual acceptance was not performed.

The live account state is not advanced by this redesign. The saved receipt still reports an awaiting-input uploaded seed, unknown processed rows, no AutoScientist training run and no active own trained checkpoint. No training gain, verified weights or complete challenge submission is claimed. Final submission, account processing, model training, release and public deployment remain separate authorized actions.
