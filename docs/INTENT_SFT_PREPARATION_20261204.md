# Intent-only SFT candidate — awaiting approval

The new private training candidate contains **1438 rows**. From the eligible historical intent TRAIN subset, 538 distinct quantity-masked structures were retained and 1062 repetitions were removed in the new candidate only. The original 1600-row screen and historical source remain unchanged. Only the three weak families received new examples: 900 total, independently authored without access to held-out cases and rendered deterministically.

| Family | Retained after structural dedup | Newly generated | New train total |
|:--|--:|--:|--:|
| absolute | 59 | 0 | 59 |
| approval_instruction | 59 | 0 | 59 |
| conflicting_quantities | 58 | 300 | 358 |
| explicit_correction | 59 | 0 | 59 |
| missing_quantity | 59 | 300 | 359 |
| number_words | 60 | 0 | 60 |
| out_of_range | 5 | 300 | 305 |
| relative_increase | 59 | 0 | 59 |
| relative_reduction | 59 | 0 | 59 |
| unrelated_scope | 61 | 0 | 61 |
| **Total** | **538** | **900** | **1438** |

All completions are canonical four-field gold JSON. Missing counts and unresolved conflicting desk totals use `status=clarify`, `draft=null`, the exact question and the exact clarify reason from unchanged `eval/contract.json`. Absolute non-integer or out-of-range desk totals use `status=rejected`, `draft=null`, `question=null` and the exact rejected reason. Retained strong-family completions were aligned to those same canonical strings in this new TRAIN artifact; no frozen gold, prompt or parser was edited.

The frozen-test screen passes with 0 masked structural collisions and 0 near-duplicate collisions at the unchanged trigram-Jaccard threshold. Validation-versus-train screening also passes. Within TRAIN there are 0 masked structural duplicates. All protected frozen, original training and baseline prediction hashes are unchanged. This lexical screen is not proof of zero semantic leakage. The phrase pools and original labels are AI/programmatically authored, not human-reviewed or real-user labels.

Train SHA-256: `a559c3c6d4879f6785008f385461dc12514a6efcff43c652994dea675da1a76c`. Metadata SHA-256: `bc5637be2401a357363920fb7159e7ec12d7d7df6e5b622d570e3a3fff146a87`. Frozen test SHA-256: `b0a01c8bba9a8950b94b3e72150235585e217660eef42b9c6ac26d4222484cfc`. The aggregate preparation receipt is [artifacts/intent-sft-preparation-20261204.json](../artifacts/intent-sft-preparation-20261204.json). Row data and phrase pools remain private and are not committed or uploaded.

Rebuild into a fresh private directory, using the separately retained private phrase pools:

```bash
python3 scripts/prepare_intent_sft.py --root /path/to/Kavach --pools /path/to/private-training-phrase-pools --out-dir /path/to/new-private-candidate
```

This command does not run inference or Adaption. It refuses to overwrite a candidate or alter frozen files. After Adaptive Data is separately approved, only TRAIN may be processed: paraphrase allowed, translation and reasoning traces off, every returned completion revalidated, breakers removed and abort if effective rows fall below the required SFT minimum. The current candidate count is not a claim about eventual effective Adaption rows.

Training remains Adaption AutoScientist instruction SFT / LoRA on `Qwen/Qwen3.5-4B`, one approved iteration. No local GRPO, second base, chain-of-thought, JSON grammar, quantization or latency objective is included. No processing, training, Visualize query or credit spend occurred during this preparation.

Actual post-SFT acceptance requires overall exact match strictly above 248/300 and strict improvement on all three weak semantic slices. None of the seven strong slices may drop by more than 2 absolute percentage points on the same denominators. The gate uses exact rational arithmetic. Any failed condition means **NOT READY; retain the baseline**. A passing gate still requires a genuine succeeded/download-available Adaption artifact and same-frozen-prompt/decoding rescoring, not an AutoScientist win-rate claim.

**STOP: new training count, family mix and structural-screen evidence are ready for user review. Adaptive Data and the first SFT iteration remain unapproved.**
