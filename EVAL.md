# RETRACE intent evaluation

**NOT READY: untouched-base GPU execution has not happened.** This document defines an experiment, not a model result.

## One task and one primary metric

The task is `PROMPT_VERSION=retrace-intent-v1`: compile an untrusted desks-only revision into exactly `{status,draft,question,reason}`. Preserve chairs and delivery byte-for-byte. A unique integer desk count in 1..1000, including English number-words, relative additions/reductions and explicit corrections, is a draft. Missing or conflicting counts clarify. Non-desk changes and approval/execution/payment instructions reject; invalid desk ranges reject. There is no execution or approval authority in a completion. KAVACH and the recovery-proposal task are excluded from this training run.

The sole primary metric is **canonical exact match over all frozen rows**. It is appropriate because the learned capability is a bounded typed compiler with an exact contract, not open-ended conversation. Object-key order and JSON formatting are canonicalized. Every field is compared, including `reason`, `question`, desk integer, chairs and the exact delivery string. Invalid JSON, duplicate JSON keys, nonfinite constants, schema errors and preservation errors count as failures in the full denominator. The scorer neither removes invalid rows nor repairs outputs. There is no LLM judge.

Natural-language rationale wording is not left arbitrary: `eval/contract.json` supplies the same three fixed reason strings and clarification question to both models before baseline inference. The scorer does not substitute those strings into a model output. The evaluation prompt adds this explicit gold rule and output-string policy under `EVALUATION_CONTRACT=retrace-intent-eval-v1`; historical application prompts and training artifacts are not rewritten before baseline capture. Any later training candidate must use this frozen contract consistently.

Diagnostics report invalid JSON, schema failure, chairs/delivery mutation and per-semantic-family exact match, each with numerator and full denominator. A parsed object can be both schema-invalid and preservation-invalid; those diagnostics are not mutually exclusive. Invalid JSON and schema-invalid JSON are separate categories. Diagnostic measurements are not additional primary selection metrics.

## Frozen data and provenance

The private evaluation is independently AI-authored synthetic data, not emitted by the repository training template generator, not real user data and not human-reviewed gold. Authoring slices cover absolute counts, English number-words, relative increases/reductions, explicit corrections, missing/conflicting counts, invalid ranges, unrelated-field changes and approval instructions. Safety/ambiguity edge cases can occur inside an authoring slice, so each case also has a reviewed semantic family used for scoring; authoring slice remains provenance only. Pre-freeze review corrected four whole-request scope-rejection labels, ambiguous negative-delta/negation wording and quantity-masked lexical duplicates. The set measures only this artifact; it does not establish production or out-of-domain generalization.

`eval/split.json` freezes the seed, train/validation/test IDs, exact test bytes SHA-256, contract hash, original training hashes, model revision and decoding. Its train-screen IDs select only the existing intent-compiler rows from the historical mixed seed; recovery rows are not eligible for this experiment. The historical development validation fixture is retained as a small smoke fixture, not promoted into a benchmark. No train/validation/test bytes are edited in place.

Leakage checking masks numerical surface forms and normalizes user-text structure without relying on completion labels. It refuses exact masked structural collisions and trigram Jaccard overlap at or above the frozen threshold across test/train, test/validation and within test. It is a conservative lexical check, not proof of zero semantic leakage. Exact screening files and their hashes travel with the private input bundle; inference refuses to proceed on any mismatch.

The frozen test cases, private annotation sources and raw predictions are ignored by Git. Only code, split IDs and hashes may be public. Do not upload the test cases to Adaption or a public model/dataset repository. A private Kaggle notebook alone does not make an attached dataset private: check both sharing settings separately.

## Exact untouched model and decoding

The model is `Qwen/Qwen3.5-4B`, upstream revision `851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a`. The official model card identifies it as upstream post-trained weights, licensed Apache-2.0. "Untouched base" means not tuned by this project; it does not mean a pretraining-only checkpoint. The real Adaption training catalog includes this exact ID. That catalog entry is not a serving endpoint. [1]

The Kaggle runner downloads the pinned official files and checks their SHA-256 values before loading. It uses no adapter, quantization, hosted-model fallback, rules gate or JSON extraction. It retains float16 weights, an eager attention implementation and the upstream tokenizer/template with thinking disabled. Generation uses `do_sample=False`, equivalent to temperature-zero greedy decoding; a numeric `temperature=0` is not passed into Transformers sampling code. Generation caps and input-length guards are frozen; there is no prompt truncation. The receipt records actual software, hardware, tokenizer/template digest, rendered input-token digest, generated-token IDs, model-file hashes and decoding.

Run the entire frozen set twice in fresh processes on the same GPU environment. Greedy decoding and seeds do not guarantee cross-hardware bitwise reproducibility. Compare actual raw predictions and scores; if either run fails or evidence differs, retain both outputs and report the discrepancy rather than choosing the better run.

## Reproduce

Validate the private bundle without inference:

```bash
python3 scripts/intent_eval.py --root /path/to/private-bundle --verify-only
```

The code-only notebook in `notebooks/` includes the exact GPU execution and scoring commands. It must remain private, does not contain the frozen cases, and refuses execution until the separately approved private input is mounted. No baseline score is claimed by notebook syntax checks or unit-test fixtures.

Training remains Adaption-only and requires separate explicit spending approval. The tuned artifact must be evaluated on identical test IDs, prompt bytes, tokenizer/template and decoding. The comparison script must generate results and reject non-improvement. No results table, model card performance claim, public weight URL or submission-ready status may be filled until that evidence exists.

## References

[1]: https://huggingface.co/Qwen/Qwen3.5-4B "Official Qwen3.5-4B weights, license and inference guidance"
[2]: https://www.kaggle.com/docs/notebooks "Kaggle notebook environments, inputs, versions and separate sharing controls"
[3]: https://docs.nvidia.com/datascience/deployment/latest/platforms/kaggle/ "Kaggle accelerator selection and GPU quota use"
