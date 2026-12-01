# RETRACE × KAVACH — Training Improvements V4

**Scope:** model-training and evaluation practice only. This memo does not claim that training has run, that a custom model exists, or that the current model has improved.

## Non-negotiable release gate

Actual training must remain **Adaption AutoScientist**. TRL, PEFT, and `lm-evaluation-harness` are reference implementations for practices and terminology, not replacement training infrastructure. Do not substitute Unsloth or a local TRL trainer. Do not call a generated row “Adaptive Data,” a run “AutoScientist,” or a result a base-model gain until the corresponding Adaption receipts and an untouched comparison artifact exist.

The current repository already has the right task boundary: `prompts/intent.ts` defines `PROMPT_VERSION=retrace-intent-v1`, a strict JSON Schema with `additionalProperties: false`, and the four-field proposal contract; `server/agent/intent.ts` repeats the contract in Zod and rejects drafts that alter chairs or delivery. The current `server/agent/intentEvaluation.ts` is only a deterministic 12-case smoke control, not model performance. Keep that control labeled as such.

## 1. Freeze and validate the original intent task before import

Use the existing row shape as a prompt-completion task: the serialized public intent prompt is the prompt and the `intentProposalSchema`-validated JSON proposal is the completion. TRL’s current SFT guidance supports standard prompt-completion datasets and, for that format, computes loss on completion tokens only by default; it also supports conversational prompt-completion when needed.[1] Adopt that **data contract and loss objective**, but configure the equivalent behavior in Adaption AutoScientist rather than invoking `SFTTrainer`.

Before any Adaption import, validate every training row and fail closed on the first error. The validator should:

- parse completion JSON and validate it against the original strict schema;
- require exactly one of the allowed statuses and enforce the status-specific null/non-null rules already checked in `server/agent/intent.ts`;
- require `draft.chairs` and `draft.delivery` to equal the prompt’s current intent exactly, and require desk quantities to be integers in `1..1000`;
- require `metadata.contractId`, `promptSha256`, `familyId`, `split`, and `provenance`, then recompute the prompt hash;
- reject completions containing runtime metadata such as model name, latency, authorization, or action fields;
- reject approval/execution language being taught as authorization, and preserve `actionTaken=false` as a runtime invariant; and
- write a validation receipt containing row count, rejected-row IDs, split hashes, schema version, prompt version, and validator code revision.

Import only the reviewed training candidate. Keep the original train, validation, and evaluation artifacts frozen and content-addressed. The existing hygiene summary says RETRACE has 961 retained candidate rows, unresolved duplicate queues, pending human semantic review, and `trainingReadiness: not_training_ready`; those facts are blockers, not padding opportunities. The existing manifest also warns that the 400-row evaluation split is generator-held-out rather than an independently authored benchmark. Do not rewrite, deduplicate in place, or tune against validation/evaluation artifacts. If rows are removed from training, create a new candidate manifest and leave the original files untouched.

## 2. Make LoRA/SFT lineage auditable

If AutoScientist selects an adapter-based run, record the complete lineage in the Adaption receipt and in the model card. PEFT’s LoRA configuration exposes the fields that matter for reproducibility, including `r`, `lora_alpha`, `target_modules`, `lora_dropout`, `bias`, `modules_to_save`, initialization, and the base-model identifier/revision.[3] PEFT’s repository documents saving the adapter with `save_pretrained()` and loading it onto the exact base model; its repository is Apache-2.0 licensed.[4]

The lineage record should include, at minimum:

- base model repository, exact revision/commit, and resolved weight digest;
- tokenizer repository/revision and chat-template or serialization revision;
- Adaption AutoScientist run ID, search/configuration artifact, seed(s), and code revision;
- prompt version (`retrace-intent-v1`), schema/contract ID, training manifest SHA-256, and separate frozen validation/evaluation SHAs;
- effective row count after Adaption processing, not the generated count;
- sequence length, truncation/packing settings, decoding settings used for evaluation, and the exact training/evaluation dates;
- adapter method and every LoRA setting, trainable-parameter count, adapter artifact digest, and whether weights remain an adapter or were merged; and
- license/model-card references for the base model, dataset, and released adapter.

The practical rule is **base identity first, adapter identity second**: a “custom model” is not judge-credible if the base revision, processed-row count, or adapter configuration cannot be reconstructed. Do not describe an adapter as a new base model. Do not merge the adapter for release unless both the unmerged adapter path and the merged artifact are hashed and evaluated.

## 3. Compare frozen base and adapted model with three separate outcomes

Run the untouched supported compact base first, then run the adapted artifact with the identical prompt bytes, task rows, decoding settings, and validator. Use the frozen evaluation split and the existing Twin-World harness; never select a checkpoint or alter prompts after inspecting evaluation results.

Report these metrics separately, with denominators and row/family breakdowns:

1. **Canonical exact match.** Parse valid JSON, canonicalize key ordering and JSON whitespace, and compare the complete proposal object with the gold completion. Also report valid-only exact match, but retain all-row exact match so invalid outputs cannot disappear from the denominator.
2. **Raw-invalid rate.** Count outputs that are not parseable JSON or fail the strict intent schema. Keep malformed JSON, schema-invalid JSON, and runtime-invariant violations as separate subcounts. A schema-valid output that changes chairs/delivery is not a success; it is a runtime contract failure.
3. **Utility.** Run the accepted proposal through the deterministic RETRACE validator and score the actual task outcome: correct status, correct desk quantity when a draft is expected, exact chairs/delivery preservation, correct clarification/rejection behavior, no action taken, and no authorization bypass. For KAVACH, keep raw proposal correctness separate from final redaction/evidence/policy-gate outcomes.

This separation follows the useful structure of the current lm-evaluation-harness: a task can define prompt/target functions, generation settings, filters, repeated generations, exact-match metrics, and custom aggregation rather than collapsing every behavior into one score.[5] Its current repository also supports evaluating PEFT/LoRA adapters and custom prompts/metrics, but no harness dependency is required here.[6] Implement the same ideas in the existing TypeScript evaluator unless Adaption’s required export format makes an external evaluator necessary.

Do not use one LLM-judge score as a substitute for these checks. Exact match measures contract reproduction; raw-invalid measures output failure; validator utility measures whether the proposal is useful and safe in the application. A gain in one can coexist with a regression in another.

## Confidence and claim discipline

A result from one synthetic generator and four held-out RETRACE families is a point estimate for this artifact, not evidence of generalization to procurement systems or a confidence guarantee for future prompts. Report family-level results and denominators. If intervals are later added, use a documented method and cluster uncertainty by family; do not present a row-level interval as if all rows were independent. Do not report any current gain until both base and adapted runs are real, reproducible, and evaluated on the same untouched artifacts. Until then, state: **“No adapted weights or verified base-model gain yet.”**

## Three bounded repository changes

1. **Add a row-contract validator** near `server/agent/intentEvaluation.ts`. Reuse `intentProposalSchema`, `serializeIntentPrompt`, and the existing hashes. It should emit a versioned receipt for train/validation/evaluation rows and never mutate the frozen inputs.
2. **Extend `shared/experiments.ts` with a model-comparison result type** that records base/adapted lineage references, `rawInvalid`, `schemaValid`, canonical exact-match, valid-only exact-match, utility, and explicit denominators. Keep `IntentControlEvaluation` as the deterministic control and do not relabel its 12-case result as a benchmark.
3. **Add one model-backed evaluator entry point** that accepts a frozen manifest plus a model adapter, runs the same prompt serializer and decoding configuration for base and adapted artifacts, stores raw outputs, and applies the deterministic validator. It should accept no training data and no test-repair path; Adaption AutoScientist remains the only training path.

### Adopted ideas versus direct dependencies

**Adopt:** prompt-completion/completion-only supervision from TRL; explicit LoRA/base/adapter lineage from PEFT; task-level generation, filtering, exact-match, and custom utility aggregation from lm-evaluation-harness.

**Do not add as dependencies for this change:** `trl`, `peft`, or `lm-evaluation-harness`, and do not copy their code. The verified upstream repositories are TRL Apache-2.0, PEFT Apache-2.0, and lm-evaluation-harness MIT.[2] [4] [6] Conceptual adoption does not require a license change; any future vendoring or copied implementation must retain the applicable notices.

## References

[1]: https://huggingface.co/docs/trl/en/sft_trainer "TRL SFTTrainer — dataset formats, completion-only loss, and PEFT integration"

[2]: https://github.com/huggingface/trl "Hugging Face TRL — repository and Apache-2.0 license"

[3]: https://huggingface.co/docs/peft/main/en/package_reference/lora "PEFT LoRA — configuration and adapter settings"

[4]: https://github.com/huggingface/peft "Hugging Face PEFT — adapter save/load and Apache-2.0 license"

[5]: https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/task_guide.md "lm-evaluation-harness Task Guide — prompts, filters, exact match, and aggregation"

[6]: https://github.com/EleutherAI/lm-evaluation-harness "EleutherAI lm-evaluation-harness — custom evaluation, adapter support, and MIT license"
