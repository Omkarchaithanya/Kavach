# DSPy: typed modular agent programs, metric-driven improvement, and leakage controls

## Finding

DSPy is a Python framework for programming language-model systems as typed, composable modules rather than hand-editing prompt strings. Its strongest fit for RETRACE × KAVACH is an **offline optimization/evaluation harness for the Intent Compiler**, not a replacement for the existing React/TypeScript/Express runtime. DSPy can hold a stable typed contract while searching instructions and demonstrations against a pre-declared metric. It cannot by itself prevent duplicate-family leakage or guarantee that a test set remains untouched; those controls must be designed around the optimizer.

## Verified capabilities

- **Typed contracts.** A DSPy Signature is a declarative contract for input fields, output fields, and task instructions. The current implementation is backed by Pydantic: fields support type validation, JSON-schema generation, and adapter-level coercion. String and class-based signatures become the same Signature type. [1]
- **Modular composition.** A Signature carries the task contract while modules such as `Predict`, `ChainOfThought`, and `ReAct` supply call-time behavior. The same Signature can be handed to different modules, so module variants can be compared without changing the field interface. Signatures are copied on mutation, which avoids candidate programs clobbering one another during optimization. [1]
- **Metric-driven compilation.** DSPy optimizers accept a program, a metric, and training examples. They can synthesize few-shot demonstrations, rewrite natural-language instructions, or fine-tune LM weights, depending on the optimizer. MIPROv2 searches instructions and demonstrations; GEPA reflects on trajectories and optional textual feedback; BootstrapFinetune is the weight-update path. Optimizers select candidates by the supplied score rather than by an implicit “looks good” criterion. [2]
- **Structured metric and evaluation interfaces.** A metric may return a Boolean, a float, or `dspy.Prediction(score, feedback)`. `Evaluate` aggregates the score over a devset, while GEPA can consume feedback and traces during optimization. DSPy’s `trace` argument permits a metric to use one signal for optimization and a continuous signal for evaluation. [3]
- **Persistence and auditability.** The official optimizer documentation says a compiled program can be saved as plain-text JSON containing generated parameters and steps, then loaded later. This makes a frozen candidate/version suitable for a reproducible challenge artifact, subject to recording the DSPy version, model identifier, metric, data manifest, and random seeds. [2]

## What this means for RETRACE × KAVACH

The direct reusable pattern is a typed, modular **proposal stage** followed by deterministic policy/execution gates. For RETRACE, an Intent Compiler signature could expose fields equivalent to `request_text -> desks_only_draft`, with the output represented by a strict schema for operation, quantity, and current-version reference. A separate deterministic validator must still enforce the already-established invariants: desks-only revision, preserved chairs and delivery, exact operation/quantity/version approval, next-attempt-only execution, and no execution without human approval. DSPy’s output coercion or schema support is not a substitute for that validator.

For KAVACH, the same separation applies to `redacted_case -> raw_triage_proposal -> final_policy_evidence`. The raw proposal should remain distinct from the final evidence/policy gate, and the system must continue to prohibit financial actions. This is a design mapping from DSPy’s typed signatures and modules to the app; DSPy does not provide these domain policies automatically.

## Leakage prevention: supported primitive versus required policy

DSPy supports the mechanics needed for a clean protocol: optimizers consume a training set, `Evaluate` consumes a devset, and the documented examples construct train/validation/test partitions before evaluation. [2] [3] However, the library does **not** establish that duplicate rows, near-duplicate families, or prompt variants are grouped into one split, and it does not make a final test set immutable. Treating split hygiene as automatic would be an unsupported inference.

For the existing 2,000-row-per-domain corpus, retain the stated 1,200/400/400 train/validation/test counts but assign by **family before row-level expansion**. Because duplicate queues are known, canonicalize or hash the queue/family template and keep every variant from one family in only one split. Keep hidden committed/absent outcomes and KAVACH policy/evidence labels out of the public prompt and out of optimizer traces unless they belong to the training partition. Never use test failures to rewrite the metric, instructions, demonstrations, or schema.

The Twin-World Lab is especially useful as a leakage check: use the same byte-identical public prompt in both worlds, change only the hidden outcome, reuse one first proposal, and score deterministic continuations separately. The optimized artifact should be frozen before the paired run. Report family-level macro scores in addition to row-level scores so duplicate queues cannot make apparent gains look larger than they are. These are RETRACE × KAVACH controls and measurement inferences, not DSPy features.

## One bounded, high-value improvement

Build an **offline DSPy Intent-Compiler optimizer/evaluator**, while keeping the production TypeScript app and deterministic validator unchanged:

1. Define one typed Signature for natural-language desks-only intent extraction. Keep the output names and types stable; place behavioral instructions in the Signature docstring because DSPy instruction optimizers rewrite that text while leaving field names/descriptions structurally stable. [1]
2. Compile only on the family-grouped 1,200-row training split. Start with a deterministic metric that scores independently checkable properties: schema validity; exact operation/quantity/current-version agreement; preservation of chairs/delivery; and explicit abstention or confirmation when the request is underspecified. A metric may return a float for aggregate quality and `Prediction(score, feedback)` when reflective optimization is later justified. [3]
3. Select candidates on the separate 400-row validation split. For a bounded no-weight-update experiment, use an instruction/few-shot optimizer rather than BootstrapFinetune; do not claim a base-model gain from prompt compilation. If inference budget is unavailable, implement the harness and freeze the baseline protocol without running optimization.
4. Freeze the best candidate, export its generated prompt/demonstration artifact and manifest, then run the untouched 400-row test split once. Run the Twin-World paired test with the exact same public prompt bytes and a reused first proposal. Compare the frozen candidate with the unoptimized baseline and report absolute deltas, per-domain scores, family-macro scores, schema-invalid rate, forbidden-field mutation rate, and Twin-World consistency. A result is a real improvement only if the test gain survives these leakage controls and does not increase unsafe validator bypasses.
5. Integrate only the frozen instruction/schema artifact into the existing Intent Compiler after review. Do not put a Python DSPy optimizer or an LLM judge on the runtime path; deterministic execution and human approval remain authoritative.

This is measurable and narrow: it improves one agent capability, makes the optimization target explicit, and preserves the app’s safety boundary. It is not an assertion that DSPy itself provides an Adaptive Data/base-model gain, an AutoScientist workflow, or open-weight release. Those challenge requirements remain separate and currently unfulfilled in the supplied project state.

## License and reuse boundary

DSPy’s repository `LICENSE` is the MIT License, copyright © 2023 Stanford Future Data Systems. MIT permits use, copying, modification, publication, distribution, sublicensing, and sale, provided the copyright and permission notice are included in copies or substantial portions; it includes the standard “AS IS” warranty disclaimer. [4]

Direct reuse of the DSPy package or small implementation components is therefore license-compatible if the notice is preserved and dependency/license records are maintained. The recommendation here is primarily **inspiration and an offline tool boundary**, not copied benchmark tasks or copied application code. Do not present DSPy’s examples, HotPotQA/haiku tasks, or reported informal gains as RETRACE × KAVACH evidence. Any copied source would need its own attribution and review; no DSPy source or application source was copied in this report.

## Avoid or limit

- Do not optimize on the 400-row test split, use test labels as GEPA feedback, or repeatedly inspect test failures while changing prompts.
- Do not allow duplicate queues or family variants to cross splits; DSPy does not enforce this for you.
- Do not make an LLM judge the execution authority. Use deterministic schema/policy/ledger validators for safety-critical checks; use an LLM judge only as an optional, separately audited metric signal.
- Do not claim fine-tuning, Adaptive Data, AutoScientist, open weights, or a global base gain until an actual permitted training run and locked held-out evaluation demonstrate them. The current project has no adapted weights/base gain and Adaption is read-only.
- Do not add DSPy to the production TypeScript runtime merely to demonstrate the library. The bounded value is offline compilation plus a frozen artifact, with the existing human approval and deterministic execution gates intact.

## References

[1]: https://dspy.ai/current/diving-deeper/signatures-in-depth/ "DSPy Signatures in depth"
[2]: https://github.com/stanfordnlp/dspy/blob/main/docs/docs/learn/optimization/optimizers.md "DSPy Optimizers"
[3]: https://dspy.ai/current/diving-deeper/metrics-and-evaluation/ "DSPy Metrics and evaluation"
[4]: https://raw.githubusercontent.com/stanfordnlp/dspy/main/LICENSE "DSPy MIT License"
