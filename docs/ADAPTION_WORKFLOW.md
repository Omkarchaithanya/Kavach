# Adaption workflow notes

This repository does not train or publish a model. `scripts/adaption_train.py` defaults to a local dry run. `--execute` is an explicit account action and requires `ADAPTION_API_KEY`; creating a run also requires a real processed Adaptive Data dataset ID. No dataset ID is fabricated.

## Account workflow

1. Upload or prepare the dataset through Adaption Adaptive Data using the account’s current documented upload flow. Record the returned processed dataset ID; do not copy raw credentials or PII into this repository.
2. Generate or select a domain-specific corpus. The current mixed capped sample has 800 RETRACE training rows and 300 KAVACH training rows (1,600 and 400 total rows respectively), so `pnpm exec tsx scripts/generate.ts --seed 20261201 --count 2000 --domain retrace --require-train-rows 1000` intentionally fails after filtering. The generator rejects counts above 2,000; do not suggest or rely on `--count 10000`. Do not bypass the domain-specific shortfall by relabelling mixed rows: author and review larger domain-specific corpora, then filter them through Adaptive Data. A mixed sample is insufficient for separate SFT runs. Preference alignment is a separate `preference_pairs` path with a 12,000-row minimum; this repository does not generate preference gold.
3. Use the account’s `autoscientist.list_models` response as the authority for available IDs. The previous draft IDs were absent from the live catalog on 1 December 2026. No defaults are assumed: choose an explicit live supported ID. Compact candidates listed on that date include `Qwen/Qwen3.5-2B` and `Qwen/Qwen3.5-4B`; none has been selected or trained.
4. Create an instruction/SFT run with the real processed dataset ID and `training_method="instruction"`. SFT requires at least 1,000 effective rows after Adaptive Data processing; record the filtered count separately for each domain. The KAVACH manifest completion contract is raw-proposal JSON validated by `triageModelSchema`, not a final gated dispatch label: recommendations may be escalated by runtime evidence gates, including a legitimate-merchant `NO_ACTION_RECOMMENDED` proposal.
5. Wait for the account’s run status and save the actual run identifier. Download-only execution calls `client.autoscientist.get(run_id)` again; a saved status file is only an input containing the real ID, not authoritative status.
6. Download only when that fresh response has `status` equal to `succeeded` and `download_available` equal to `true`. The documented SDK path is `with client.autoscientist.with_streaming_response.download(run_id) as response: response.stream_to_file(...)`. Download-only mode does not require a dataset ID or call `list_models`.
7. Inspect the archive. It may contain LoRA adapter artifacts rather than merged full weights. Follow `docs/RELEASE_CHECKLIST.md` before loading or merging.

The helper intentionally keeps account-specific upload/status details out of guessed code. Field names and SDK versions can change; use the current official documentation and the account SDK rather than inferring fields from this prototype. The script’s create/list/download calls are guarded by explicit execution and model/dataset checks.

## Sources

- https://docs.adaptionlabs.ai/autoscientist/overview/
- https://docs.adaptionlabs.ai/autoscientist/supported-models/
- https://docs.adaptionlabs.ai/autoscientist/download-the-model/
- https://docs.adaptionlabs.ai/adaptive-data/
