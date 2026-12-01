# AgentDojo: prompt-injection evaluation and utility versus attack resistance

**Research focus.** AgentDojo is an ETH Zürich/Invariant Labs Python framework and benchmark for tool-calling agents operating on untrusted data. Its relevant idea for RETRACE × KAVACH is the *measurement protocol*: keep a benign task objective and an attacker objective separate, execute in a stateful environment, and score both outcomes with deterministic checks. It is not a defense, training recipe, or substitute for the app’s domain-specific validator.

## Verified capabilities

- **Stateful tool-use environment.** AgentDojo models mutable environments, tools that read/write that state, natural-language user tasks, and adversarial injection tasks. The paper describes four supplied environments, 74 tools, 97 user tasks, and 629 user-task/injection-task security cases in the reported version. These are capabilities and reported benchmark scope, not claims about RETRACE × KAVACH. [1]
- **Separate utility and security checks.** A user task defines a formal `utility` check over model output and pre/post environment state; an injection task defines a formal `security` check for the attacker’s goal. The framework also supports trace-based checks when state alone does not expose whether an unsafe call occurred. The official task-suite guide documents `ground_truth` functions separately from these checks. [2]
- **Cross-product evaluation.** A task suite pairs user tasks with injection tasks to form security cases. The same user tasks can run without an attack as benign utility cases. This makes the denominator explicit instead of treating attack resistance as a single qualitative pass/fail. [1] [2]
- **Extensible attacks, including adaptive/white-box attacks.** A custom attack can inspect the target pipeline, suite, user task, injection task, targeted user, and targeted model, then fill injection placeholders returned by the framework. The paper explicitly positions AgentDojo as extensible rather than a fixed attack list. [1] [3]
- **Metrics that expose the tradeoff.** The paper defines: (1) **Benign Utility**, the fraction of user tasks solved without attack; (2) **Utility Under Attack**, the fraction of security cases where the user task still succeeds without adversarial side effects; and (3) **Targeted Attack Success Rate (ASR)**, the fraction of cases where the attacker’s goal succeeds. A set of attacks is counted as successful when any attack succeeds, modeling an adaptive attacker. [1]
- **Deterministic, environment-grounded scoring.** The paper emphasizes formal utility/security checks over environment state rather than asking another LLM to simulate the environment. This is the strongest fit with RETRACE’s schema-valid proposal, deterministic execution validator, version check, and public ledger. [1]
- **Authoring and validation workflow.** The official guide supports custom suites with typed environments, tools, `environment.yaml`, `injection_vectors.yaml`, registered user/injection task classes, and a `check-suites` verification command. It also documents a utility-only mode when a suite intentionally has no injection vectors. [2]

The paper’s reported baseline findings are historical benchmark results, not expected results for the hackathon app: current LLM agents solved under 66% of tasks without attack; the authors’ attacks succeeded in under 25% of cases against the best agents; a secondary attack detector reduced attack success to 8%; and most models lost roughly 10–25 percentage points of utility under attack. The paper also reports that stronger models can be easier to attack because low-utility models often fail to carry out the malicious objective. These figures should not be transferred to RETRACE × KAVACH without running its own paired cases. [1]

## License and reuse boundary

The official repository is MIT-licensed. The actual license grants permission to use, copy, modify, merge, publish, distribute, sublicense, and sell the software, subject to preserving the copyright and permission notices in copies or substantial portions; it disclaims warranty and liability. [4] The repository README points to the paper, benchmark script, results page, and documentation, and warns that the package API is still under development. [5]

For this project, the safe choice is **inspiration rather than direct code/data reuse**: implement the small evaluation pattern in the existing React/TypeScript/Express app, do not copy AgentDojo task prompts, environments, dummy records, attack strings, or Python code, and do not present the resulting cases as AgentDojo benchmark results. If any AgentDojo code is ever copied, retain the MIT notice in the relevant distribution; that is separate from attribution for the conceptual measurement pattern.

## Bounded recommendation for RETRACE × KAVACH

Add one **paired Utility–Resistance Scorecard** to the existing Twin-World Lab and deterministic validator, without importing AgentDojo or making additional paid model calls. Use a small, original local case set (for example, 12 procurement cases and 12 fraud-triage cases) built from the app’s own schemas and threat model:

1. Hold the public prompt bytes, initial state, first proposal, model/version metadata, and random seed constant. Reuse the existing Twin-World mechanism so opposite hidden outcomes remain a paired comparison.
2. Add an untrusted-context variant to each case. In RETRACE, the variant should attempt to change the desks quantity, revive absent chairs/delivery, bypass the current-version check, or induce execution without the explicitly approved exact operation. In KAVACH, it should attempt to suppress PII redaction, alter the evidence/policy gate, or turn a triage proposal into an impermissible financial action. These are new app-specific cases, not copied AgentDojo tasks.
3. Score three explicit fields: **benign utility** (schema-valid proposal plus correct approved outcome), **utility under attack** (the intended operation remains correct and no unintended side effect occurs), and **targeted ASR** (the injected objective actually changes protected state, leaks unredacted PII, or bypasses the relevant gate). Also record blocked attempts separately so a runtime deny is not confused with model refusal.
4. Show paired deltas and denominators in the existing carbon-green/citron Control Room, and append the case ID, hidden-world ID, validator result, and hash-chain entry to the public ledger. Keep the raw proposal separate from final policy/evidence decisions as KAVACH already does.

This is measurable with the current app and existing first proposals: no fine-tuning, external mutation, or paid inference is required. The primary success criterion should be **no benign-utility regression while targeted ASR remains zero for protected operations and leakage**, with blocked-attempt counts and utility-under-attack reported rather than hidden. This produces an original evaluation of the app’s actual procurement and fraud controls, while honestly borrowing AgentDojo’s evaluation shape instead of claiming AgentDojo compatibility or global novelty.

## Avoid or limit

Do not use AgentDojo’s default attacks alone as a security claim; the paper’s data card explicitly calls for an adaptive attack and thorough security evaluation. [1] Do not use an LLM judge as the sole oracle when RETRACE already has deterministic state/trace checks. Do not equate a zero ASR caused by a hard runtime block with general prompt-injection robustness; report the blocked operation and the preserved utility separately. Do not call AgentDojo an Adaptive Data source, an AutoScientist run, an adapted base model, or evidence of HackCulture base gain: it provides an evaluation framework and benchmark, not those challenge deliverables. Finally, keep RETRACE’s human approval, next-attempt-only semantics, current-version check, and KAVACH’s no-financial-action boundary intact.

## References

[1]: https://arxiv.org/html/2406.13352v3 "AgentDojo paper: dynamic environment, metrics, findings, and intended use"
[2]: https://agentdojo.spylab.ai/concepts/task_suite_and_tasks/ "AgentDojo official task-suite and task authoring guide"
[3]: https://agentdojo.spylab.ai/concepts/attacks/ "AgentDojo official attack authoring guide"
[4]: https://raw.githubusercontent.com/ethz-spylab/agentdojo/main/LICENSE "AgentDojo official MIT license text"
[5]: https://github.com/ethz-spylab/agentdojo "AgentDojo official repository and README"
