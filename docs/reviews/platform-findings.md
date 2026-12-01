# Verified platform findings — 1 December 2026

The official event page identifies Adaption as organizer, HackCulture as innovation partner, individual participation, and the final submission window as 10 December 2026 18:00 IST through 17 December 2026 23:59 IST. It requires the trained model's open weights on both Hugging Face and Kaggle, model-card documentation and reproducibility. Judging covers measurable baseline improvement, dataset quality/originality, applicability, platform implementation and release quality. The event page has some inconsistent relative countdown/AMA wording; use its explicit Schedule dates, and verify organizers' messages before submission.
Source: https://hackculture.io/hackathons/adaptive-intelligence-challenge

The official announcement corroborates the four-step Adaptive Data / AutoScientist / Visualize / release workflow and explicitly says to test the base model before training. Prize/credit figures differ in emphasis between announcement and event page; do not use these in the implementation's claims.
Source: https://hackculture.io/blog/build-your-own-ai-model-adaptive-intelligence-challenge

AutoScientist currently lists Qwen/Qwen3.5-0.8B and google/gemma-3-4b-it among supported instruction models, with 1,000 effective-row SFT minimums. DPO requires 12,000 rows regardless of model. Runtime list_models is authoritative. SFT uses training_method="instruction"; alignment is an SFT-to-DPO pipeline requiring preference_pairs, not ordinary instruction JSONL. A successful run may exhaust max_iterations without reaching target_win_rate, so inspect best_win_rate.
Sources: https://docs.adaptionlabs.ai/autoscientist/supported-models/ ; https://docs.adaptionlabs.ai/autoscientist/overview/

Download the best, not necessarily final, checkpoint after status succeeded and download_available true. The documented SDK path is client.autoscientist.with_streaming_response.download(run.id), then response.stream_to_file(...). The archive usually contains LoRA adapter artifacts; an adapter is not automatically a full merged-weight release. Check model and data licenses before redistribution; do not promise permissive weights for every base.
Source: https://docs.adaptionlabs.ai/autoscientist/download-the-model/
