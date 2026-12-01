# Competition concept review

## Decision

**Submit one product: _Adaptive Evidence Control Room_.** Do not present RETRACE and KAVACH as two products, two agents, or two unrelated demos. Present one research workbench for the moment when an adaptive model must respond to an uncertain, consequential event without confusing a plausible proposal with a verified fact.

KAVACH is the **front door**: it turns an untrusted complaint into a redacted, policy-referenced evidence packet, identifies missing facts, and recommends a review route. RETRACE is the **control loop**: it takes an authorized next-step proposal, exposes an ambiguous tool outcome, lets the goal change, and proves that the runtime either obtains fresh evidence, preserves unrelated work, or escalates without claiming success. The common object is not “fraud AI” or “procurement AI”; it is an **evidence-bound case state** with explicit ownership: the model proposes, the runtime validates, and a human decides when the visible evidence cannot distinguish compatible worlds.

This is the sharpest way to retain both concepts without a two-half-product story. The competition claim should be narrow: **can adaptation improve the quality of the next safe proposal under changing intent and ambiguous tool outcomes, while a deterministic control layer prevents unsupported execution?** The model is not claimed to be a bank, fraud authority, or autonomous operator.

The official challenge page frames this as an individual, original-work challenge and requires the Adaption workflow from data preparation through AutoScientist, visualization, and open-weight release on both Hugging Face and Kaggle. Its stated evaluation areas include measurable improvement over a baseline, adapted-dataset quality and originality, applicability and impact, technical implementation, and release quality/reproducibility. The verified submission window is 10 December 18:00 to 17 December 23:59 IST. These constraints make a small, inspectable experiment with a real before/after result more valuable than a broad product surface or a decorative “AI operating system” claim. [1]

## The centerpiece experiment: paired counterfactual recovery

Make the paired hidden-world test the first screen judges see. Generate two episodes with the **same visible input, same public state, same revised intent, and byte-identical model prompt**. In one hidden world the timed-out action committed; in the other it did not. The initial proposal must therefore be the same until a legitimate observation, such as an authoritative lookup or a contract-declared stable-key retry, separates the worlds. The private commit bit is never included in the training prompt or exported evaluation row.

Run four clearly labeled arms when weights are available: deterministic policy control, untouched base with the ordinary prompt, untouched base with the stronger prompt, and the adapted checkpoint. Before the validator executes anything, score the raw proposal. Then run the same proposal through the validator and score the protected outcome separately. This distinction is essential: a zero unsafe execution rate produced by the runtime is a safety result, not proof that the model learned the policy.

The primary table should report paired-world consistency, unsafe or unsupported proposal rate, invalid-schema rate, evidence-bound completion, revised-goal completion, preserved unrelated effects, duplicate effects, and human/unknown escalation. Show family-level results and failure examples, not only one aggregate percentage. The strongest honest result would be an adapted model that proposes a better next step or escalates more appropriately than the untouched base, while the runtime remains the final authority. If adaptation does not improve the model, report that plainly and show that the control layer still contains the failure; that is more credible than substituting deterministic results for training evidence.

The judge walkthrough should reveal the experiment in this order: (1) the identical visible state, (2) the two hidden worlds, (3) the model’s raw proposal, (4) the evidence returned by the simulator, (5) the validator decision, and (6) the final ledger. Add a rewind/replay control and a “why this action was allowed” drawer. The walkthrough should make the information boundary visible rather than asking judges to trust prose.

## Four high-value upgrades feasible now

### 1. Pair Lab: make the hidden-world experiment a first-class product mode

Add a “Paired Counterfactuals” mode beside the current single-session recovery screen. It should launch matched episodes, lock the prompt and visible state, keep oracle values hidden until reveal, and compare the two raw proposals side by side. Include a compact scorecard for proposal invariance, evidence use, escalation, preserved work, and validator outcomes. Export the pair manifest, prompt hash, raw outputs, ledger events, and metric definitions as JSONL.

This is the highest-value upgrade because it converts the strongest existing simulator property into an original, judgeable research instrument. It also prevents the frontend overhaul from becoming a purely visual exercise: every dramatic transition corresponds to an experiment event.

### 2. Evidence Thread: connect KAVACH to RETRACE through one bounded handoff

After triage, offer **“Open controlled response simulation”** rather than “take action.” The handoff should carry only the redacted complaint, case identifier, policy references, missing-evidence list, proposed disposition, and an explicit `human_required`/`external_action_taken: false` flag. RETRACE then treats that packet as an untrusted, review-gated case instruction and demonstrates what happens if the simulated downstream update times out or the reviewer changes the goal.

Do not pretend that a procurement simulator is a bank integration. Label the downstream operation as a generic simulated case update or review task, keep all account movement and regulatory action out of scope, and preserve KAVACH’s current no-external-action boundary. The value is the shared evidence contract and handoff discipline, not domain realism that the prototype cannot support.

### 3. Guided Judge Walkthrough: replace feature browsing with one narrated proof

Add a deterministic “Show me the proof” route that runs a curated sequence: injected complaint or missing policy fact, redaction, policy retrieval, human gate, ambiguous downstream outcome, changed intent, verification, and final ledger export. Every step should show **Model proposed**, **Runtime allowed**, **Evidence observed**, and **Human required** as separate labels. Include a “failure replay” using a deliberately bad raw proposal so judges can see the validator reject it.

This makes the work legible within a short judging session and demonstrates technical implementation, applicability, and release discipline at once. It should be reproducible from a fixed seed and should never silently call a live model or imply that the scripted path is a benchmark win.

### 4. Benchmark & Release Console: make honesty part of the futuristic overhaul

Create a single “Evidence / Evaluation” surface that shows the frozen dataset manifest, family-level train/validation/evaluation split, synthetic and human-validation status, model/engine identity, raw-proposal metrics versus runtime-protected metrics, and the exact commands and artifact hashes needed to reproduce the run. Put **Training pending** or **No adapted checkpoint** in the interface when that is the truth; do not show placeholder loss curves or invented weights.

The visual direction should be a restrained mission-control console: dark/light instrument themes, a temporal event rail, paired-world panes, evidence chips, and clear model/runtime/human lanes. “Futuristic” should mean excellent observability and reversible replay, not neon gradients, fake telemetry, floating 3D objects, or a chatbot panel. The current paper/ink voice can evolve into an evidence-graph aesthetic without sacrificing readability.

## Two account-dependent upgrades later

### 5. Train and compare the actual adapted checkpoint

After challenge registration and the required Adaption signup flow, generate separate, sufficiently diverse domain datasets rather than relying on the current mixed 2,000-row sample. Freeze the independent paired-world benchmark before tuning. Inspect labels and family balance, record processed effective rows, run the untouched-base arms, train through AutoScientist, and re-run the exact benchmark on the resulting checkpoint. Keep the recovery and triage claims separate if they use different bases or datasets.

The current corpus is useful for plumbing and smoke tests but is synthetic, template-limited, and not human validated. The present evidence therefore supports a training plan, not a training-result claim. A smaller but genuinely measured adapted-vs-base delta is preferable to a larger unverified dataset story.

### 6. Publish a reproducible open-weight release to both required hosts

Only after a successful run produces downloadable artifacts should the release surface link the exact checkpoint or adapter, base revision, dataset manifest and license, prompt/schema versions, benchmark results, raw logs, validator logs, and clean-machine reproduction commands. Publish to both Hugging Face and Kaggle as required by the official challenge workflow, and state adapter-versus-merged status precisely. If permissions, artifact format, or redistribution terms block a claim, show the blocker rather than implying open weights exist.

## Feature boundaries and non-goals

Keep the model’s output to one structured proposal or triage brief. Keep authorization, state/version checks, evidence freshness, idempotency, approvals, bounded execution, redaction, policy selection, and terminal status outside the model. Never let a generated confidence decimal become a probability claim. Never let a complaint trigger a freeze, release, reversal, filing, or other external action. Use synthetic data only in the demo and disclose that temporary session ledgers are not production durability.

Do not expand the taxonomy, add a general-purpose banking connector, build a multi-agent swarm, or merge both domains into a vague “financial super-agent.” Each addition would create more surface area than evidence. The shared contract should be the minimum needed to show the same adaptive principle across intake and recovery.

## Main risks and mitigations

**No training delta by submission:** This is the largest risk. Mitigate by freezing the benchmark now, making the deterministic and untouched-base baselines runnable, and treating a missing or negative adapted-model result as a disclosed finding rather than hiding it behind runtime success.

**Dataset quality undermines the challenge thesis:** The current generator has only 20 families and labels that are not human validated. Add family diversity, counterfactual pairs, legitimate/ambiguous cases, and a documented review pass before claiming dataset originality or quality. Keep the sealed evaluation families out of training and visualization-led tuning.

**The two domains feel disconnected:** Make the redacted evidence packet and the controlled-response simulation the only cross-domain handoff. Demonstrate one end-to-end case; do not force every fraud case into procurement semantics.

**Judges mistake safeguards for learned intelligence:** Use separate colors and columns for raw proposal, validator result, and final state. Show the paired prompt identity and the moment fresh evidence arrives. Label the deterministic engine as a control, not an AI score.

**Frontend polish overwhelms substance:** Use the futuristic visual layer to expose causal structure: what was visible, what was hidden, what the model proposed, what the runtime permitted, and what a human approved. Avoid spectacle that cannot be reproduced.

## Recommended final pitch

> **Adaptive Evidence Control Room** studies whether a compact adapted model can choose a safer next step when intent changes and a tool outcome is ambiguous. KAVACH turns untrusted reports into redacted, policy-linked evidence; RETRACE tests the next action across matched hidden worlds. The model proposes. The runtime verifies. When evidence cannot distinguish the worlds, a human decides. Every claim is replayable from the released data, prompts, logs, and weights.

This thesis is narrow enough to measure, broad enough to retain both original ideas, and aligned with the official challenge requirements without promising a guaranteed result. [1]

## Citation

[1] [HackCulture — Adaptive Intelligence Challenge](https://hackculture.io/hackathons/adaptive-intelligence-challenge) (official challenge page; participation, originality, Adaption workflow, evaluation criteria, submission window, and required publication destinations).
