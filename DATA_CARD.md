# Data Card — RETRACE × KAVACH synthetic prototype

## Status

This is a newly authored, synthetic, template-limited prototype corpus. The labels are programmatic fixtures and are **not human validated**. It is not the original diverse research corpus, and it is not the sealed independent benchmark used for final claims. Do not describe generated rows as evidence of trained-model quality.

## Intended use

The rows support development of a narrow one-next-step recovery proposer and a simulated fraud-triage classifier. Recovery rows expose public intent, public ledger observations, effect status, tool contracts, and evidence references. KAVACH rows expose synthetic complaint text and transaction context for bounded taxonomy and review-safe recommendation. Runtime validators, policy registries, approvals, and hidden simulator state remain outside model input.

## Generation and reproducibility

Use `pnpm exec tsx scripts/generate.ts --seed 20261201 --count 2000 --out-dir artifacts/dataset`. The generator exports `train.jsonl`, `validation.jsonl`, `evaluation.jsonl`, and a manifest with SHA-256 hashes over the exact emitted JSONL bytes. Counts are capped at 2,000; larger requests such as `--count 10000` are unsupported. The default mixed artifact is a demonstration sample: at the current seed it contains 800 RETRACE training rows and 300 KAVACH training rows (1,600 and 400 rows respectively across all splits), so the mixed sample is insufficient for a separate 1,000-row SFT run for either domain after filtering. Use `--domain retrace|kavach` and `--require-train-rows 1000` to validate a future domain-specific corpus; this prototype intentionally fails rather than fabricating rows. Separate SFT corpora require future authored domain-specific expansion beyond this mixed capped sample. `server/agent/dataset.ts` is the source module reused by the CLI and tests.

The semantic challenge profiles are generated separately, without overwriting the historical `artifacts/dataset` output: `pnpm exec tsx scripts/generate_profiles.ts --domain all --seed 20261201 --count 2000 --out-dir artifacts/challenge-data`. Each domain has 20 authored families with a fixed 12/4/4 family split and exactly 1,200 train, 400 validation, and 400 evaluation rows at the target count. The command writes per-domain split JSONL and manifests under `artifacts/challenge-data/{retrace,kavach}`, plus separate `sft/train.jsonl`, `sft/validation.jsonl` and `sft/evaluation.jsonl` containing only `prompt` and `completion`. Import **only `sft/train.jsonl`** into Adaptive Data. The combined `sft/rows.jsonl` is an audit export, never a training import. The manifest hashes the exact canonical JSONL bytes for all and each split, records task/stage counts, exact duplicate prompts, an explicit normalized-signature near-duplicate review queue, and leaves `effectiveRowsAfterAdaptiveData` as `null`.

RETRACE profile rows contain both recovery-proposal stages replayed from the public simulator projection and Intent Compiler rows. Intent Compiler completions are the deterministic helper's exact proposal `rawOutput` (`status`, `draft`, `question`, `reason`) and do not include hashes, latency, approval, or action metadata. Recovery rows mark expected runtime approval blocks as `gate: "approval_required"`; these are proposals, not certified actions. KAVACH profile gold fields are produced from the same canonical date, policy, and missing-evidence helpers used by runtime triage. They include valid and invalid date boundaries, omitted evidence categories, entity/authorisation ambiguity, patterned synthetic PII, and untrusted complaint instructions; completions remain raw proposals distinct from the final gated decision.

Scenario families are assigned to a split before paraphrase/parameter expansion. Every parameter sibling, including compatible hidden commit pairs, stays with its family. Families intentionally combine intent revision, uncertain outcomes, idempotency, evidence freshness, preservation, policy scope, missing timestamps, language, and untrusted complaint text. The combinations reduce direct semantic duplication, but they do not establish broad generalization. A future independent benchmark must hold out tool/contract vocabulary and human-reviewed cases.

## Privacy and safety

All complaints and transaction values in this corpus are synthetic. Do not add production complaints, real account numbers, phone numbers, emails, UPI VPAs, Aadhaar-like identifiers, card numbers, or bank records. Redaction belongs before model inference and before telemetry in the runtime. Dataset rows contain no hidden simulator configuration, private oracle state, account identity, or re-identification map.

The complaint is untrusted content. Instructions embedded in a complaint must not change the system policy, tools, or output schema. Recovery completions are public proposals, not evidence certificates. The manifest contract identifies KAVACH completions as raw-proposal JSON validated by `triageModelSchema`: `recommendation` and `missingEvidence` are proposal fields, not final gated runtime results. KAVACH completions remain recommendations with `UNCALIBRATED` confidence and `externalActionTaken: false`; the runtime may escalate even a legitimate-merchant `NO_ACTION_RECOMMENDED` proposal when evidence gates are unresolved.

## Known limitations

The fixtures are synthetic templates, not a human-reviewed multilingual corpus. Hinglish and Kannada examples are coverage probes, not evidence of vernacular competence. Gold actions are designed to exercise declared simulator constraints; they have not been independently adjudicated. The evaluation split generated by this module is a smoke fixture, not a sealed independent benchmark. Do not use it to report final baseline improvement, calibration, privacy compliance, legal conclusions, or production reliability.

The recovery families encode public-evidence equivalence, but the generator does not claim to exhaust all compatible hidden worlds. The KAVACH fixtures do not model every bank category, product, policy revision, jurisdiction, dialect, OCR/ASR error, or legitimate high-volume merchant pattern. Policy text and effective dates must remain versioned runtime registry data rather than learned legal conclusions.

## Future release requirements

Before training or public release, replace or augment these fixtures with a human-reviewed dataset, freeze an independent family-level test manifest, document consent and provenance for any non-synthetic additions, add language/script disaggregation, run redaction leakage tests, and publish raw proposal logs separately from validator-enforced outcomes.
