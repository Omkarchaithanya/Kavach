# Private Kaggle untouched-Qwen baseline

**NOT READY: GPU inference has not executed.** The notebook is prepared locally; no Kaggle notebook or dataset has been uploaded or published in this task.

## Files and what they contain

`retrace_qwen_baseline.ipynb` contains the baseline/scoring code and frozen public IDs/hashes, but no test utterances or gold answers. The separate `private-input.zip` delivered privately contains the frozen cases, screening rows and manifest. Keep the ZIP and every resulting raw-prediction file private. Never push them to public GitHub, Hugging Face, Kaggle or Adaption.

The freeze commit is `91a6809bd5578c75b8429315b0de4687feca9907`. Its test SHA-256 is `b0a01c8bba9a8950b94b3e72150235585e217660eef42b9c6ac26d4222484cfc`. Test count and screening counts are script-produced in `eval/split.json`; they are not model-performance results. The exact upstream model revision is frozen in `eval/contract.json`.

## Import the code without starting inference

1. Sign in to Kaggle and open **Create → Notebook**. If offered a file-import option, use **File → Import Notebook** and select `retrace_qwen_baseline.ipynb`. UI labels may differ; use the notebook editor's IPYNB import control, not a public GitHub test-data URL.
2. Open **Share/Sharing** and verify that only you have access. Keep it **Private**. Do not make it public to obtain a link. Kaggle notebook privacy and attached dataset privacy are separate settings. [1]
3. Under **Settings → Accelerator** (or Session options), select an available GPU such as **GPU T4 x2** or **GPU P100**. The runner uses CUDA device 0; it does not pool two GPUs or silently offload to CPU. Starting a GPU session uses your account's GPU quota. Stop it when finished. [2]
4. Enable **Internet** in Session options for the pinned dependency and public upstream-weight downloads. Use Kaggle's latest environment if available. The setup checks Python and the existing CUDA PyTorch before installation; it must stop rather than silently replace an incompatible Torch build. If Kaggle requests account verification or GPU access is unavailable, complete the account step yourself and stop this workflow until a GPU is available.
5. Do **not** switch `RUN_BASELINE` to `True` yet. Preparation and syntax tests are not baseline execution.

## Attach input only with approval

The frozen cases must not be uploaded without approval for this private transfer. After approving, create a **private** Kaggle Dataset from `private-input.zip`, preserve its directory layout, and verify the dataset itself is private before attaching it. Never check a public-sharing box. In the notebook's **Input → Add Input**, attach that private dataset. Kaggle documents both adding inputs and separate dataset-sharing controls. [1]

The extracted layout must contain:

```text
eval/
  frozen-intent-300.jsonl
  split.json
  contract.json
  private/
    train-screen.jsonl
    val-screen.jsonl
```

The notebook searches mounted input for exactly one `frozen-intent-300.jsonl` and derives its bundle root. If there are multiple matches, set `PRIVATE_INPUT_ROOT` explicitly to the directory containing `eval/`. Do not flatten the archive or paste test rows into cells. If uploading a dataset is prohibited for your account, do not replace it with a public dataset; stop and request another private mounting path.

## Execute and preserve both runs

Once you choose to spend Kaggle GPU quota and the input's privacy is verified, run the setup, metadata/script and frozen-input verification cells. Then set `RUN_BASELINE = True` and run the execution cell. It invokes:

```bash
python3 scripts/reproduce_intent_baseline.py --root /path/to/private-bundle --out-dir /path/to/new-output-directory
```

This starts two fresh processes loading `Qwen/Qwen3.5-4B` at the pinned revision. It verifies the actual weight/config/tokenizer/template digests. There are no adapters, quantization, output repairs, model fallback, test-time rules gates, training functions or LLM judges. Greedy `do_sample=False` is the temperature-zero equivalent; thinking is disabled. Inputs are never truncated, and failures are fatal. The full upstream model is loaded in float16 on one GPU; a memory failure is not permission to change precision, quantize or change the model.

Both score tables are printed with full denominators. `retrace-baseline-results/` contains:

```text
base-run-1/ and base-run-2/
  base_predictions.jsonl
  base_receipt.json
  base_scores.json
  BASE_RESULTS.md
REPEATABILITY.json
```

A failed run may instead contain `.partial` predictions and `base_failure_receipt.json`. Preserve those files and the failure output; they are not a completed baseline. Existing outputs are never overwritten. Repeated-run differences exit nonzero rather than selecting the better score.

Download the results directory using Kaggle's **Output** pane. If creating a saved version, retain private visibility; Kaggle's **Save & Run All** starts a separate execution session and will rerun the notebook. [1] Stop the GPU session when finished. Share both output directories privately with this task. Do not publish either notebook outputs or raw predictions.

## Stop before training

A baseline capture is not a tuned-model result. No training credits have been approved. Before changing the training candidate or recipe, inspect the real baseline and then obtain explicit Adaption spending confirmation. Use Adaptive Data on intent TRAIN rows only, rephrase off and no translation; validate every completion and abort if effective rows are below the platform minimum. Actual Visualize and AutoScientist evidence, tuned predictions, generated improvement, model card, license and genuine dual-host releases remain future gates. The old mixed-seed 21-credit quote is not a quote for a new intent-only run.

## References

[1]: https://www.kaggle.com/docs/notebooks "Official Kaggle notebook inputs, privacy, environment and versions"
[2]: https://docs.nvidia.com/datascience/deployment/latest/platforms/kaggle/ "GPU accelerator selection and quota use on Kaggle"
[3]: https://huggingface.co/Qwen/Qwen3.5-4B "Exact official Qwen weights, Apache-2.0 license and non-thinking inference"
