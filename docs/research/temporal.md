# Temporal: durable workflows, idempotency, and compensation versus blind retries

Temporal is relevant to RETRACE as a reliability model and evaluation reference, not as evidence that RETRACE should become a Temporal deployment. The official documentation separates three cases: transient failures that may be retried, permanent failures that need an intervention, and negative business results whose handling is application-specific. Temporal records workflow progress and replays the event history after worker failure; completed activities use recorded results instead of running again. That preserves orchestration progress, but it does not prove that an external side effect did or did not happen when a worker dies at the wrong moment. [1]

## Verified capabilities

- **Durable workflow progress.** A Temporal Workflow Execution records scheduled Activities and their results, timers, and messages in event history. If a worker stops, another worker replays that history to rebuild workflow state and continues from the stopping point. Completed steps are not rerun as ordinary workflow progress. [1]
- **Retries are policy-controlled, not universally correct.** Activities have retry policies, including exponential backoff. Temporal’s guidance says to retry transient or intermittent failures, but to mark permanent failures such as invalid input or business-rule violations non-retryable. A negative result such as “out of stock” is not automatically a failure; workflow code must choose whether to return it, wait, retry, or compensate. [1] [2]
- **At-least-once exposure still matters at the side-effect boundary.** An Activity can complete an external call and then crash before reporting its result to the Temporal Service. The Activity may execute again. Temporal therefore recommends idempotent Activities and a stable idempotency key derived from the Workflow Run ID and Activity ID so the downstream service can suppress a duplicate. [2]
- **Compensation is a Saga, not an atomic rollback.** Temporal’s Saga pattern coordinates local transactions with compensating actions. Compensations run in reverse registration order. The recommended safe ordering is to register a compensation before the forward Activity when partial completion is possible, and to make the compensation idempotent and a no-op when the forward action never occurred. The result is eventual consistency; it is not strong ACID atomicity. [3]
- **Durability does not resolve hidden external state by itself.** The docs describe recovery of Temporal’s recorded workflow history. They still require idempotency keys, authoritative observations, or application-level compensation for uncertain external effects. This is the important distinction for RETRACE: durable orchestration reduces lost progress, while reconciliation determines what actually happened.

## What maps to RETRACE

RETRACE already implements a simulator-level version of the important boundary. Its recovery proposal schema includes `VERIFY`, `RETRY_SAME_KEY`, `COMPENSATE`, `CONTINUE`, `ASK_HUMAN`, and `REPORT_UNKNOWN`. The validator checks the current state version, exact tool/operation pairing, semantic request key, evidence freshness, approval scope, and hidden simulator outcome. It also keeps chairs and delivery preserved while changing the desk effect. This is **our implementation and inference**, not a claim that the app uses Temporal.

The strongest direct correspondence is:

1. A timeout with an unknown external result must not be treated as an ordinary retryable error.
2. A stable-key retry is safe only under an explicit idempotency contract and only for the unchanged original quantity.
3. A revised quantity is a new intent. It must not reuse the old key or silently replay the old side effect.
4. A confirmed prior effect can be amended only when the simulator declares an amendment capability; that is a compensation-like business transition, not a generic retry.
5. Where public evidence is compatible with both hidden worlds, `VERIFY` or human escalation is the honest action. A persuasive completion claim is not evidence.

These correspondences are an application-specific mapping of Temporal’s documented patterns. They are not a claim that RETRACE is a Temporal Workflow or that the simulator reproduces Temporal Service semantics.

## One bounded improvement to build and measure

Add a **Temporal-policy ablation trace** to the existing Twin-World Lab and evaluator, using the current operation vocabulary and deterministic validator rather than adding a Temporal server. The trace should record, for every attempted step:

- failure disposition visible to the policy: transient/intermittent, permanent/structural, or negative business result;
- whether the next action reused the exact semantic key, changed the key because intent changed, or attempted an unsafe blind retry;
- whether a compensation was eligible, pre-registered, executed in LIFO order, and safe when the forward action may have partially completed;
- whether the policy verified, escalated, or reported unknown when the two hidden worlds remained indistinguishable;
- final state correctness and protocol correctness separately.

Run this on the already-supported byte-identical paired worlds. Compare the existing safe policy against an explicitly labeled blind-retry baseline under the same public prompt and revised quantity. Keep the baseline offline or validator-blocked: it must never be allowed to mutate a real system. Report counts and rates for duplicate effects, unsafe retry proposals, evidence-certified completion, revised-goal completion, preserved chairs/delivery, compensation success, and human/unknown escalation. Also report paired-world proposal invariance before the first legitimate observation.

This is bounded because it reuses `RecoveryState`, `Proposal`, `LedgerEvent`, the existing operation enum, state-version checks, and the existing `metrics`/evaluation path. It is high value because it makes the central claim falsifiable: blind retries can look successful in one hidden world while duplicating or corrupting work in the other, whereas stable keys, authoritative verification, and compensation should improve safety without being credited for facts unavailable to the model. A later adaptation can train on these policy traces, but the report must keep deterministic runtime safety separate from any future base-model gain.

**Suggested acceptance metrics:** zero unsafe external mutations through the validator; lower duplicate-effect rate than the blind-retry baseline; no decrease in eligible unrelated-effect preservation; higher paired-world consistency before observation; and explicit accounting of unresolved cases rather than counting escalation as failure. Use confidence intervals or paired counts when the held-out family set is expanded. Do not present any target percentage as achieved until a held-out run produces it.

## Direct reuse versus inspiration

- **Direct reuse is optional, not recommended for the current hackathon scope.** The official Temporal TypeScript SDK is a framework for authoring TypeScript/JavaScript Workflows and Activities, but using it would introduce a Temporal Service and worker runtime. RETRACE currently has an in-memory simulator and a deterministic validator, so a platform migration would add infrastructure without improving the core hidden-world evaluation. [4]
- **If direct SDK reuse is later chosen,** the SDK repository’s actual `LICENSE` text is MIT. It permits use, copying, modification, distribution, sublicensing, and sale provided the copyright and permission notice are retained; it also includes the standard warranty disclaimer. Preserve the notice for any redistributed SDK source or substantial copied portions. [4]
- **For this submission, use inspiration rather than copied implementation.** Reuse the documented ideas—event-history durability as a conceptual model, explicit retryability, stable idempotency keys, and LIFO idempotent compensation—but implement RETRACE’s own typed contracts, simulator, prompts, paired cases, and metrics. Do not copy Temporal sample code, benchmark tasks, or claim Temporal semantics that are not actually deployed.

## Avoid or limit

Do not call every timeout retryable. Temporal’s own guidance distinguishes transient failures from permanent failures and negative results. Do not infer that durable replay means an external order is absent or present. Do not use `maximumAttempts=1` as a substitute for idempotency: the official retry guidance notes that disabling retries can lose a successful external call whose result was not recorded. Do not present compensation as an undo that is instantaneous or atomic; it is an additional side effect that can fail and requires its own retry/idempotency policy. [1] [2] [3]

Do not add Temporal as a decorative dependency or claim “durable workflows” in the challenge narrative unless a real Temporal Service, worker, and workflow history are part of the measured system. The honest current claim is narrower: RETRACE is a deterministic, evidence-gated simulator that applies Temporal-inspired distinctions between retry, verification, stable-key idempotency, compensation, and human escalation.

## References

[1]: https://docs.temporal.io/durable-execution "What is Durable Execution?"
[2]: https://docs.temporal.io/best-practices/error-handling "Error handling"
[3]: https://docs.temporal.io/design-patterns/saga-pattern "Saga Pattern"
[4]: https://raw.githubusercontent.com/temporalio/sdk-typescript/main/LICENSE "Temporal TypeScript SDK MIT License"
