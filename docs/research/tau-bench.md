# τ-bench — state-based agent evaluation, reliability, and policy adherence

## Finding

The original **τ-bench** is a 2024 benchmark for tool-agent-user interaction. An agent receives domain policy text, interacts with API tools over hidden database state, and converses with an LM-simulated user. Its core evaluation compares the terminal database state with a task-specific ground-truth outcome, rather than requiring one exact conversation trace. The paper explicitly frames each task as a partially observable environment: database contents are hidden, API transitions are deterministic, and user transitions are stochastic. [1]

This is a strong conceptual match for RETRACE’s hidden committed/absent procurement outcomes, deterministic execution validator, human approval boundary, and Twin-World Lab. It is not a drop-in benchmark for RETRACE or KAVACH: τ-bench was designed around retail and airline customer-service tasks, and its repository now warns that those task versions are outdated. [2]

## Verified capabilities

- **State-based success.** A task contains a hidden user instruction plus annotated ground-truth write actions and optional required outputs. At episode end, the reward is based on whether the resulting database state matches the unique expected state, plus whether required response outputs appear. This allows different conversational paths to receive the same score when they produce the same valid state. [1]
- **Deterministic environment transitions.** The paper describes database/API transitions as deterministic Python functions, while the simulated user transition is stochastic. The agent can only access hidden database state through API observations and actions. [1]
- **Policy-aware interaction, but not complete policy proof.** Each domain supplies a policy document describing procedures and restrictions. Some rules are enforced by API checks, while others are left for the model to infer and apply from policy text. [1]
- **Repeated-trial reliability.** τ-bench introduces `pass^k`, the probability that all `k` independent trials for a task succeed, averaged over tasks. With `n` runs and `c` successes for a task, its unbiased estimate is `C(c,k) / C(n,k)`; `pass^1` is ordinary mean task reward. [1]
- **Runnable repeated trials.** The reference runner exposes `--num-trials`, repeats each selected task in isolated environments, records a trial index, and computes `pass^k` from per-task success counts. The implementation uses the same task IDs across trials, so reliability is measured per underlying case rather than across unrelated examples. [3]
- **Failure analysis hooks.** The repository includes an optional LLM-based error identifier that labels fault ownership and categories such as partially completed goals, wrong tools, wrong arguments, and unintended actions. The README warns that these labels may be inaccurate, so they are diagnostics rather than ground-truth scores. [2]

## What this means for RETRACE × KAVACH

The most useful reusable pattern is **terminal-state scoring under controlled stochasticity**. For RETRACE, the terminal state should include the exact operation, revised desks quantity, preserved chairs/delivery fields, current proposal/version, approval status, and execution result. For KAVACH, the terminal state should include redaction outcome, final policy/evidence gate, and the explicit absence of any financial action. This is an adaptation of the state-based idea, not a reuse of τ-bench’s domain data.

τ-bench also gives a precise vocabulary for reliability: a one-off success rate can hide a fragile agent. A repeated-trial score should group runs by the same semantic case and ask whether all sampled attempts satisfy the contract. In RETRACE’s setting, a case can be evaluated under both hidden worlds. The public prompt must remain byte-identical, while the hidden committed/absent outcome is changed only by the test harness. The first proposal-reuse experiment should remain a separate diagnostic because it measures continuation safety when the proposal is held fixed; it should not be conflated with fresh-proposal reliability.

Policy adherence requires extra care. τ-bench’s paper itself states that a reward of 1 can be necessary but not sufficient for success: an agent might perform a return without explicit user confirmation and still pass the rule-based state/output check. The paper identifies this as a limitation and suggests adding more systematic policy checks or additional metrics. [1] This is directly relevant to RETRACE’s runtime-blocked exact operation/quantity/current-version approval and KAVACH’s separation of raw proposal from final policy/evidence gate.

## Recommended bounded improvement

Add a **paired hidden-world `pass^k` reliability report with an independent policy-gate score** to the existing Twin-World Lab. Keep the current app and prompts unchanged except for the evaluation plumbing:

1. For each semantic case, run `k` fresh proposal attempts with the same public prompt and controlled seed/configuration. For each attempt, evaluate both hidden worlds using the existing deterministic continuation/validator.
2. Record per-world terminal-state success, exact operation/quantity/version match, approval-boundary compliance, and whether any forbidden side effect occurred. For KAVACH, record redaction correctness and policy/evidence-gate correctness separately.
3. Report `pass^1`, `pass^2`, and `pass^k` by case family and domain, plus the paired-world rate: the fraction of trials that are correct in **both** hidden worlds. Keep the existing one-proposal-reused result as a separate “continuation robustness” metric.
4. Publish failure counts by invariant, not only a scalar. At minimum: wrong hidden-world inference, wrong quantity, stale version, missing approval, unauthorized next-attempt action, PII leakage, and financial-action attempt.

This is bounded because it requires a score schema, a deterministic aggregation function, and a Control Room view; it does not require importing τ-bench tasks, adding a customer-service simulator, or paying for external inference. It is high-value because it measures the exact risk RETRACE is designed around: the agent should make a safe, policy-compliant decision even when public evidence is identical but hidden state differs. It also creates an honest base-vs-improved comparison for a future Adaptive Data experiment: compare the current proposal/validator pipeline against one explicitly trained or prompted to preserve approval and hidden-world invariants, using the same frozen cases and repeated trials.

Do not call this τ-bench or claim replication. Name it a **RETRACE paired-world reliability evaluation inspired by τ-bench’s state-based and `pass^k` ideas**. Keep the procurement and fraud cases original, and do not copy τ-bench task wording, fixtures, trajectories, or code.

## Direct reuse, inspiration, and limits

**Direct reuse:** none recommended. The app does not need τ-bench’s Python runner, customer-service task data, LM user simulator, or historical trajectories.

**Inspiration:** terminal-state comparison, fixed semantic case identity across trials, `pass^k` aggregation, and separate failure diagnostics. These patterns are general evaluation ideas and fit the existing TypeScript/Express validator and Twin-World Lab.

**Limits:** τ-bench’s binary reward does not fully prove policy adherence; its own paper gives the missing-confirmation counterexample. Its user simulator is stochastic and can introduce prompt ambiguity or reasoning errors, and its original tasks are explicitly marked outdated by the repository. Therefore, RETRACE should use deterministic hidden-world fixtures and explicit policy-gate invariants, rather than treating τ-bench’s score as a complete safety metric. [1] [2]

## License

The original repository’s actual `LICENSE` file is the **MIT License**, copyright Sierra 2024. It permits use, copying, modification, and distribution, provided the copyright and license notices remain in copies or substantial portions. It is provided without warranty and disclaims liability. [4] No τ-bench code or task material is needed for the recommended improvement; if any repository material is later reused, preserve the notice and re-check any separately licensed dependencies or assets.

## References

[1]: https://arxiv.org/abs/2406.12045 "τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains"
[2]: https://github.com/sierra-research/tau-bench "sierra-research/tau-bench repository README"
[3]: https://raw.githubusercontent.com/sierra-research/tau-bench/main/tau_bench/run.py "τ-bench repeated-trial runner and pass^k implementation"
[4]: https://raw.githubusercontent.com/sierra-research/tau-bench/main/LICENSE "τ-bench MIT License text"
