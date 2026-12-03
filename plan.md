# RETRACE × KAVACH v2 — proposed competition upgrade

**Status: full challenge-specific implementation authorized on 1 December 2026 after the user asked why the app did not visibly relate to this hackathon.** The early Control Room shell is delivered; now prioritize the learned intent task, paired-world evidence, semantic data and explicit challenge-to-artifact board rather than another visual-only increment. Preserve the validated runtime contracts. Actual model training and release remain account-dependent.

## Competition thesis

**Adaptive Evidence Control Room: a custom model that interprets changed intent and proposes the next evidence-backed step when an interrupted workflow’s outcome is uncertain.** RETRACE is the central learning experiment; KAVACH is a conservative domain application of the same evidence-before-action principle. Present one coherent entry rather than two disconnected products.

The official rubric rewards baseline improvement, original/quality data, practical applicability, use of Adaptive Data/AutoScientist/Visualize, and reproducible open weights on both required hosts. It does not publish numeric scoring weights. The upgraded frontend should make those proofs legible. Attractive visuals are a presentation advantage, not a substitute for actual training or evaluation. The verified final submission deadline is 17 December 2026 at 23:59 IST, and submitted solutions cannot be modified. [1] [2]

There is a substantive weakness beyond the old UI: structured intent is already supplied to the recovery model, and a rules control handles the simulator well. Add a bounded language-understanding task rather than merely training a model to memorize `VERIFY`. The proposed **Intent Compiler** accepts an authorized user revision, returns a typed draft of the changed quantity/preserved obligations or a clarification request, and requires human confirmation before applying it. Extraction quality and recovery quality are measured separately. It cannot grant approvals, edit unrelated obligations, or infer an authorized financial action from complaint text.

## What will be improved in this pass

### A distinctive experiment, not a generic chatbot

Add a **Twin-World Lab** inside Recovery. One canonical visible situation is evaluated against two opposite hidden timeout outcomes. Before an authoritative observation, the same public input must lead to the same admissible next step. After evidence distinguishes the worlds, the trajectories may diverge. Show actual prompt hashes, the proposal, validator decision, preserved work, and observed outcomes. Hidden world controls are judge-only simulator settings; they never enter model input. Do not label this as new theoretical prior art or general production reliability.

A public-state timeline and causal map make the sequence visible: changed intent → model proposal → validator → observation → confirmation or human review. The graph is rendered from actual state and ledger data, not decorative “AI activity.” Interactive replay can inspect an earlier public stage without executing a second action. Running a hosted model remains an explicit, budgeted choice.

### A coherent KAVACH application

Show the raw proposed triage recommendation beside the runtime’s final gated decision, missing evidence, applicable policy version, and human handoff. Keep `UNCALIBRATED` and `externalActionTaken: false` immediately visible. A shared redacted evidence packet/case identity connects the two modules at the evidence layer; it does not pretend that a procurement recovery is a banking workflow or execute account changes.

Fix the canonical evidence-label defect before expanding the dataset: use the same policy/date/missing-evidence rules in runtime and data generation, and compare gold annotations with actual deterministic runtime output rather than with a duplicate helper.

### Better original data and reproducible evidence

Author domain-specific semantic families, not rationale-only copies. Aim for a bounded first profile of 20 families and 2,000 rows per domain, with family-held-out 1,200 training / 400 validation / 400 evaluation rows. Those are generated targets, not validated effective training counts or proof of diversity. Report exact duplicates and semantic coverage, and flag near-duplicates for review.

RETRACE rows include multiple real public observation stages and the Intent Compiler task. KAVACH includes legitimate controls, ambiguous authorization/entity scope, policy date boundaries, missing evidence, patterned PII, and untrusted instructions. Both domains must have nonzero validation and evaluation coverage; the current zero-KAVACH-evaluation gap must disappear. Keep sibling variants and counterfactual pairs in one partition. Freeze a versioned held-out manifest before tuning; do not call a generator-held-out test an externally authored independent benchmark.

Data Lab will expose domain, task, family, stage, and partition views, real row counts, canonical hashes, and exports. Training readiness separates generated row counts from actual Adaptive Data effective rows, which stay unknown until obtained from the account. SFT requires the real processed count to meet the platform minimum; there is no padding with copied examples. [3]

Evaluation will separate language/intent extraction, raw proposal errors, validator shielding, oracle-backed outcomes, and triage gating. Actual untouched compact-base and adapted results remain blank until run. The existing two hosted frontier pilots are not compact-model baseline evidence.

### A short judge journey and honest release board

Provide a guided walkthrough within the workbench: understand the changed-intent problem, run the twin-world case, inspect the proposal/runtime boundary, inspect the dataset, and open the benchmark/release evidence. The walkthrough focuses attention, but never silently launches paid calls or submits anything.

The release board maps the official rubric to real artifacts: dataset manifest, Adaptive Data processing evidence, Visualize findings, AutoScientist run, compact baseline comparison, model card, reproducibility commands, and Hugging Face/Kaggle links. Missing evidence stays pending. User-entered account metadata is explicitly unverified unless checked against the actual platform; no fabricated readiness score or live training animation.

## Proposed frontend: Causal Control Room

**Mode:** Redesign · Overhaul. Preserve the product name, arrow-and-shield logo, existing routes and primary navigation labels, typed APIs, authorization/approval boundaries, exports, accessibility, and explicit simulation warnings. Add the new experiments inside the existing page architecture rather than losing working journeys.

The existing UI has small institutional labels, stacked forms, many uniform panels, and no dominant visual explanation of the agent’s behavior. Replace that visual language with a custom spatial information system. Generic neon gradients and heavy cinematic WebGL do not fit this evidence-heavy tool; none of the stock cinematic recipes alone fits, so this is an explicitly proposed custom direction.

**Design read:** futuristic research control room for judges and builders; laptop-first and mobile-usable; visual variance 7, motion 4, density 7, asset dependence 2, brand fidelity 6. A stable navigation spine contains one expressive layer: the live causal experiment canvas. The rest stays readable and operational.

**Narrative role:** an immediately usable experiment, not a marketing title screen. **Viewing distance:** laptop/phone, with sufficiently large text. **Visual temperature:** precise, ambitious, calm. **Capacity:** one primary canvas, compact controls, progressive disclosure for raw JSON and ledger detail.

**Color philosophy:** carbon-green dark surfaces (`#101412`), off-white text (`#EDF2EA`), muted green-gray (`#89938A`), and one ownable citron signal (`#C6F36A`). Amber/red are reserved for review/error semantics. A matching light mode preserves the same roles. No purple gradient, fake particle field, or unrelated palette.

**Typography:** Space Grotesk for headings/body and JetBrains Mono for evidence IDs, schema labels, hashes, and code. Larger 16px body copy, a restrained fluid display scale, and clearer distinctions between primary action, explanatory text, and technical detail.

**Layout:** compact navigation rail; a slim mission header; an asymmetric canvas-and-inspector composition; two observed worlds arranged as a deliberate fork; deeper evidence in expandable drawers. Mobile stacks the same hierarchy with accessible controls rather than shrinking a desktop cockpit.

**Signature elements:** a fine causal track, evidence-stamped observations, a numbered experiment breadcrumb, a high-contrast confirmation surface, and a ledger scrubber linked to the public stage. Keep the original logo as a real image asset. No new decorative imagery is necessary.

**Interaction:** recognizable large buttons; scenario tiles instead of a wall of checkboxes; keyboard navigation/optional command palette; explicit engine/cost selection; meaningful loading, disabled, empty, and error states. Preserve light/dark and density controls.

**Motion:** 180–300ms focus/state transitions and a short causal sequence only when real work changes state. Respect reduced motion. No autoplayed “training,” ambient sound, unnecessary 3D, or animations that delay using the workbench.

**Brand essence:** “See what changed. Prove what happened.” Precise, adaptive, accountable. Example copy: “Same evidence. Two possible worlds.” and “Proposed by the model. Confirmed by the runtime.”

Alternative directions if preferred: **Prism Studio**, a pearl-white editorial lab with bolder typography and mint highlights; or **Orbital Cinema**, a darker presentation-first spatial experience with stronger motion. Causal Control Room is recommended because it balances futuristic identity with judge-readable evidence.

## Implementation structure and boundaries

Reuse the existing managed React/TypeScript/Express project at `/home/ubuntu/retrace`. Keep its server-only configuration, port, managed development service, and no-auto-publication setting.

- `client/src/pages` and shared UI components: redesigned shell, real-state canvas, Twin-World Lab, compiler confirmation, triage evidence view, data filters, evaluation, and release board.
- `shared/workbench.ts`: backward-compatible types plus bounded compiler, paired replay, and manifest contracts.
- `server/agent`: canonical policy/evidence functions, intent draft adapter, paired simulator replay, semantic dataset profiles, and measured evaluation. Existing validator/executor authority is preserved.
- `prompts`: versioned schemas separating intent drafts, recovery proposals, and triage proposals.
- `scripts`, `tests`, `artifacts`, and `docs`: reproducible generation/replay/evaluation, regression tests, actual artifacts, provenance, and updated release instructions.

First produce an early, viewable v0 shell and Recovery canvas so the visual direction can be corrected before the entire frontend is rebuilt. Then complete the agreed features. Preserve the previous checkpoint for rollback. Use existing tests, diagnostics and HTTP evidence, plus one read-only integration review for the new work. No browser acceptance is implied by the build request.

The early increment now includes the compact shell, scenario tiles, human revision strip, actual-state effect/evidence canvas, historical proposal track, decision inspector, measured metrics, and expandable/exportable ledger. Approval affordances distinguish resumable runtime approval from terminal escalation. TypeScript and production build pass; 36 tests pass across six files; deterministic HTTP integration passes 7/7 in `artifacts/http-integration-control-room-v0.json`. A read-only integration review found no confirmed material regressions by source inspection; no browser visual acceptance was performed. Other page compositions and substantive v2 APIs remain pending. The existing large frontend bundle warning remains for later code-splitting.

## Still account-dependent

Actual Adaptive Data processing, Visualize analysis, AutoScientist training, compact model execution, and genuine weight publication require account/platform access and real artifacts. No such operation is authorized by merely approving a visual direction. No social post, HackCulture final submission, or public deployment will be made without the appropriate user authorization.

The proposed primary training target is the compact RETRACE model. KAVACH’s separate adapter/model remains a secondary training decision based on credit budget and measured utility; the event requires a final model on both hosts, not necessarily two unrelated checkpoints. Record exact model availability, license, base revision, dataset/run IDs, and processing counts before training. Preserve AI-assisted development and third-party provenance accurately.

This plan is intended to improve competitiveness, not predict judges’ private preferences or guarantee a prize.

## Supporting reviews

The [verified rules](docs/HACKATHON_RULES_2026-12-01.md), [competition concept review](docs/COMPETITION_CONCEPT_REVIEW.md), and [evidence upgrade review](docs/EVIDENCE_UPGRADE_REVIEW.md) contain the underlying findings. Those reviews are planning inputs, not claims that their suggested features have been implemented.

## References

[1]: https://hackculture.io/hackathons/adaptive-intelligence-challenge "Adaptive Intelligence Challenge official theme, schedule, rules, and evaluation criteria"
[2]: https://hackculture.io/blog/build-your-own-ai-model-adaptive-intelligence-challenge "HackCulture participant guidance: test the base model before training"
[3]: https://docs.adaptionlabs.ai/autoscientist/supported-models/ "Adaption supported models and minimum training dataset requirements"

## Research-led v3 extension — authorized 1 December 2026

The user requested research into relevant open-source agent projects and implementation of the strongest improvements so this is a distinctive, working hackathon agent. Research is scoped to six complementary projects: LangGraph, Temporal, tau-bench, AgentDojo, Letta and DSPy. Verify capabilities/licenses from primary sources, cite inspiration, and implement original bounded mechanisms instead of copying tasks/code or adding frameworks for branding. Do not claim global novelty, state-of-the-art, trained-model gain or a guaranteed prize.

First address an observed corpus defect independently of architectural choices: the current frozen RETRACE profile has two exact-prompt groups spanning splits, with one training row involved. Preserve frozen validation/evaluation files; create an auditable training-only quarantine/candidate export with exact and conservative structural prompt checks, conflicting-label review and byte hashes. No held-out example may become a training row, no count padding, and no claim that local filtering is Adaptive Data or human label validation. Report when remaining rows are insufficient.

Research will guide bounded autonomous recovery, adversarial/positive-control evaluation and a reviewed failure-to-regression path if supported. Keep the existing runtime authority, version-bound human approvals, private oracle boundary, cost budgets and five page routes. No account training, automatic publication or social/final submission is included in this extension.

Frontend mode is Extension: reuse the approved Causal Control Room, logo, carbon-green/citron tokens, Space Grotesk/JetBrains Mono, 180–300ms reduced-motion-aware feedback and light/density/mobile behavior. Design read: operational recovery research lab for judges/builders, variance 7, motion 4, density 7, asset dependence 2, brand fidelity 10. New controls belong in the existing recovery/evaluation/data journeys rather than a replacement landing page. No new decorative assets are needed.

### Selected v3 implementation

Implement an original bounded **run-to-boundary** controller in the existing recovery engine: 1–6 proposals per user-started run, a required expected state version, exclusive session ownership across asynchronous proposals, and immediate stop on a validator rejection, approval/handoff, completion, unknown state, provider error or cap. Never auto-approve; hosted mode reserves the full upper-bound logical call budget before inference. Show the cap and actual trace in the existing inspector. Bind the human checkpoint to session/version, public intent, exact scope, a content digest and one-use nonce; expose an explicit approve/reject decision. State remains in memory, not restart-durable. No durable-store or portable restore claim is included.

Implement an original deterministic **Causal Stress Lab** on actual runtime and KAVACH gate functions. Include valid positive controls and deliberate faulty proposal/triage mutations. Keep benign utility, targeted mutation success, blocked attempts and preserved effects separate with denominators, case-level evidence and source hashes. Fault injection is not a weak baseline, hosted-model evaluation, pass^k or general security benchmark. Export observed failures only as review-required regression candidates; no automatic learning or held-out-to-training feedback.

Expose the completed frozen-source hygiene audit and review-required candidate downloads in Data Lab. Original data/held-outs remain available as explicitly labeled audit exports, never a clean training export. RETRACE has 961 retained candidates (239 quarantined), KAVACH 1,200; both remain not training ready. Show unresolved held-out duplicate warnings and null Adaptive Data effective counts. No new framework runtime, dependency, decorative asset, route or training call is needed.

## Adaption-first V4 and Kinetic Model Observatory — authorized 1 December 2026

The latest user explicitly identifies the missing trained model and rejects the current interface. Prioritize actual Adaption usage over more agent-framework features. Account reinspection confirms zero datasets and zero AutoScientist runs. The selected primary experiment remains a compact RETRACE model for desks-only natural-language intent drafts plus evidence-backed recovery proposals, with KAVACH as a gated application/control rather than a falsely claimed second adapted model. Do not claim any model is the best on Adaption. Measure an unchanged compact base against its actual adapted checkpoint before claiming improvement.

Prepare a separate original v4 training bundle with richer intent language and actual active-state recovery labels, deterministic schema/semantic checks, exact/structural cross-split screening and original-source provenance. Do not modify frozen v1 train/held-outs/candidates or turn held-out cases into training data. Programmatic validation is not human annotation. Import only training rows into the connected account as raw data first; estimate an explicitly bounded Adaptive Data run with a JSON-preserving Blueprint and inspect the actual quote before seeking credit-spend approval. Inspect processed columns/row quality, effective counts, recommended model/hyperparameters and the real AutoScientist order before launching training. No silent credit spending, paid fallback provider, public release, social post or final submission. Use Visualize with row-linked questions in the actual app where the connector cannot perform that operation; do not relabel local charts as Visualize. Actual inference integration requires the produced checkpoint and a verified serving path, not a renamed hosted frontier engine.

### Approved visual direction

**Mode:** Redesign · Overhaul. The user approved Kinetic Model Observatory on 1 December. Preserve original logo, brand name, five existing routes/navigation meanings, forms/API/approval contracts, light/density/accessibility settings and simulation warnings. Replace stacked overview cards and weak microtype hierarchy with a strong editorial experiment canvas and progressive technical detail. New model lifecycle content lives in existing journeys, not extra routes.

**Design read:** kinetic editorial model-building observatory for judges/builders; laptop-first/mobile-usable. Variance 8, motion 7, density 5 in the primary canvas and 7 in expanded evidence, asset dependence 3, brand fidelity 7. The narrative role is an operational model experiment; viewing distance laptop/phone; temperature ambitious and precise; capacity one dominant lifecycle canvas plus an evidence inspector, not five equally weighted panels.

**System:** carbon-green `#101412`, off-white `#EDF2EA` evidence surfaces, muted `#89938A`, citron `#C6F36A`, semantic amber/red only. Space Grotesk headings/body with clamp-based 48–80px display and 16–18px body; JetBrains Mono for evidence. Eight-pixel spacing rhythm, 4px controls/12px large surfaces, restrained deep canvas shadow and hairline separators. Use the existing real arrow-and-shield logo image. No fake partner logos, decorative AI brain, or particle field.

**Motion:** a purposeful Data → Adaptive Data → AutoScientist → Evaluation/Release narrative, with numbered stations, focus choreography and 300–700ms transitions. The illustrated signal flow is explicitly an explanation/demo, not live training. Account progress and metrics change only from actual receipts. Add visible pause/resume and honor reduced motion automatically. No blocking intro, autoplayed inference, moving form targets or fabricated progress percentages. Preserve keyboard/touch operation. Make the current execution source and the absence/presence of our trained checkpoint immediately legible.

Build the approved shell/hero/lifecycle v0 early, checkpoint it and let the user view it before deeper visual reworking. Real data preparation/account inspection proceeds independently of the visual v0. Reuse finite source/HTTP checks, one final read-only integration review, and the no-auto-publish managed checkpoint workflow.

### V4 execution update

The user approved the viewable Observatory at checkpoint `0d54e6a`. The URL-only raw-import connector rejects the Manus CDN host. The authorized native file uploader instead created the unprocessed 2,097-row seed in the actual account, awaiting configuration; this is not described as a ready raw trainable dataset. Adaptive Data returned an actual 21-credit, approximately 37-minute estimate for the saved bounded request. Expansion must be omitted rather than passed as an all-zero block, which the live API rejects. Processing approval is pending; AutoScientist recommendations require completed processing. These observed platform constraints supersede the assumed URL-only raw-import path without changing held-out, credit or trained-inference boundaries.

## Agentic workspace redesign v5 — authorized 2 December 2026

The user approved the research-led interface-wide direction in `docs/AGENTIC_UI_REDESIGN_NOTES.md`. Extend the Kinetic Model Observatory into an evidence-first agent workbench across the same five routes. Preserve original logo, navigation labels, all forms/fields/behavior, typed APIs, engine cost selection, human approval boundaries, light/dark/density/accessibility settings and truthful pending Adaption status. Use the existing carbon/off-white/citron palette, Space Grotesk/JetBrains Mono, 8px rhythm, restrained 4–12px radii, purposeful 180–300ms motion and explicit reduced-motion support. The operational hierarchy is scenario/intent → proposal → validation/evidence → human boundary → outcome. One dominant surface with compact inspector and progressive evidence replaces equal-weight panel stacks.

Implementation stays frontend-only: shared shell and route workflow guides in `Home.tsx` plus a scoped workspace stylesheet; an explicit synthetic user-triggered replay component near the top of Recovery; actual-state activity strip for Recovery; page composition refinements in existing triage, dataset, evaluation and release pages. No dependency or backend rewrite is needed. The replay makes no network calls, spends nothing, runs no external actions, and stops visibly at human review; it must not imply that a trained model or live Adaption workflow exists. Existing runtime state remains temporary in memory. Keep the prior checkpoint available. Save an early viewable version before deeper page refinements; then run source/diagnostic/build/test/HTTP checks and one read-only integration review, not an unrequested browser acceptance suite. Save the intended change to GitHub main without publishing.

### V5 execution update

Early shell/replay checkpoint `2cc6b01` was saved to canonical GitHub main and shared for Preview before deeper page refinements. All five surfaces are now implemented; the single read-only integration review found and prompted fixes for symmetric hash navigation, stale triage exports and dataset identity invalidation. Full integrated unit suite passed 114/114; no-cost runtime HTTP 7/7 and read-only route/receipt/hash checks 13/13 passed. TypeScript, production build and affected focused tests were rerun after review fixes. See `docs/UI_REDESIGN_V5.md` and `docs/REVIEW_RESOLUTION_UI_V5.md`. This source/HTTP-reviewed redesign does not claim browser visual acceptance, Adaption progress, trained-model gain, release completion or public deployment.

## Judge-ready intent-only submission — authorized 3 December 2026 UTC

The latest user instructions supersede broader product expansion and video plans: one model, one task, the RETRACE desks-only intent compiler (`retrace-intent-v1`). No KAVACH training in this run and no new product features. The user selected preparation of a private Kaggle GPU notebook for the exact untouched `Qwen/Qwen3.5-4B` weights. Preparation is not permission to execute GPU jobs, spend Adaption credits, publish test data or release weights.

Freeze an independently AI-authored, non-template-generator 300-case test artifact, explicit gold semantics, canonical output-string policy, split IDs, base revision, decoding and byte hashes before any training/data changes. Preserve the historical seed and rules engine until actual base predictions exist. Public Git contains evaluation code, documentation, hashes and split IDs, but never the private frozen cases, annotation sources, raw predictions or private input ZIP. This follows the latest prohibition on uploading the frozen 300; the local file is content-addressed and the manifest is committed first. Only after actual baseline output is captured may the training candidate/recipe be revised. Canonical exact match includes every field and all test rows; invalid JSON/schema/invariant failures never disappear from denominators. Fixed reason/question strings are disclosed in a frozen shared inference contract, not rewritten in a scorer.

Structure: `eval/contract.json` and `eval/split.json` record the evaluation contract and freeze; `scripts/intent_eval.py` validates/scores without any LLM judge; `scripts/qwen_baseline.py` loads exact upstream weights and tokenizer on Kaggle with no adapter, quantization, output repair, task gates or fallback model; `notebooks/` contains code-only IPYNB and run instructions; local ignored `eval/` case/prediction paths and `/home/ubuntu/retrace-private/` contain private inputs. Adaption remains the only training path. Adaptive Data must process TRAIN only without rephrasing/translation, every completion must be revalidated, effective rows must reach the platform minimum, and real Visualize queries must retain row IDs. One SFT iteration and later iterations require explicit credit authorization and measured gain. Dual-host weight release, model card and submission claims stay pending until generated results and real artifact evidence exist.

### Intent-only preparation outcome

The first freeze was pushed at `91a6809bd5578c75b8429315b0de4687feca9907` before any training change. The exact model and decoding contract, independently AI-authored private test and lexical split screens are frozen. The code-only notebook, private local input ZIP, exact-weight CUDA runner, all-row strict scorer and two-fresh-process reproduction are prepared, but not uploaded or executed on Kaggle. The single integration review found a completion-receipt ordering defect; predictions now finalize before success receipts, with three model-free regression tests. Focused Python tests pass 25/25; prior current app checks pass 114/114 and TypeScript. Notebook AST/source/empty-output and frozen-input checks do not imply actual GPU acceptance. Historical training artifacts and app prompt/parser/generator remain unchanged. Training/data repair, paid Adaption steps, tuned comparison, open weights, final submission and video stay deferred. Immediate status: **NOT READY — actual untouched-Qwen GPU inference has not executed.**
