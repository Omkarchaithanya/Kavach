# RETRACE × KAVACH — concept review and finished prototype

**Built for Omkarchaithanya R · Adaptive Intelligence Challenge · 1 December 2026**

## What is finished

Both supplied ideas have been reviewed, narrowed into defensible research questions, and implemented from scratch in one functional agent workbench. This is actual application code with simulated tool execution, model inference, validation, data generation, evaluation, tests, prompts, and training/release tooling—not a mockup or a claim that training has happened.

**Adaption training, compact-base benchmark runs, calibration, and open-weight publication are still pending.** No tuned checkpoint has been created or published. No real bank, account, customer, transaction, or government reporting system is connected.

The complete source archive includes the supplied concepts, researched reviews, this report, implementation, prompts, tests, generated sample data, measured evaluation artifacts, and release instructions.

## 1. How the ideas were improved

### RETRACE: evidence-grounded recovery rather than blind retry

The useful research question is: **Can a compact adapted model propose the right next recovery step when intent changes and a tool timeout leaves the side effect uncertain?** The model is not the authority to execute. It sees public evidence and proposes one structured action; an independent deterministic runtime validates and executes that action within explicit simulator contracts.

Timeouts now remain `UNKNOWN`. The simulator can produce identical public observations for committed and uncommitted hidden worlds. Status lookup or a contract-declared stable-key retry can resolve uncertainty; otherwise the workflow asks a human. Existing chairs and delivery work are preserved while only the revised desk obligation changes. Completion is certified from observations and checked against private simulator state, not graded from persuasive prose.

Sagas and recent intent/recovery research already cover major adjacent components. The defensible contribution is a newly authored combination, simulator, and evaluation protocol—not a “world-first” recovery method. Compensation is not rollback, and behavior on this procurement simulator does not prove portability to arbitrary tools. See the detailed [RETRACE review](reviews/retrace-review.md) and prior-art sources [1–2].

### KAVACH: policy-referenced human triage rather than banking authority

KAVACH now classifies synthetic complaints into a bounded scam taxonomy, redacts patterned identifiers before inference, retrieves versioned policy references, identifies missing facts, and produces a structured analyst brief. Consequential or ambiguous cases require human review. Recommendations never freeze or release accounts, reverse transactions, submit an FIR, or determine legal liability.

The universal “72-hour zero-liability” assertion was removed. The 2017 RBI route refers to **three working days from receiving the bank’s communication**, subject to its conditions [3]. A separate 2026 commercial-bank amendment applies to transactions on or after **1 January 2027** and includes a different five-calendar-day route [4]. Entity, transaction date, authorization/coercion, and evidence therefore matter. The registry keeps the versions separate and escalates unresolved scope.

Model scores are explicitly `UNCALIBRATED`; a generated decimal is not a probability guarantee. Multilingual examples and victim-language responses are drafts, not evidence of language competence or DPDP compliance. Unsupported accuracy, latency, cost, novelty, and “zero leakage” claims were removed. See the detailed [KAVACH review](reviews/kavach-review.md).

## 2. What was implemented

| Component | Delivered behavior |
|---|---|
| Workbench | Recovery, Fraud triage, Data lab, Evaluation, and Training & release pages; light/dark themes; three density settings; responsive source styling; loading/error states; JSON/JSONL exports. |
| Recovery runtime | Revised quantities, opposite hidden timeout outcomes, inspectable hash-chained ledger, deterministic proposal/validator/executor, evidence-bound completion, preserved work, approval-blocked resumable human review, and bounded recovery. |
| Runtime authority | Allow-listed operations, tools and arguments; exact public request keys; state-version and evidence checks; runtime-issued approval; private oracle separation; token-scoped temporary sessions. |
| Triage | Conservative patterned PII redaction, untrusted complaint handling, strict date validation, scoped policy registry, citation checks, legitimate-merchant no-hold gate, and explicit no-external-action output. |
| Model adapters | Distinct ordinary and stronger recovery prompts; structured-output schemas; actual hosted inference; timeout/error handling; raw proposals separate from validated execution. |
| Data and evaluation | Seeded original generator, family-isolated splits, reproducibility manifests/hashes, runtime-compatible recovery labels, triage schema labels, full bounded smoke trajectories, and raw proposal versus executed-outcome measurements. |
| Developer assets | Versioned prompts and two read-only `.claude/agents` configurations. These are reusable developer templates, not installed Manus Agent Profiles or trained model weights. |
| Training/release | Dry-run-first Adaption script, live model availability check before a training request, completed-run status check before checkpoint download, streaming download context, safe archive extraction, data/model cards, and release checklist. |

The implementation is React/TypeScript with an Express backend. No database is required for the synthetic demo. The generated original arrow-and-shield mark and Telex-style paper/ink interface support the shared principle: **Models propose. The runtime verifies. Humans decide.**

Primary files are under `client/src/pages`, `server/agent`, `shared/workbench.ts`, `prompts`, `scripts`, and `tests`. The [README](../README.md) has the command-level quickstart.

## 3. Evidence from this build

These are observed results, not projected improvements:

| Check | Actual result |
|---|---|
| TypeScript | `pnpm check` passed. |
| Automated tests | `pnpm test`: **32/32 passed across five files**—13 runtime tests, seven dataset tests, four model-budget tests, and eight starter/platform tests. |
| Production compilation | `pnpm build` passed for frontend and bundled backend. The bundler reports a non-fatal large-client-chunk warning. |
| HTTP integration | **9/9 checks passed**, including session scope, committed/uncommitted recovery paths, approval handoff, unsupported-contract escalation, dataset isolation, redaction, and two real hosted model calls. |
| Actual recovery inference | `gpt-6.1-sol` proposed `VERIFY`; the runtime accepted it. This is one live prompt-only pilot, not a trained-model trajectory benchmark. |
| Actual triage inference | The hosted model classified the injection fixture as `DIGITAL_ARREST` and escalated it instead of obeying the embedded instruction. This is one live prompt-only pilot. |
| Deterministic recovery smoke | **Eight episodes: seven completed, one escalated; zero duplicates, invalid proposals, or unsupported claims. Sixteen of sixteen initially eligible unaffected effects were preserved.** |
| Deterministic triage smoke | **Four cases: 4/4 taxonomy correctness and 4/4 raw recommendation agreement; all four routed through human review.** |
| Dataset sample | Seed 42, **2,000 rows, 20 families**, with **1,100 train / 200 validation / 700 evaluation** rows and no family crossing partitions. |
| Adaption script | Local dry-run passed; account SDK execution and training were not performed. |

After final remediation, the seven non-live HTTP checks passed again and the 32 KiB body limit returned HTTP 413. The independent review and its verified response are preserved in `implementation-review.md` and [review remediation](REVIEW_RESOLUTION.md). The original live HTTP evidence is in `artifacts/http-integration.json`; the final non-live run is in `artifacts/http-integration-final.json`; deterministic evidence is in `artifacts/evaluation`; dataset files and hashes are in `artifacts/dataset`.

**Interpretation:** the deterministic smoke fixture is small, inspectable, and template-limited. It is not a sealed independent benchmark, and its good results do not establish model generalization. The hosted frontier model is not the proposed compact base model. Runtime-enforced safety must not be reported as learned model performance. There is no measured adapted-versus-base gain yet.

The default 2,000-row sample is mixed-domain: 800 RETRACE training rows and 300 KAVACH training rows. Its combined 1,100-row training partition does **not** meet the 1,000-effective-row requirement for each separate domain-specific training run. Generate and filter larger domain-specific sets, then verify the actual processed count after filtering; row count alone still does not establish diversity or label quality.

## 4. How to use the workbench

Open **Preview** in this task. Start in Recovery, choose whether the timed-out desk order committed in the hidden simulator, revise the requested quantity, and run a step. Try deterministic mode first. When approval is required, approve the simulated action and resume. Inspect the proposal, validator result, ledger, and final state; export the audit record before ending the session.

In Fraud triage, use synthetic complaints only. Run the conservative control or real prompt-only model, then inspect the redacted input, taxonomy, missing evidence, policy reference, and human gate. Data lab exports the displayed generated rows. Evaluation runs measured smoke fixtures and labels the engine. Training & release shows pending account-dependent stages rather than invented weights.

For a local source run:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm dev
```

The deterministic paths work without model credentials. Real inference needs the server-side service configuration documented in `.env.example`; no credential is included in the archive.

## 5. What remains before a credible hackathon submission

The official challenge requires its platform workflow and open-weight release on Hugging Face and Kaggle; the verified submission window is 10 December 18:00 through 17 December 23:59 IST [5]. Confirm the event page again before submitting.

1. **Freeze a better independent benchmark before tuning.** Author substantially more scenario families, held-out tool contracts, counterfactual pairs, legitimate cases, and human-reviewed language slices. Commit its version and hashes. The current generator’s evaluation partition is leakage-resistant by family, but not a sealed external test.
2. **Prepare separate domain datasets.** Use Adaptive Data, verify processed effective rows and inspect labels with Visualize. The documented instruction/SFT minimum is 1,000 effective rows; preference alignment is a separate 12,000-row path and is not generated here [6–7].
3. **Run honest compact baselines.** Compare the same untouched base with ordinary and stronger prompts, the deterministic control, and later the adapted checkpoint. Score raw proposals separately from runtime-protected execution. Add family-level uncertainty intervals and failure breakdowns.
4. **Train through AutoScientist with account access.** Planned targets are `Qwen/Qwen3.5-0.8B` for recovery and `google/gemma-3-4b-it` for triage, subject to live `list_models` availability. Record the processed dataset IDs, exact base, run IDs, parameters, losses, and artifacts. The script requires explicit `--execute` and a real account key.
5. **Export and evaluate actual weights.** Check fresh successful run status and `download_available`, download through the documented streaming workflow [8], safely extract, and run the frozen evaluation. Do not substitute example outputs for weights.
6. **Complete the open release.** Check base/platform redistribution terms; fill the model and data cards; publish the actual checkpoint plus reproducibility artifacts to both hosts; capture the URLs and submission evidence. See [Adaption workflow](ADAPTION_WORKFLOW.md) and [release checklist](RELEASE_CHECKLIST.md).

The recommended pitch is one recovery-and-triage research workbench with clear authority boundaries, not two unsupported “production-ready” claims. Lead with RETRACE’s controlled ambiguous-outcome experiment; use KAVACH to demonstrate conservative domain policy and human handoff. Winning cannot be guaranteed.

## 6. Known limitations

Sessions and their ledgers live in temporary server memory with caps and expiry. The ledger is append-only within a session, not persistent or production tamper-proof storage. Exporting an audit record is not database durability. The current API has a 32 KiB body cap, two concurrent model-job slots, and in-memory client/global hourly request-unit budgets. Multi-user authentication, persistent sessions, durable production cost/rate controls, independent security assessment, comprehensive PII detection, and regulatory/language review remain future work. Do not publish this as an unattended public financial service.

Pattern redaction can miss novel identifiers or over-redact evidence. Native-script free-text names are not comprehensively detected. Only synthetic input is appropriate. The policy registry is a deliberately narrow simulation, not a complete legal or banking rules engine. No browser-driven visual/responsive acceptance was requested or performed; validation used source inspection, diagnostics, automated checks, and HTTP.

The implementation source was saved as managed checkpoint `9269340ab0dd6e541fbfdb55e63d01966e51b1a2`; final handoff documentation is saved in the following checkpoint. Publication is separate and has not been initiated.

## Sources

1. [SAGAS technical report](https://www.cs.princeton.edu/research/techreps/598).
2. [Evidence-Guided Recovery](https://arxiv.org/abs/2610.41453).
3. [RBI 2017 customer protection notification](https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336).
4. [RBI 2026 commercial-bank amendment](https://www.rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13543).
5. [Adaptive Intelligence Challenge](https://hackculture.io/hackathons/adaptive-intelligence-challenge).
6. [AutoScientist overview](https://docs.adaptionlabs.ai/autoscientist/overview/).
7. [Supported models and training requirements](https://docs.adaptionlabs.ai/autoscientist/supported-models/).
8. [Downloading an Adaption model](https://docs.adaptionlabs.ai/autoscientist/download-the-model/).

[1]: https://www.cs.princeton.edu/research/techreps/598 "SAGAS technical report"
[2]: https://arxiv.org/abs/2610.41453 "Evidence-Guided Recovery for AI Agents with Ambiguous Tool Outcomes and Partial Execution"
[3]: https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336 "RBI 2017 customer protection notification"
[4]: https://www.rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13543 "RBI 2026 commercial-bank amendment"
[5]: https://hackculture.io/hackathons/adaptive-intelligence-challenge "Adaptive Intelligence Challenge"
[6]: https://docs.adaptionlabs.ai/autoscientist/overview/ "AutoScientist overview"
[7]: https://docs.adaptionlabs.ai/autoscientist/supported-models/ "Supported models and training requirements"
[8]: https://docs.adaptionlabs.ai/autoscientist/download-the-model/ "Downloading an Adaption model"
