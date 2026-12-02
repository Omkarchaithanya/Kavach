# Agentic UI redesign notes — 2 December 2026

## Scope and direction

The request is an interface-wide improvement across the existing five routes: Recovery, Fraud triage, Data lab, Evaluation, and Training & release. Preserve route labels, original logo, carbon-green/citron identity, light/dark mode, density controls, accessibility, and all API/form/approval contracts. This is an overhaul within the previously approved Kinetic Model Observatory direction, not a generic chat redesign.

## Current audit

The project already has substantial agent-specific product substance: bounded recovery, actual state/evidence canvas, inspectable ledger, human checkpoints, synthetic KAVACH triage, dataset hygiene, evaluation, and release-evidence surfaces. Its visual system is coherent, but the current global shell is a narrow fixed sidebar plus topbar and pages largely composed from uniform panels. Some advanced capabilities are present as dense detail rather than a clearly prioritized user journey. The homepage is more visually distinctive but currently shows lifecycle orientation rather than an explicit interactive agent replay. On all routes, actual activity must remain distinct from static/illustrative process explanation.

## Research implications

1. Present meaningful structured agent events and state transitions—proposal, validation, evidence lookup, pause, decision, resume, handoff, result—rather than making chat the only view.
2. For a pending action, show the action, full relevant arguments/scope, reason/evidence, and explicit decisions. Approval must resume the same bounded run; it must not be a decorative button or a new run.
3. Show validation and human review as separate controls. A guardrail result does not imply human approval, and human approval does not replace runtime enforcement.
4. Use progressive disclosure: a concise operational summary first, then exact evidence/IDs/JSON/trace on demand. Make source, timestamp, uncertainty, and simulation/training boundary visible.
5. Communicate waiting, failure, cancellation, handoff, and recovery affordances clearly. Avoid fake live “thinking,” progress percentages, or claims of durable state where the current demo is in-memory.

## Proposed redesign

- Rework the shell into a stronger research-workbench frame: clear project identity and route-specific context, more readable navigation hierarchy, compact persistent experiment/status metadata, and better responsive stacking while retaining existing route labels.
- Recovery: lead with the active scenario and changed intent; make the agent event sequence and current decision boundary the visual focus; keep approval and run-to-boundary controls adjacent to the exact proposal; expose ledger and twin-world traces progressively.
- Fraud triage: emphasize the separation between raw model proposal, evidence/policy checks, and final gated decision, with uncertainty and no-external-action boundary visible at first glance.
- Data lab: prioritize data provenance/readiness, partition counts, hygiene flags, and explicit account processing state; separate local generated data from Adaption receipts and pending costs.
- Evaluation: focus on comparable experiment definitions and evidence-backed results; keep unmeasured baseline/adapted values blank and distinguish deterministic controls, hosted pilots, and trained models.
- Training & release: present the actual Adaption workflow and release checklist as a proof path; show blocked prerequisites and genuine weights/links only when verified.
- Add a synthetic, user-triggered replay on the Observatory: animated scanning/proposal/validator/approval-wait sequence, visibly marked as illustrative and not connected to Adaption or external actions. Pause and reduced-motion support remain.

## Design read

- Artifact: multi-route agentic workbench and interactive demo
- Audience: HackCulture judges, builders, and technical reviewers
- Visual language: Kinetic Model Observatory extended into an evidence-first research console
- Mode: Redesign · Overhaul, preserving product and behavioral contracts
- Dials: variance 8, motion 6 (only actual or explicitly illustrative state transitions), information density 6, asset dependence 2, brand fidelity 9
- Narrative role: operational workspace, not a marketing landing page
- Viewing distance: laptop-first and mobile-usable
- Temperature: ambitious, precise, human-controlled
- Capacity: one dominant active work surface plus compact evidence/status rail; details remain expandable

## Design decisions proposed for approval

- Palette: existing carbon `#101412`, off-white `#EDF2EA`, muted `#89938A`, citron `#C6F36A`; semantic amber/red only.
- Typography: existing Space Grotesk for interface and JetBrains Mono for trace/IDs.
- Spacing: existing 8px rhythm; fewer uniform card boundaries, sharper grouping by workflow hierarchy.
- Radius: restrained 4–8px controls and 8–12px major surfaces.
- Elevation: reserve shadow for overlays/active working surfaces; use hairlines and contrast planes for most grouping.
- Motion: 180–300ms state transitions; event-driven sequences only; pause and reduced-motion support; no ambient activity.

## Primary references

- LangChain Human-in-the-Loop frontend: https://docs.langchain.com/oss/python/langchain/frontend/human-in-the-loop
- OpenAI Agents SDK guardrails and approvals: https://developers.openai.com/api/docs/guides/agents/guardrails-approvals
- Agentic Design UI/UX patterns: https://agentic-design.ai/patterns/ui-ux-patterns
- HackCulture Adaptive Intelligence Challenge: https://hackculture.io/hackathons/adaptive-intelligence-challenge
