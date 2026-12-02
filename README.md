<div align="center">

# RETRACE <sup>×</sup> KAVACH

### THE EVIDENCE-FIRST AGENT LAB

**When the world changes, propose the next safe step. Never let a guess become an action.**

A hands-on research workbench for **intent recovery** and **synthetic fraud triage**—with the model kept inside a boundary that people can inspect.

[Explore the system](#the-system-in-one-glance) · [Take the tour](#choose-your-path) · [Run it locally](#run-the-workbench) · [Contribute](#pick-a-contribution-path) · [Check the evidence](#reality-check)

![Prototype](https://img.shields.io/badge/BUILD-research%20prototype-c6f36a?style=for-the-badge&labelColor=101412)
![Training](https://img.shields.io/badge/WEIGHTS-not%20trained-EDF2EA?style=for-the-badge&labelColor=101412)
![License](https://img.shields.io/badge/LICENSE-not%20added-f2c879?style=for-the-badge&labelColor=101412)

**Built for the [HackCulture Adaptive Intelligence Challenge](https://hackculture.io/hackathons/adaptive-intelligence-challenge).**

</div>

---

> **The design bet:** adaptive intelligence should improve a proposal—not quietly inherit permission to act.

## Choose your path

<details>
<summary><strong>01 · I want the two-minute product tour</strong></summary>

Start the app, then follow this loop:

1. **Observe** — On the home screen, inspect the Model Observatory. Its motion explains the intended data-to-model workflow; it is not a live training animation.
2. **Recover** — Explore RETRACE proposals under changed intent, uncertain outcomes and approval gates.
3. **Triage** — Open KAVACH and inspect how synthetic complaints become a cautious next-step recommendation.
4. **Challenge the evidence** — Visit Data Lab, Evaluation and Training & Release to inspect lineage, smoke checks and the unfinished release gates.

</details>

<details>
<summary><strong>02 · I want to understand the safety boundary</strong></summary>

Both agents propose. Application-side schemas, policy checks, evidence validation and approval boundaries decide what the simulator accepts. Complaint text is untrusted input. Neither agent is an autonomous financial actor or a source of legal truth.

</details>

<details>
<summary><strong>03 · I want to reproduce the data demo</strong></summary>

Use the deterministic generator and bounded smoke evaluator in [Reproducible experiments](#reproducible-experiments). The output is synthetic demonstration data—not a benchmark and not proof of model quality.

</details>

<details>
<summary><strong>04 · I want to help improve the project</strong></summary>

Pick a contribution lane in [Pick a contribution path](#pick-a-contribution-path). Start with an issue so the maintainer can agree on scope, evidence and data boundaries before implementation.

</details>

## The system in one glance

```mermaid
flowchart LR
    I[Changed intent<br/>and public evidence] --> R[RETRACE<br/>one recovery proposal]
    C[Synthetic complaint<br/>and transaction context] --> K[KAVACH<br/>triage proposal]
    R --> G[Runtime contract<br/>policy + evidence gates]
    K --> G
    G -->|Enough evidence; applicable checks pass| S[Bounded simulator outcome]
    G -->|Ambiguous, missing, or blocked| H[Clarify, escalate,<br/>or require approval]
    S -. no real-world action .-> X[No money moved<br/>No account frozen]
```

<sub>Two separate proposal paths. One non-negotiable boundary: model output is not authority.</sub>

## Choose a place to explore

| Workbench stop | What you can inspect | Local route |
|:--|:--|:--:|
| **01 / Observatory** | Data → training → evaluation story, with observed state separated from aspiration | `/` |
| **02 / RETRACE** | Recovery proposals, changing intent, side-effect uncertainty and approval gates | `/` |
| **03 / KAVACH** | Synthetic fraud triage and review-safe recommendations | `/triage` |
| **04 / Data Lab** | Synthetic examples, lineage and data-quality disclosures | `/dataset` |
| **05 / Evaluation** | Bounded smoke scenarios—not a sealed benchmark | `/evaluation` |
| **06 / Training & Release** | Dataset/model evidence and outstanding release checks | `/release` |

> **Tip:** the Observatory and RETRACE recovery canvas share the root route. Start at `/`, then use the in-app navigation to move between surfaces.

## Reality check

**Evidence snapshot · 2 December 2026.** This project is deliberately explicit about the difference between what exists and what the challenge ultimately asks participants to release.

| Evidence | Observed state |
|:--|:--|
| Adaption data import | **2,097 synthetic RETRACE rows uploaded**; provider status is `awaiting_input`, not processed or training-ready. |
| Adaptive Data | **21-credit estimate received**; processing has not been launched. |
| AutoScientist | **0 training runs**; no model candidate has been selected or trained for this project. |
| Model result | **No trained weights or measured baseline improvement.** Demo engines are rules or explicitly selected hosted inference, not our tuned checkpoint. |
| Public release | **No Hugging Face or Kaggle release.** Weight export, license review, independent evaluation and model card completion are still future gates. |

<details>
<summary><strong>Why make the unfinished parts so visible?</strong></summary>

A dataset upload is not processed training data. An estimate is not an executed job. A demo inference is not a trained model. A smoke test is not a competition benchmark. The app keeps these states distinct so reviewers can inspect evidence without being asked to trust a visual flourish.

Read the [V4 build report](docs/BUILD_REPORT_V4.md) and [Adaption workflow](docs/ADAPTION_WORKFLOW.md) for receipts, limitations and the remaining steps.

</details>

## Run the workbench

### Prerequisites

- Node.js
- `pnpm` (the repository pins `pnpm@10.18.0`)

### From clone to running app

```bash
git clone https://github.com/Omkarchaithanya/Kavach.git
cd Kavach
pnpm install
cp .env.example .env
pnpm dev
```

Open the local URL shown by Vite. Keep optional provider credentials empty unless you deliberately configure a feature that needs them. **Never commit `.env`, API keys, tokens, or real customer/account data.**

<details>
<summary><strong>Run checks or make a production build</strong></summary>

```bash
pnpm check
pnpm test
pnpm build
```

To run the production build locally after building, use `pnpm start`.

</details>

## Reproducible experiments

### Generate synthetic rows

This produces a deterministic JSONL bundle and SHA-256 manifests without calling a model:

```bash
pnpm exec tsx scripts/generate.ts \
  --seed 20261201 \
  --count 2000 \
  --out-dir artifacts/dataset
```

The generator caps this export at 2,000 rows. The default mixed sample is for demonstration; it is **not** a sufficient domain-specific training set. Scenario families are assigned to splits before expansion. All examples are synthetic and template-limited. Read the [Data Card](DATA_CARD.md) before using or extending them.

### Run the bounded smoke evaluator

```bash
pnpm exec tsx scripts/evaluate.ts \
  --engine deterministic \
  --out-dir artifacts/evaluation
```

Available engines: `deterministic`, `plain`, and `strong`. Hosted-model modes need the appropriate server-side credentials. This small smoke evaluator is **not** a sealed independent benchmark and cannot establish tuned-model improvement, calibration, production reliability or generalization.

<details>
<summary><strong>What counts as a real model result here?</strong></summary>

At minimum: processed data with traceable lineage; an explicitly selected licensed base model; a completed AutoScientist run; verified exported weights; a frozen, independent evaluation set; matched base-versus-adapted measurements; and a release card that documents limitations. None of those claims is implied by the current demo.

See the [release checklist](docs/RELEASE_CHECKLIST.md) and [model card template](MODEL_CARD_TEMPLATE.md).

</details>

## Pick a contribution path

**Good contributions make the evidence stronger, the boundary clearer, or the workflow easier to reproduce.** Open an [issue](https://github.com/Omkarchaithanya/Kavach/issues) first to align on scope.

<details>
<summary><strong>Documentation &amp; developer experience</strong></summary>

Improve setup instructions, explain a confusing route, fix broken documentation links, or make reproducible workflows easier to follow. Keep operational facts and account state dated.

</details>

<details>
<summary><strong>Safety &amp; agent behavior</strong></summary>

Add a focused test for intent changes, ambiguous side effects, evidence freshness, untrusted complaint instructions, policy applicability, escalation, or approval handling. Preserve the separation between raw proposals and validator-enforced outcomes.

</details>

<details>
<summary><strong>Data quality &amp; evaluation</strong></summary>

Improve synthetic scenario coverage, split integrity, duplicate review, schemas or evaluation reporting. Document provenance and limitations. Do not add real complaint or account data, and do not call generated fixtures human-validated.

</details>

<details>
<summary><strong>Adaption workflow &amp; model evidence</strong></summary>

Help make the Adaptive Data → AutoScientist → Visualize → release path reproducible. Keep held-out data out of training. Do not launch paid processing, training or publishing without explicit project-owner authorization.

</details>

### A useful pull request

1. Explain the problem and the behavior/evidence the change improves.
2. Keep the change focused; include tests for behavior changes.
3. Run `pnpm check` and `pnpm test`; run `pnpm build` when relevant.
4. State what you verified and what remains uncertain.
5. Remove secrets and private data from code, artifacts and screenshots.

## Safety &amp; privacy contract

- Every supplied complaint and account-like example is synthetic. Never add real customer, payment, identity, phone, address or banking data.
- Complaint text is untrusted. Embedded instructions must not change system policy, tools or output schemas.
- KAVACH does not freeze or release accounts, file reports, move money or decide liability.
- RETRACE suggestions do not prove that an external side effect happened—or did not happen.
- Confidence remains `UNCALIBRATED` until measured using an appropriate calibration method and data.
- Synthetic templates do not establish legal/compliance fitness, privacy compliance, multilingual competence or production reliability.
- Demo sessions and audit exports are not a durable ledger, authentication service or production rate limiter.

## Project map

<details>
<summary><strong>Expand the source tree guide</strong></summary>

| Path | Role |
|:--|:--|
| `client/` | React workbench and evidence views |
| `server/` | API, agent orchestration, validators and simulator logic |
| `shared/` | Shared types and contracts |
| `scripts/` | Dataset generation, evaluation and Adaption helpers |
| `artifacts/` | Synthetic datasets and evidence receipts |
| `docs/` | Build reports, workflow notes, training practices and release gates |
| `tests/` | Unit and integration tests |

</details>

## Read the evidence trail

<details>
<summary><strong>Build, data, training and release documents</strong></summary>

- [V4 build report](docs/BUILD_REPORT_V4.md)
- [Adaption workflow](docs/ADAPTION_WORKFLOW.md)
- [Adaption connection record](docs/ADAPTION_CONNECTION.md)
- [Training data notes](docs/TRAINING_DATA_V4.md)
- [Training-practices synthesis](docs/TRAINING_IMPROVEMENTS_V4.md)
- [Data Card](DATA_CARD.md)
- [Model Card template](MODEL_CARD_TEMPLATE.md)
- [Release checklist](docs/RELEASE_CHECKLIST.md)

</details>

## License status

**No license file has been added yet.** This README is designed in the style of an open-source project, but the repository is not yet formally licensed for open-source reuse or contributions. Until the maintainers choose and add a license, do not assume permission to reuse, modify or distribute this code. No license has been chosen on the maintainers' behalf.

---

<div align="center">

**RETRACE proposes. KAVACH flags. People and policies remain in the loop.**

[Back to top ↑](#retrace--kavach)

</div>
