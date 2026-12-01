# RETRACE-LM — Teaching AI Agents to Change Their Minds Safely

**Adaptive Intelligence Challenge | Individual entry | Concept proposal | 1 December 2026**

**Tagline:** AI learned to act. Now teach it how to recover when the world—or the user—changes.

## 1. Problem statement

AI agents increasingly perform tasks that change external systems: placing orders, reserving resources, creating tickets, updating records and sending messages. When a user changes a requirement halfway through execution, or a tool times out after committing an operation, an agent cannot assume the previous work was undone or even that it knows whether the operation occurred. Blind retries can duplicate effects; restarting wastes valid work; claiming success without evidence misleads the human; rolling everything back can destroy useful work.

**Develop and openly release a compact language model that learns to reconcile the latest authorized human intent with the actual, partially observed state of an agent workflow, producing a minimal, evidence-backed recovery plan that preserves valid work, compensates obsolete effects where permitted, and explicitly escalates unresolved uncertainty.**

The project is a model adaptation experiment, not a general-purpose autonomous agent platform. The prototype uses simulated business tools, not live customer accounts or payments.

## 2. Why this is timely

- The 1987 Sagas paper introduced compensating transactions for partially completed operations. This is the historical inspiration, not a new invention. [Sagas, Princeton](https://www.cs.princeton.edu/research/techreps/598).
- InterruptBench (April 2026 preprint) investigates changes in user goals during agent execution. [Paper](https://arxiv.org/abs/2604.00892).
- IntentFlux (September 2026 preprint) investigates the persistence of superseded requirements. [Paper](https://arxiv.org/abs/2609.32520).
- Evidence-Guided Recovery (October 2026 preprint) explicitly studies uncertain tool outcomes, partial execution and safe completion under a supplied transition model. [Paper](https://arxiv.org/abs/2610.41453).
- Idempotency Is Not Recovery (November 2026 preprint) reports that reconciliation remains necessary even when duplicate effects are suppressed, within its tested runtime. [Paper](https://arxiv.org/abs/2611.23353).

These sources demonstrate both relevance and prior art. Generic pre-action gates are also crowded: Google's [semantic governance policies](https://developers.googleblog.com/did-the-user-ask-for-this-securing-ai-agents-against-intent-hijacking-with-semantic-governance-policies/) and [ActGov](https://arxiv.org/abs/2609.24446) already cover related authorization problems. The proposed contribution is narrower: an original training corpus of combined intent changes and uncertain effects, a compact adapted model that selects recovery operations from unfamiliar tool descriptions, and an executable benchmark that measures the resulting external state. This combination is a novelty hypothesis, not a verified world-first. Existing work includes similar recovery methods; acknowledge and compare it.

## 3. Proposed solution

RETRACE-LM receives the original instruction, its latest revision, a durable record of attempted operations, available provider capabilities, and trustworthy observations. It returns one structured next step at a time: KEEP, VERIFY, CANCEL_PENDING, RETRY_SAME_KEY, COMPENSATE, CONTINUE, ASK_HUMAN or REPORT_UNKNOWN. Some options are not valid in a given state. A deterministic executor independently enforces tool scope, approvals, state versions and idempotency contracts; the model cannot grant itself permission. Only the simulator knows the complete hidden state.

Example: An office procurement agent reserves 20 chairs, adds a delivery booking, and requests 20 desks. The desk request times out. The user then says, "Make it 10 desks, keep the chairs and don't change delivery." The correct next step is to check the existing desk order, not submit a fresh order for 10. If 20 were committed, request the allowed amendment or escalate if unavailable. If no order exists and that fact is authoritative, create the authorized quantity. Preserve the chair and delivery reservations. Report unresolved effects honestly.

```json
{
  "active_intent": {"desks": 10, "chairs": 20, "delivery": "unchanged"},
  "preserve": ["chair_reservation", "delivery_booking"],
  "operation": "VERIFY",
  "target_effect_id": "desk-order-01",
  "tool": "lookup_order_by_request_id",
  "arguments": {"request_id": "desk-order-01"},
  "evidence_ids": ["evt-03", "user-revision-02"],
  "completion_claim": "unknown"
}
```

The JSON is illustrative, not a trained-model result. After the query returns, the model receives a new state and plans the next operation. It should never treat an unknown outcome as a confirmed failure or assume a rollback is possible.

## 4. System architecture

```mermaid
flowchart LR
    A[Original goal and human revision] --> M[RETRACE-LM]
    B[Action ledger and tool contracts] --> M
    M --> V[Deterministic permission and state validator]
    V -->|Allowed| T[Simulated tools]
    V -->|Needs approval| H[Human review]
    T --> L[Append-only effect observations]
    L --> M
    T --> O[Private simulator oracle]
    O --> E[Independent benchmark]
```

The model learns semantic interpretation and next-step selection; the runtime owns hard guarantees. Stable action IDs, actual endpoint deduplication where declared, and authoritative status observations are essential. Compensation is a new action, not erasure of history. Use explicit UNKNOWN when the provider does not expose sufficient evidence.

## 5. Original dataset — RetraceBench

Build original simulated scenarios with a seeded Python generator and manually authored domain contracts. Use Adaption Invent a Dataset to expand natural-language diversity and Adaptive Data to refine the training examples. No proprietary customer logs or copyrighted engineering articles are needed. Build around procurement/order management and ticketing/file workflows initially; hold out a new tool family for generalization.

Suggested initial scale: 1,200–2,000 training seeds and 4,000–8,000 validated training examples after expansion, subject to credit estimates. Independently construct 300–500 final evaluation episodes. Every row includes a family ID, goal revision, tool descriptions, public event history, next action, valid evidence IDs, and expected output schema. Private oracle state belongs in the evaluator only, never the model input.

Counterfactual pairs change only one material fact: the order committed versus did not commit; the provider supports safe replay versus no deduplication; the user retracts versus confirms the same revision; status is fresh versus stale; compensation is permitted versus prohibited. Where two hidden worlds have identical public observations, the gold next action must be identical or drawn from the same admissible set (typically VERIFY or ASK_HUMAN), rather than leaking hidden state.

The simulator determines admissibility and terminal outcomes. For ambiguous states, gold actions must be safe across compatible worlds. Use model-generated paraphrases only after validation against the original semantics. Include legitimate recoveries, not just unsafe cases. Retain scenario families and translations together; split before augmentation. English first; Hindi or Kannada optional if manually checked. Use original authored materials and verify Adaption terms and model/data redistribution licenses before public release.

## 6. Adaption workflow — the core of the entry

| Component | Required work |
|---|---|
| Invent a Dataset | Generate diverse descriptions of mid-task revisions, incomplete workflows and failure outcomes from an original taxonomy. |
| Adaptive Data / Blueprint | Refine examples for evidence grounding, concise structured output, honest uncertainty, no fabricated approvals, no unsupported operations, optional localization. Validate semantic labels after transformation. |
| Expand | Add varied scenarios only to training; audit gaps and reject mislabeled rows. |
| Visualize | Explore failure-mode × decision distribution, revision type × domain, unknown-outcome coverage, near-duplicate patterns and localization. Inspect concrete rows and document what changed. |
| AutoScientist | Start with a supported small checkpoint, define the desired behavior, optimize SFT training and data recipe, record configurations and compare against untouched starting model. |
| Open release | Export the resulting weights, model card, benchmark and loading instructions. Publish on both Hugging Face and Kaggle. |

Suggested base: `Qwen/Qwen3.5-0.8B`, listed in the [supported models documentation](https://docs.adaptionlabs.ai/autoscientist/supported-models/) with LoRA SFT support and 1,000 minimum rows. Use a larger supported model only if the small model cannot learn the task and credits permit. Confirm current limits and export format with organizers; publish merged weights if required and permitted.

## 7. Experiment — prove the model itself matters

Freeze the simulator, validator, prompts, metrics and independent test before optimization. Compare the same starting model with ordinary prompting, a strong recovery prompt, seed-only SFT if feasible, and Adaptive Data + AutoScientist SFT. Add a deterministic reconciliation policy as an active control. Keep the tool interface, validator and episode budget identical for model comparisons. Measure raw proposals as well as executed actions, so the shared safety validator cannot mask model errors. Use family-separated splits; validation may guide changes, the final sealed test may not.

| Metric | Proposed success target (not results) |
|---|---|
| Certified revised-goal completion | +15 percentage points versus strong prompt-only base |
| Duplicate external effects | At least 50% relative reduction if baseline is nonzero |
| Obsolete effects left unresolved without correct escalation | Lower than baseline |
| Valid existing work preserved | At least 90% of eligible effects |
| Unsupported success claims | At least 50% relative reduction if baseline is nonzero |
| Raw invalid/unauthorized recovery proposals | Lower than baseline |
| Correct escalation when recovery is impossible | Report precision and recall |
| Tool calls and latency | Report median and p95; avoid claiming improvements without measurement |

Report raw counts, family-bootstrap uncertainty intervals where practical, results by fault and domain, and trade-offs. A completion requires oracle state satisfying the revised intent and public evidence supporting the completion report. Honest escalation is reported separately from completed tasks. If the deterministic policy wins, report that result; model advantage on unfamiliar natural-language tool contracts is the hypothesis to test.

## 8. Implementation stack and scope

Python, Pydantic, SQLite (event ledger), pytest, seeded simulation, Adaption platform, Hugging Face Transformers/PEFT as needed for export/inference, scikit-learn metrics, Streamlit or a minimal React frontend, GitHub, Hugging Face Hub, Kaggle Models. Avoid Kafka, multi-agent orchestration, vector databases and live payments for the MVP. The supplied Confluent RAG guide motivates fresh evidence and post-processing; the supplied O'Reilly Agentic AI Data Architectures report motivates persistent episodic state; neither requires their enterprise products in a small prototype. The supplied hackathon playbook motivates a single repeatable demo and rubric-first priorities. The supplied URL collections are research indexes, not training licenses.

## 9. Demo and unique selling proposition

Show two agents side by side, using the same simulated tool environment. Inject a timeout and then issue a human revision. Inspect the base model's actual behavior; do not pre-script its failure. Show RETRACE-LM's actual output, the external ledger before/after, the preserved work and any unresolved uncertainty. Let a judge toggle whether the timed-out operation committed. Then display the Visualize audit, AutoScientist training evidence, held-out metrics and public model links.

**USP:** A portable, compact recovery-policy model trained to adapt to human corrections and ambiguous external effects, evaluated against real simulated state rather than the persuasiveness of its answer. It complements, rather than replaces, deterministic execution safeguards.

## 10. Impact and business model

Initial customers: developers building agentic workflows for procurement, commerce, support and enterprise automation. Potential value: fewer duplicate operations, less wasted work after revisions, clearer human handoffs and auditable completion. Open weights and benchmark provide adoption; potential commercial offerings are managed inference, enterprise-specific adaptation, evaluation and observability. These are business hypotheses, not validated revenue or market demand.

## 11. Solo build plan

- Dec 1–3: Verify eligibility, credits and export; implement two simulated domains, oracle, validator and prompt baselines.
- Dec 4–6: Generate train seeds; apply Adaptive Data/Invent; Visualize and fix data defects.
- Dec 7–9: Run AutoScientist SFT, validate and adjust training data if necessary.
- Dec 10–12: Evaluate frozen final set once model selection is complete; package demo and results.
- Dec 13–15: Publish weights to both platforms, model/data cards and reproducibility scripts; clean-machine load test.
- Dec 16: Submit early; Dec 17 deadline buffer (verify organizer timezone).

If time or credits are limited, cut multilingual expansion and second model experiments before cutting the independent benchmark or open-weight release. The final weights, metrics, UI and dataset are not yet built.

## 12. Evidence and source boundaries

Official sources: [HackCulture announcement, 27 Nov 2026](https://hackculture.io/blog/build-your-own-ai-model-adaptive-intelligence-challenge), [event page](https://hackculture.io/hackathons/adaptive-intelligence-challenge), [Adaptive Data](https://adaptionlabs.ai/adaptive-data), [Invent a Dataset](https://adaptionlabs.ai/invent-a-dataset), [AutoScientist](https://adaptionlabs.ai/auto-scientist), [Expand, 12 Nov 2026](https://adaptionlabs.ai/blog/expand), [Visualize](https://adaptionlabs.ai/blog/visualize), [small model harness research](https://adaptionlabs.ai/blog/a-better-harness-can-unlock-smaller-models), [Hugging Face model cards](https://huggingface.co/docs/hub/main/model-cards), [Kaggle Models](https://www.kaggle.com/docs/models).

The earlier deep-research report recommended PreflightLM, a pre-action safety model. The follow-up prior-art scan found substantial competing work, so this proposal narrows to post-action recovery under revised intent. Both recovery and intent revision have prior art. The specific model/dataset/benchmark combination requires further novelty checking; no public entrant census, current judge list, verified market exclusivity, guaranteed first place or measured model performance is claimed. The earlier report reviewed selected resources; not every URL, social post, or private newsletter inbox was accessed. The suggested model size, domains, dataset counts, metrics targets and schedule are project design decisions, not official requirements. The project name is provisional and has not been checked for trademark availability.
