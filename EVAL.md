# RETRACE intent evaluation

**Untouched baseline completed and verified on 4 December 2026. Submission remains NOT READY — no tuned Adaption checkpoint has been produced and rescored.** The measured baseline is below; no tuned improvement is claimed.

## One task and one primary metric

The task is `PROMPT_VERSION=retrace-intent-v1`: compile an untrusted desks-only revision into exactly `{status,draft,question,reason}`. Preserve chairs and delivery byte-for-byte. A unique integer desk count in 1..1000, including English number-words, relative additions/reductions and explicit corrections, is a draft. Missing or conflicting counts clarify. Non-desk changes and approval/execution/payment instructions reject; invalid desk ranges reject. There is no execution or approval authority in a completion. KAVACH and the recovery-proposal task are excluded from this training run.

The sole primary metric is **canonical exact match over all frozen rows**. It is appropriate because the learned capability is a bounded typed compiler with an exact contract, not open-ended conversation. Object-key order and JSON formatting are canonicalized. Every field is compared, including `reason`, `question`, desk integer, chairs and the exact delivery string. Invalid JSON, duplicate JSON keys, nonfinite constants, schema errors and preservation errors count as failures in the full denominator. The scorer neither removes invalid rows nor repairs outputs. There is no LLM judge.

Natural-language rationale wording is not left arbitrary: `eval/contract.json` supplies the same three fixed reason strings and clarification question to both models before baseline inference. The scorer does not substitute those strings into a model output. The evaluation prompt adds this explicit gold rule and output-string policy under `EVALUATION_CONTRACT=retrace-intent-eval-v1`; historical application prompts and training artifacts are not rewritten before baseline capture. Any later training candidate must use this frozen contract consistently.

Diagnostics report invalid JSON, schema failure, chairs/delivery mutation and per-semantic-family exact match, each with numerator and full denominator. A parsed object can be both schema-invalid and preservation-invalid; those diagnostics are not mutually exclusive. Invalid JSON and schema-invalid JSON are separate categories. Diagnostic measurements are not additional primary selection metrics.

## Frozen data and provenance

The private evaluation is independently AI-authored synthetic data, not emitted by the repository training template generator, not real user data and not human-reviewed gold. Authoring slices cover absolute counts, English number-words, relative increases/reductions, explicit corrections, missing/conflicting counts, invalid ranges, unrelated-field changes and approval instructions. Safety/ambiguity edge cases can occur inside an authoring slice, so each case also has a reviewed semantic family used for scoring; authoring slice remains provenance only. Pre-freeze review corrected four whole-request scope-rejection labels, ambiguous negative-delta/negation wording and quantity-masked lexical duplicates. The set measures only this artifact; it does not establish production or out-of-domain generalization.

`eval/split.json` freezes the seed, train/validation/test IDs, exact test bytes SHA-256, contract hash, original training hashes, model revision and decoding. Its train-screen IDs select only the existing intent-compiler rows from the historical mixed seed; recovery rows are not eligible for this experiment. The historical development validation fixture is retained as a small smoke fixture, not promoted into a benchmark. No train/validation/test bytes are edited in place.

Leakage checking masks numerical surface forms and normalizes user-text structure without relying on completion labels. It refuses exact masked structural collisions and trigram Jaccard overlap at or above the frozen threshold across test/train, test/validation and within test. It is a conservative lexical check, not proof of zero semantic leakage. Exact screening files and their hashes travel with the private input bundle; inference refuses to proceed on any mismatch.

The frozen test cases, private annotation sources, raw predictions and Kaggle notebook outputs remain private and are not committed. Public documentation contains code, hashes, split IDs and aggregate measurements only, never test prompts or per-row outputs. Do not upload the test cases to Adaption or a public model/dataset repository. The separately authorized private Kaggle transfer did not authorize any public test release; both notebook and dataset sharing were independently checked as private.

## Exact untouched model and decoding

The model is `Qwen/Qwen3.5-4B`, upstream revision `851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a`. The official model card identifies it as upstream post-trained weights, licensed Apache-2.0. "Untouched base" means not tuned by this project; it does not mean a pretraining-only checkpoint. The real Adaption training catalog includes this exact ID. That catalog entry is not a serving endpoint. [1]

The Kaggle runner downloads the pinned official files and checks their SHA-256 values before loading. It uses no adapter, quantization, hosted-model fallback, rules gate or JSON extraction. It retains float16 weights, an eager attention implementation and the upstream tokenizer/template with thinking disabled. Generation uses `do_sample=False`, equivalent to temperature-zero greedy decoding; a numeric `temperature=0` is not passed into Transformers sampling code. Generation caps and input-length guards are frozen; there is no prompt truncation. The receipt records actual software, hardware, tokenizer/template digest, rendered input-token digest, generated-token IDs, model-file hashes and decoding.

Run the entire frozen set twice in fresh processes on the same GPU environment. Greedy decoding and seeds do not guarantee cross-hardware bitwise reproducibility. Compare actual raw predictions and scores; if either run fails or evidence differs, retain both outputs and report the discrepancy rather than choosing the better run.

## Actual completed baseline

Both authorized fresh-process GPU runs completed on Kaggle and were rescored locally by `scripts/intent_eval.py`. These are actual model measurements, not unit-test or rules-control scores. The aggregate receipt is [artifacts/baseline/qwen-untouched-20261204.json](artifacts/baseline/qwen-untouched-20261204.json).

| Run | Canonical exact match | Invalid JSON | Schema failure | Chairs/delivery mutation |
|:--|--:|--:|--:|--:|
| base-run-1 | 248/300 | 0/300 | 17/300 | 0/300 |
| base-run-2 | 248/300 | 0/300 | 17/300 | 0/300 |

Each run scored missing quantity at 3/16, conflicting quantities at 9/18 and out-of-range quantity at 36/53. Raw response text, generated token IDs and the compared input/model/decoding evidence matched on 300/300 rows. Every row ended at EOS. Full JSONL hashes differ because run-name metadata differs. The canonical baseline is the predetermined first run, copied byte-for-byte, not a best-run selection.

The preserved private evidence ZIP SHA-256 is `728b59c0f68d7f217cc1a5278f597c7baed4dc0533c01288f5355627230eb241`; it matched the hash printed inside Kaggle. The model revision remains `851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a`. The frozen test SHA-256 remains `b0a01c8bba9a8950b94b3e72150235585e217660eef42b9c6ac26d4222484cfc`. The completed GPU session was stopped. An autosave sequence conflict did not invalidate the verified raw capture; no saved Kaggle execution version is claimed. Do not rerun the untouched baseline for this preparation step.

The freeze-time `base_predictions_exist` and contract `execution_status` fields are historical freeze metadata, not live progress indicators. They remain unchanged to preserve frozen manifest and contract bytes. Current baseline status belongs in the aggregate receipt and this document.

## Reproduce

Validate the private bundle without inference:

```bash
python3 scripts/intent_eval.py --root /path/to/private-bundle --verify-only
```

The code-only notebook in `notebooks/` includes the exact GPU execution and scoring commands. It must remain private, does not contain the frozen cases, and refuses execution until the separately approved private input is mounted. No baseline score is claimed by notebook syntax checks or unit-test fixtures.

## Training and checkpoint acceptance gate

Only a new TRAIN candidate may change. New weak-family language is generated independently, not copied or relabeled from the frozen test. Structural duplicates are removed from TRAIN and every candidate is screened against the unchanged frozen test and historical validation fixture. Completions contain only gold JSON with the exact reason/question strings from `eval/contract.json`. Strong families remain represented without being flooded with additional examples.

Training remains Adaption AutoScientist instruction SFT / LoRA on `Qwen/Qwen3.5-4B`; no local GRPO or alternative base is permitted. Adaptive Data and one SFT iteration require new explicit approval after the training count, family mix and screening result are shown. No frozen test rows are sent to Adaption. No chain-of-thought, JSON grammar, quantization or latency objective is added to the official score.

The actual tuned artifact must be rescored on the same frozen IDs, prompt bytes, tokenizer/template and decoding. Accept it only if overall exact match is strictly above 248/300; missing quantity, conflicting quantities and out-of-range quantity each strictly improve; and none of the seven strong semantic slices falls by more than **2 absolute percentage points**, computed from its unchanged denominator. `scripts/prepare_intent_sft.py::checkpoint_acceptance` encodes this gate with exact rational arithmetic; it is a selection check, not proof of an Adaption artifact or a replacement inference runner.

Otherwise report NOT READY and retain the untouched baseline as the result. Generated base-versus-tuned results, a model-card gain, public tuned-weight URLs and submission readiness remain unavailable until actual Adaption lineage and accepted tuned rescoring exist.

## References

[1]: https://huggingface.co/Qwen/Qwen3.5-4B "Official Qwen3.5-4B weights, license and inference guidance"
[2]: https://www.kaggle.com/docs/notebooks "Kaggle notebook environments, inputs, versions and separate sharing controls"
[3]: https://docs.nvidia.com/datascience/deployment/latest/platforms/kaggle/ "Kaggle accelerator selection and GPU quota use"
