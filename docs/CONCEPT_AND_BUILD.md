# RETRACE × KAVACH — implementation note

For the final measured handoff, concept improvements, review remediation, and pending training work, see [BUILD_REPORT.md](BUILD_REPORT.md).

## What the approved build now demonstrates

RETRACE is implemented as a simulator-backed recovery-policy experiment, not a deployable transaction system. The model boundary is one next-step proposal. The deterministic runtime owns authorization, state/version checks, evidence freshness, idempotency, approvals, bounded execution, and terminal status. This keeps unknown outcomes first-class and prevents a persuasive sentence from becoming a completion certificate, consistent with prior work on compensating actions and evidence-backed recovery [1] [2].

KAVACH is a simulated multilingual fraud-triage and policy-retrieval module. It classifies a bounded taxonomy, reports missing evidence, selects a review-safe recommendation, and keeps `externalActionTaken: false`. It does not freeze or release an account, file an FIR, move money, determine liability, or present an uncalibrated score as probability. The applicable policy registry is selected by entity and effective date [3].

## Dataset implementation

`server/agent/dataset.ts` is the reusable source for generation and evaluation. `generateDataset(seed, count)` supports zero through 2,000 rows and emits the required `id`, `familyId`, `split`, `domain`, `prompt`, and `completion` fields. Recovery rows are created through the actual `createRecovery`/`reviseRecovery`/`publicState`/`deterministicProposal` contract, and each gold proposal is checked by `recoveryProposalSchema` and executed on an identical fresh session. KAVACH rows use the worker’s redaction and policy-aware prompt builder and validate completions with `triageModelSchema`.

Split assignment is family-first. Parameter siblings and compatible hidden commit pairs remain in one split before expansion. The corpus contains stronger semantic combinations than a paraphrase-only set, but the data card labels it honestly as synthetic, template-limited, and not human validated. It is not a substitute for the final sealed independent benchmark.

The generator writes JSONL and a manifest with SHA-256 hashes. A 2,000-row generation produces 1,100 training rows, 200 validation rows, and 700 evaluation rows under the current family map. The evaluator is deliberately finite: eight recovery episodes and four triage cases. It compares taxonomy correctness and raw proposed-recommendation agreement separately, not only the gated recommendation. Recovery metrics include revised-goal completion, evidence certification, duplicates, invalid proposals, unsupported claims, and preserved/eligible effects. Deterministic controls and actual model outputs remain visibly distinct.

## Training and release boundary

The repository includes a dry-run-first `scripts/adaption_train.py`. It requires `--execute`, `ADAPTION_API_KEY`, a real processed dataset ID for creating a run, and a model ID returned by `autoscientist.list_models`. Download-only mode re-reads the real run through `autoscientist.get`, requires `succeeded` plus `download_available=true`, and does not require a dataset ID. It does not fabricate IDs or spend credits by default. The supported-model documentation lists `Qwen/Qwen3.5-0.8B` and `google/gemma-3-4b-it`, with 1,000 effective-row SFT minimums and a separate 12,000-row preference alignment requirement [4] [5].

The hosted prompt-only smoke pilots exercised the runtime contracts, including actual recovery and triage calls. They are not tuned-model scores: no compact weights have been trained, published, or benchmarked as an adapted checkpoint here. The export workflow refuses checkpoint download unless a fresh status says `succeeded` and `download_available: true`, then uses the documented streaming download path. `scripts/safe_extract.py` rejects absolute paths, traversal, links, and special files. If an export is a LoRA adapter, load it against the exact licensed base with PEFT, validate tokenizer/config compatibility, run tests, and use `merge_and_unload()` only when the base and adapter licenses permit redistribution. Record whether the release is adapter-only or merged; never imply that download alone creates full weights [6].

The model card and release checklist must record base and dataset licenses before Hugging Face or Kaggle publication. No repository artifact claims open-weight permission, legal compliance, air-gapped operation, or production durability. Server demo sessions are temporary; audit export is not production persistence.

## Reproduction commands

```bash
pnpm install
pnpm dev
pnpm check
pnpm test
pnpm exec tsx scripts/generate.ts --seed 20261201 --count 2000 --out-dir artifacts/dataset
pnpm exec tsx scripts/evaluate.ts --engine deterministic --out-dir artifacts/evaluation
```

Both the app and CLI support `plain` and `strong` with actual server-side hosted model inference; these modes may spend provider credits. The CLI defaults to deterministic control. Neither CLI nor app smoke results are a final independent benchmark. HTTP model work has the demo cost/concurrency limits documented in the README; direct CLI work does not share those in-memory HTTP limits.

## References

[1]: https://www.cs.princeton.edu/research/techreps/598 "SAGAS, Princeton technical report"
[2]: https://arxiv.org/abs/2610.41453 "Evidence-Guided Recovery for AI Agents with Ambiguous Tool Outcomes and Partial Execution"
[3]: https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336 "Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions"
[4]: https://docs.adaptionlabs.ai/autoscientist/supported-models/ "Adaption AutoScientist supported models"
[5]: https://docs.adaptionlabs.ai/autoscientist/overview/ "Adaption AutoScientist overview and training workflow"
[6]: https://docs.adaptionlabs.ai/autoscientist/download-the-model/ "Adaption AutoScientist checkpoint download"
[7]: https://huggingface.co/docs/hub/main/model-cards "Hugging Face model-card guidance"
