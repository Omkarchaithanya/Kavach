# Release checklist

## Before training

- [ ] Replace template-limited fixtures with a human-reviewed, provenance-documented dataset or clearly label the release synthetic-only.
- [ ] Freeze family-level train/validation/evaluation manifests and the independent benchmark before model selection.
- [ ] Confirm no raw PII, re-identification map, private simulator config, hidden oracle state, or policy secrets are in rows, prompts, logs, or screenshots.
- [ ] Run untouched base, prompt-only, deterministic, and adapted pilots; do not invent scores from the smoke fixture.
- [ ] Confirm the exact model ID from `autoscientist.list_models` and record the base revision.

## After checkpoint download

- [ ] Download only a run with `status=succeeded` and `download_available=true`.
- [ ] Extract with `python3 scripts/safe_extract.py checkpoint.tar extracted/`.
- [ ] Inspect archive contents and identify adapter versus full weights.
- [ ] For an adapter, load the exact base with PEFT and verify tokenizer/config compatibility:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel
base = AutoModelForCausalLM.from_pretrained("EXACT_BASE_REVISION")
tokenizer = AutoTokenizer.from_pretrained("EXACT_BASE_REVISION")
model = PeftModel.from_pretrained(base, "ADAPTER_DIRECTORY")
# Only when licensing and validation permit:
merged = model.merge_and_unload()
merged.save_pretrained("merged-release")
tokenizer.save_pretrained("merged-release")
```

- [ ] Run clean-machine loading, prompt-schema, validator, redaction, and no-external-action tests.
- [ ] Record adapter-only or merged status; do not call an adapter a full model.

## Before publication

- [ ] Check base-model, adapter/export, dataset, tokenizer, and bundled-code licenses.
- [ ] Confirm Hugging Face terms and metadata, including base model and dataset declarations.
- [ ] Confirm Kaggle terms, artifact size, model-card/data-card files, and reproducibility commands.
- [ ] Publish only after account permissions allow the intended redistribution; do not promise permissive weights in advance.
- [ ] Attach benchmark manifest hashes, raw proposal logs, validator logs, training parameters, and known failure modes.
- [ ] State that KAVACH outputs are review recommendations, confidence is uncalibrated unless measured, and no external action was taken.
- [ ] State that server sessions are temporary and audit export is not production durability.
