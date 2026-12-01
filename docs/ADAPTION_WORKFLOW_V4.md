# Actual Adaption workflow for RETRACE V4

The connected organization returned **zero datasets and zero AutoScientist runs** on 1 December 2026 at approximately 17:27 UTC. The application currently executes rules or explicitly selected hosted `gpt-6.1-sol` inference; it does not execute our own adapted checkpoint. `artifacts/adaption/model-lifecycle.json` is a timestamped connector snapshot, not a live Adaption event stream. Later imports and runs must update their actual receipts rather than retroactively describing this initial inspection as training.

The official challenge requires Adaptive Data, AutoScientist, Visualize and open weights on both Hugging Face and Kaggle. Judges evaluate measured improvement over baseline, quality/originality of the adapted data, practical usefulness, implementation/platform usage and release/reproducibility quality. No numeric criterion weights or private judge preferences are published. The current gate/stress app is supporting implementation, not completion of this model-building challenge.[1] The organizer specifically advises testing the base model before training.[2]

## Prepare and import original training rows

V4 creates a separate original synthetic training seed with explicit programmatic provenance, strict JSON/semantic checks and frozen-held-out screening. It does not rewrite historical v1/v3 files or import held-out rows. Programmatic gold checking is not human annotation or an independent benchmark. Richer linguistic intent families provide a more meaningful learned task than memorizing a verification operation.

Import the eligible flat prompt/completion training file with `processing_mode="raw"` first. Raw import is not Adaptive Data. It lets us inspect row count and columns and request a quote without accidentally starting paid adaptation. Never assume generated row count equals the final effective count.

## Adaptive Data with a task-specific Blueprint

Adaptive Data maps columns, samples if limited, deduplicates, expands languages if selected, optionally rephrases prompts, generates adapted completions, optionally captures reasoning and reviews safety in that order.[3] **It generates new completions even when prompt rephrasing is disabled.** Existing semantic labels therefore cannot simply be assumed preserved.

For the first bounded run, keep prompt rephrasing off, exact deduplication on, reasoning traces off and no translation/localization/general expansion. Use an explicit Blueprint requiring the existing versioned JSON task contracts, preserved chairs/delivery, no approval or action authority and evidence-backed proposal fields. Disable web grounding for this self-contained simulator/intent task; external facts do not determine its labels. Obtain an actual `estimate=true` quote before launching the identical bounded settings. Validate adapted output schemas and task semantics against the original input cases before selecting training columns.

## AutoScientist, baseline and model lineage

The current live catalog contains compact `Qwen/Qwen3.5-2B`, `Qwen/Qwen3.5-4B`, `Qwen/Qwen3-4B-Base` and `google/gemma-3-4b-pt` options, among others. Catalog presence is not proof that a particular model is best or best for this dataset. Inspect the dataset-specific recommendation, serving constraints and exact license/base revision before selecting it. Public documentation and live model IDs differ in places; the live catalog is the available-ID authority.

SFT requires at least 1,000 effective rows, while preference alignment requires at least 12,000 pairs. Use a bounded instruction/SFT experiment rather than claiming DPO from a smaller SFT seed.[4] AutoScientist supports one to five iterations; a one-iteration pilot and a later approved iteration search are different experiments. Inspect the real order cost and exact mapping after adaptation. Training mapping must reference the processed schema, which can differ from original column names.[4]

Record the actual base repository/revision, tokenizer/template, processed data hashes, resolved recipe, run identity and adapter/weight digests. Use the same frozen prompts/decoding for untouched-base and actual-adapted measurements. A platform head-to-head win rate is not automatically canonical exact match on our external frozen artifact; report them separately. Succeeded status alone does not establish useful improvement.

## Real Visualize and actual inference

Visualize accepts natural-language questions, produces explorable views and lets the user inspect exact underlying rows.[5] Ask about task/operation balance, unsupported field changes, invalid JSON, ambiguous intent coverage and evidence-boundary examples. Save actual answers and row references. Local charts or prepared question text are not proof that Visualize was used. The MCP tools in this session do not expose a Visualize query operation; the signed-in Adaption app is needed for that step.

AutoScientist's best checkpoint can be streamed after success and `download_available`; it may be a LoRA adapter and need its exact base model.[6] Download and verify the real artifact before choosing a serving deployment. Never relabel the existing hosted engine as our trained model. The application must keep a trained-model choice inactive until a verified serving path exists; an imported dataset or a pending run is not an active model.

Credit-consuming processing/training, public weight release and final submission require their appropriate explicit authorization. Account connection and the approved visual redesign are not spending approvals. No cost is inferred from generic marketing credit allocations.

## Actual account progress after the initial inspection

Native file upload created dataset `9411f924-f774-421c-aa5c-2ca242068c36` with 2,097 rows and string columns `prompt`/`completion`. The connector confirmed `awaiting_input` and null processed rows. The prior CDN-URL raw import was rejected by provider-host validation and created no dataset; the native upload is not claimed to be a ready raw trainable dataset. The documented API also supports a native local-upload flow.[7]

The saved bounded Adaptive Data request returned an actual estimate of 21 credits and 37 minutes. A zero-valued expansion block is rejected, so the successful quote omits expansion; no expansion/translation/localization modes were configured for this new dataset. Processing approval is pending. The billing page showed 1,250 credits. No top-up, processing or training was launched. The read-only AutoScientist recommendation refused the awaiting-input dataset as not ready; no configuration or optimal-model claim is inferred. Actual account receipts live under `artifacts/adaption/`.

## References

[1]: https://hackculture.io/hackathons/adaptive-intelligence-challenge "Official challenge workflow, criteria and release requirements"
[2]: https://hackculture.io/blog/build-your-own-ai-model-adaptive-intelligence-challenge "Organizer guidance to test the base model before training"
[3]: https://docs.adaptionlabs.ai/adaptive-data/configure-adaptive-data/ "Adaptive Data transformation order, Blueprint and estimate controls"
[4]: https://docs.adaptionlabs.ai/autoscientist/running-autoscientist/ "AutoScientist objectives, row minima, mapping and iteration controls"
[5]: https://adaptionlabs.ai/blog/visualize "Official Visualize introduction and exact-row exploration"
[6]: https://docs.adaptionlabs.ai/autoscientist/download-the-model/ "Download and inspect the actual best AutoScientist checkpoint"

[7]: https://docs.adaptionlabs.ai/api/resources/datasets/methods/create/ "Native file upload and raw dataset ingestion API"
