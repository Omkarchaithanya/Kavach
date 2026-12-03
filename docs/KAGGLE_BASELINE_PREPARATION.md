# Private Kaggle baseline preparation

**NOT READY: untouched Qwen GPU execution has not been performed.** This is a preparation handoff, not a model result.

The user selected a private Kaggle notebook for `Qwen/Qwen3.5-4B`. Exact upstream model revision, official shard/config/tokenizer/template digests, primary metric, canonical output strings and decoding were frozen in `eval/contract.json`; the private test bytes and split IDs were frozen in `eval/split.json`. The first freeze commit is `91a6809bd5578c75b8429315b0de4687feca9907`. The test file, private annotation sources and raw output paths are ignored by Git. Nothing from the private test was pushed to GitHub.

The test has 300 independently AI-authored cases, not emitted by the training generator. Before freezing, review corrected four whole-request scope-rejection labels and rewrote confirmed quantity-masked duplicates/ambiguous negative-delta and negation wording. Semantic family is separate from authoring-slice provenance. The lexical screen passes against the historical intent-only training screen and development validation fixture, and within the test. These are synthetic, non-human-reviewed labels; lexical screening is not a proof of zero semantic leakage or production generalization.

The baseline notebook embeds public code and frozen IDs/hashes only. It has an off-by-default execution switch, installs pinned compatible dependencies while constraining the existing Kaggle CUDA Torch build, verifies mounted private input, verifies pinned official weights, and starts two fresh-process greedy fp16/eager runs only when explicitly enabled. It saves unmodified raw responses, token/model/software/hardware evidence, deterministic all-row scores and per-family diagnostics. It has no adapter, quantization, fallback model, rules gate, output repair, LLM judge, training or publication path.

The official card identifies this Qwen snapshot as upstream post-trained, Apache-2.0 weights. Untouched means not tuned by this project, not pretraining-only. Qwen thinking is disabled through the tokenizer template. `do_sample=False` is the temperature-zero equivalent; numeric temperature zero is not supplied to Transformers sampling code. The full pinned model is loaded without quantization. [1]

Preparation checks: notebook code cells parse and have no execution counts/outputs; the exact frozen loader and baseline runner contract agree; the input verifier was run twice successfully with `model_executed=false`; Python regressions passed 25/25 after the review fix; the existing application suite passed 114/114, and TypeScript passed. No hosted inference, GPU inference, Adaption processing/training, weight download, private Kaggle upload, public release or deployment was executed. Current model scores remain null in `artifacts/kaggle-baseline-preparation.json`. The single confirmed review defect and completion-order regression coverage are recorded in `docs/REVIEW_RESOLUTION_KAGGLE_BASELINE.md`.

The private input ZIP remains outside the repository. The import/approval/privacy/GPU/input/download steps are in `notebooks/KAGGLE_BASELINE.md`. Kaggle notebook privacy does not automatically confer the same privacy on a dataset; both must be checked. A GPU session consumes Kaggle quota, and Save & Run All executes in a separate session. [2] [3]

After actual baseline capture, stop for explicit Adaption credit-spend confirmation. The old mixed-seed quote is not a new intent-only processing quote. Adaptive Data, three real Visualize queries, AutoScientist, tuned evaluation, generated comparison, license/model card, real dual-host weights and final submission remain pending.

## References

[1]: https://huggingface.co/Qwen/Qwen3.5-4B "Exact official weights, license and non-thinking generation"
[2]: https://www.kaggle.com/docs/notebooks "Kaggle input/privacy and saved-version execution behavior"
[3]: https://docs.nvidia.com/datascience/deployment/latest/platforms/kaggle/ "Kaggle accelerator selection and GPU quota"
