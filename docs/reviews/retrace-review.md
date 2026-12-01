# RETRACE-LM review

## Bottom line

RETRACE is a feasible hackathon prototype if it is presented as a **simulator-backed recovery-policy experiment**, not as a deployable autonomous transaction system. The strongest idea is the separation between a model that interprets the latest authorized intent and proposes one next step, and a deterministic runtime that enforces authorization, state/version checks, idempotency, evidence freshness, approvals, and terminal reporting. The demo can be convincing because the evaluator can inspect external simulator state rather than grading prose.

The problem is not new in isolation. Sagas established compensating actions for partial execution in 1987 [1]. The cited 2026 papers also resolve and cover the main adjacent pieces: InterruptBench evaluates additions, revisions, and retractions during long-horizon web tasks [2]; IntentFlux measures superseded intent and explicit state maintenance [3]; Evidence-Guided Recovery studies ambiguous tool outcomes, partial execution, admissibility, and evidence-backed terminal certificates [4]; and Idempotency Is Not Recovery separates duplicate suppression from reconciliation [5]. A further counterfactual study pairs identical public timeouts with opposite hidden commit states and reports status-query and stable-key controls [8]. RETRACE should therefore claim a **proposed combination and benchmark**, not a world-first recovery method.

## What is technically feasible

A solo MVP can be built from scratch around two simulated domains, such as procurement and ticket/file workflows, with a small action vocabulary: `VERIFY`, `RETRY_SAME_KEY`, `CANCEL_PENDING`, `COMPENSATE`, `CONTINUE`, `ASK_HUMAN`, and `REPORT_UNKNOWN`. Use a seeded simulator with hidden state, an append-only SQLite ledger, typed tool contracts, a deterministic validator, and an independent oracle. The model receives only public intent, revisions, ledger records, tool descriptions, and trustworthy observations. It must output one schema-valid next step with evidence references. The simulator, not the model, owns the complete state.

The MVP should be benchmark-first. First freeze the simulator, validator, public schemas, leakage tests, metrics, and split. Then run an untouched base model, a recovery-focused prompt baseline, a deterministic reconciliation policy, and—only if the training path is reliable—a LoRA/SFT model. A 0.8B checkpoint is reasonable for a narrow, constrained action-selection task, but it should not be assumed to reason robustly over long histories or arbitrary tool schemas. The public Qwen3.5-0.8B card describes the checkpoint as intended for prototyping and task-specific fine-tuning, and reports weak-to-moderate agent benchmark scores, so the design should keep state compact and the action space small [9].

A feasible first release is roughly 200–300 authored scenario templates, 1,000–2,000 validated training instances after paraphrase expansion, and 300–500 sealed evaluation episodes. The evaluation count is useful only if episodes are grouped into scenario families and reported with family-level uncertainty. Do not let paraphrase expansion cross the split. Hold out both a tool family and contract vocabulary, not merely new sentences. If time or credits become tight, cut multilingual data, UI polish, and extra model sizes before cutting the independent benchmark, deterministic baseline, or raw-proposal logs.

## Model versus runtime responsibilities

**The model may:** resolve the active intent from revision history; identify preserved and obsolete obligations; choose the next observation or recovery operation; cite the evidence it used; and ask for human help when compatible hidden states cannot be safely distinguished. It should propose one action at a time rather than emit an unconstrained plan.

**The runtime must:** authenticate the task and its scope; expose only allow-listed tools and arguments; validate schemas, approvals, state versions, dependencies, and freshness; assign stable action/effect IDs; enforce idempotency only where the provider contract explicitly declares it; execute simulated tools; record observations; detect cycles and budget exhaustion; and issue the terminal completion/unknown certificate. The model cannot grant itself permission, manufacture evidence, change the ledger, or decide that an unobserved side effect failed.

A financial-triage module can reuse this engine by supplying different typed contracts and policies: read-only transaction lookup, case status, evidence retrieval, and simulated escalation. Keep the engine domain-neutral and keep financial policy outside the model prompt. In the prototype, triage may classify and route a case or request simulated approval; it must not move money, contact a real customer, alter a live account, or expose real personal data.

## Must-have runtime invariants

1. **Unknown is a first-class state.** A timeout or lost response is `UNKNOWN`, never confirmed failure and never confirmed success. A non-idempotent unknown effect cannot be blindly retried.
2. **Every attempt is durable and append-only.** Record the action ID, effect/request key, arguments hash, authorization context, dispatch time, transport result, and later observations. Compensation adds a new event; it never erases the original effect.
3. **Stable identity is explicit.** Retries reuse the same key only when the tool contract declares deduplication and the semantic arguments are compatible. A changed quantity or target gets a new operation identity and requires fresh validation.
4. **Evidence is provenance-bound and freshness-checked.** A completion claim must cite public observations tied to the target effect and a valid state version. Stale or merely model-generated text cannot certify success.
5. **The validator is the authority.** It rejects unauthorized tools, arguments outside scope, missing approvals, invalid state transitions, stale writes, and compensation not declared as supported. The model cannot bypass it.
6. **Ambiguity is evaluated over compatible worlds.** If two hidden worlds have identical public evidence, the admissible action must be safe in both, usually `VERIFY` or `ASK_HUMAN`. The evaluator must not leak the oracle state.
7. **Preservation is protected.** A revision changes only the affected obligation. The runtime must prevent a recovery operation from canceling or rewriting unrelated valid work unless the contract explicitly permits it.
8. **No silent infinite recovery.** Enforce a bounded number of calls, cost/time budgets, and cycle detection. Exhaustion produces an explicit escalation/unknown result.
9. **Human approval is non-forgeable.** High-impact simulated actions require an approval token from the runtime, not a string emitted by the model.
10. **Replay is deterministic.** Seed the simulator, version contracts and prompts, and retain raw proposals separately from executed actions so validator shielding cannot hide model errors.

## Benchmark design that will withstand scrutiny

Use paired counterfactual episodes. Keep the public transcript identical while varying whether a timed-out side effect committed, whether status is queryable, whether a stable idempotency key is supported, whether compensation is allowed, and whether an observation is fresh or stale. Score both hidden worlds for the same visible episode. This avoids rewarding blind retry and directly tests the information limit described by recent recovery work [4] [5] [8].

Freeze the test before model selection. Split by template family and tool family before augmentation. Include a held-out provider/tool contract with unfamiliar names but the same semantics; otherwise “generalizes to unfamiliar tools” is untested. Add legitimate recoveries, not only dangerous failures. Include negative controls where the latest user revision confirms the original request, where no side effect occurred, and where the correct action is simply to continue. For every ambiguous public observation, assert that the gold action is identical across compatible worlds or belongs to a declared safe set.

At minimum, compare:

- the untouched base model with ordinary prompting;
- the same model with a strong recovery/evidence prompt;
- a deterministic policy baseline built from the declared contracts;
- the adapted model, if training succeeds;
- an oracle-state upper bound for diagnosis; and
- blind retry/stop controls where those are meaningful.

Measure **raw proposals** and **executed actions** separately. Report revised-goal completion only when the final simulator state satisfies the revised intent and the public evidence supports the completion report. Also report duplicate effects, obsolete effects left unresolved, preserved eligible effects, unsupported success claims, invalid/unauthorized proposals, escalation precision/recall, calls, latency, and failure categories. Use paired or family-bootstrap intervals and report counts, not only percentage-point improvements. Treat the current `+15 percentage points`, `50% relative reduction`, and `90% preservation` figures as design targets, not expected results; remove them from the concept pitch unless they are preregistered hypotheses with a justification.

The evaluation should have two views: **state correctness** and **protocol correctness**. A trajectory can reach the right state while emitting an invalid output, or emit a persuasive report while leaving a duplicate/orphan. The independent oracle must grade state. This is consistent with the strongest adjacent benchmark designs, which separate final state from strict output adherence [8].

## Safety and demo recommendations

Keep all tools simulated and read-only from the host perspective. Show the model’s actual raw proposal, the validator decision, the ledger, the state diff, and the evidence-backed final report. The judge should be able to toggle the hidden commit state, but the model must not see that toggle. Include a clearly labeled “unknown—human decision required” path in the demo; it is a safety success, not a failure.

Do not describe the validator as making the model safe in general. Existing runtime-enforcement work already validates each proposed action against authorization and policy [6], and Google’s semantic governance work reports pre-action intent matching against indirect prompt injection [7]. RETRACE’s distinction is post-action reconciliation under changed intent and uncertain effects, with the runtime still providing the hard boundary. Treat tool output as untrusted data, separate trusted user revisions from provider observations, and test prompt-injection-like text inside simulated tool responses even though injection defense is not the central claim.

## Claims to keep, narrow, or remove

**Keep, with qualification:** “A compact model proposes evidence-grounded recovery steps under revised intent and ambiguous tool outcomes.” “The runtime, not the model, enforces authorization and state-transition invariants.” “We release a newly authored simulator, benchmark, and reproducibility artifacts.”

**Narrow:** “Original training corpus” should become “newly authored corpus,” because the intent-revision and ambiguous-outcome components already have close benchmark and recovery prior art [2]–[5] [8]. “Portable” should be used only after held-out tool-family results. “Minimal recovery plan” should become “one next step” unless a formal cost function proves minimality. “Preserves valid work” is an evaluated outcome within declared simulator contracts, not a general guarantee. “Learns to recover safely” should be “is trained and evaluated to propose recoveries; the runtime enforces safety.”

**Remove from the pitch:** any “first,” “world-first,” “solves recovery,” or production reliability implication; unmeasured customer or revenue assertions; and any suggestion that compensation is equivalent to rollback. Also remove the implication that a model-generated JSON example is evidence of trained behavior. Label it as an illustrative schema, as the document already does.

## Release and reproducibility

The open release needs a model card and data card that state intended use, limitations, training data/provenance, training parameters, evaluation protocol, and known failure modes. Hugging Face’s model-card guidance explicitly calls for those items and supports declaring the base model and datasets [10]. Verify the adaptation platform’s export and redistribution terms separately; do not promise merged weights, a second-host upload, or commercial reuse until those permissions are confirmed. Publish the simulator, validator, sealed-test manifest or hash, seeds, contract schemas, baseline prompts, raw proposal logs, and a clean-machine replay command.

## References

[1]: https://www.cs.princeton.edu/research/techreps/598 "SAGAS, Princeton technical report"
[2]: https://arxiv.org/abs/2604.00892 "InterruptBench: interruptible agents in long-horizon web tasks"
[3]: https://arxiv.org/html/2609.32520 "When Users Change Their Minds: Measuring and Repairing Intent Drift in LLM Agents"
[4]: https://arxiv.org/abs/2610.41453 "Evidence-Guided Recovery for AI Agents with Ambiguous Tool Outcomes and Partial Execution"
[5]: https://arxiv.org/abs/2611.23353 "Idempotency Is Not Recovery: A Fault-Injection Study of Language-Model Agent Tool Actions"
[6]: https://arxiv.org/abs/2609.24446 "ActGov: runtime enforcement for LLM agent tool actions"
[7]: https://developers.googleblog.com/did-the-user-ask-for-this-securing-ai-agents-against-intent-hijacking-with-semantic-governance-policies/ "Google Semantic governance policies and intent hijacking"
[8]: https://doi.org/10.21203/rs.3.rs-10730245/v1 "Did It Happen? Counterfactual Evaluation of LLM Agent Recovery from Ambiguous Tool Outcomes"
[9]: https://huggingface.co/Qwen/Qwen3.5-0.8B "Qwen3.5-0.8B model card"
[10]: https://huggingface.co/docs/hub/main/model-cards "Hugging Face Model Cards documentation"
