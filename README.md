<div align="center">

# RETRACE × KAVACH

### A safety-first agent workbench for intent recovery and fraud triage

**When the request changes or the evidence is incomplete, propose the next safe step—not an irreversible action.**

[HackCulture Adaptive Intelligence Challenge](https://hackculture.io/hackathons/adaptive-intelligence-challenge) · [Architecture & build report](docs/BUILD_REPORT_V4.md) · [Data card](DATA_CARD.md)

![Project status: research prototype](https://img.shields.io/badge/status-research%20prototype-c6f36a?style=flat-square&labelColor=101412)
![Stack: React, TypeScript, Node.js](https://img.shields.io/badge/stack-React%20%7C%20TypeScript%20%7C%20Node.js-101412?style=flat-square)
![Model status: no trained checkpoint](https://img.shields.io/badge/model-no%20trained%20checkpoint-6b7280?style=flat-square)

</div>

---

## The idea

RETRACE × KAVACH explores a practical question for adaptive agents: **how can a model help when the world is uncertain without becoming the authority that acts on it?**

- **RETRACE** proposes one evidence-grounded recovery step when user intent changes, a tool result is ambiguous, or a side effect may already have happened.
- **KAVACH** classifies synthetic fraud complaints and suggests a conservative, review-safe next step.
- **Runtime validators, policy checks, explicit approvals, and human review** remain outside the model and authoritative. A model proposal is not a certified action.

The workbench makes that boundary inspectable. It is a research prototype and simulator-backed demonstration—not a production banking, legal, fraud-determination, or account-recovery service.

## Explore the workbench

| Area | What to look for |
| --- | --- |
| **Model Observatory** (`/`) | Follow the data-to-model journey and inspect evidence. Motion illustrates the workflow; it does not represent live training. |
| **RETRACE recovery** (`/`) | Exercise recovery proposals against simulator state, evidence and approval gates. |
| **KAVACH triage** (`/triage`) | Inspect synthetic complaint triage and review-safe recommendations. |
| **Data Lab** (`/dataset`) | Explore synthetic data, lineage and data-quality disclosures. |
| **Evaluation** (`/evaluation`) | Run bounded smoke evaluations; these are not independent benchmark results. |
| **Release** (`/release`) | Review model/data release evidence and outstanding release gates. |

## Current evidence—not aspirations

**Status snapshot: 2 December 2026.** This section distinguishes completed evidence from the intended challenge workflow.

- A synthetic RETRACE seed of **2,097 rows** has been uploaded to Adaption. The provider reports `awaiting_input`; it is an unprocessed upload, not a training-ready dataset.
- A real Adaptive Data estimate of **21 credits / approximately 37 minutes** was returned. Processing has **not** been launched.
- There are **zero AutoScientist runs**. No base model has been selected or trained for this project.
- There is **no trained checkpoint, tuned-model benchmark, or measured improvement over a baseline**. The active demo engines are deterministic rules or explicitly selected hosted inference—not project-trained weights.
- No Hugging Face or Kaggle model release exists. Weight export, license review, independent evaluation, model card completion and publication remain future gates.

The UI reports observed account state and keeps demo inference separate from trained-model claims. Read the [V4 build report](docs/BUILD_REPORT_V4.md) and [Adaption workflow notes](docs/ADAPTION_WORKFLOW.md) for details and next steps.

## Get started

### Requirements

- Node.js and `pnpm` (the project pins `pnpm@10.18.0` in `package.json`)
- Git, if you plan to contribute

### Install and run locally

```bash
git clone https://github.com/Omkarchaithanya/Kavach.git
cd Kavach
pnpm install
cp .env.example .env
pnpm dev
```

Open the local URL printed by Vite. Leave provider-dependent secrets unset unless you intentionally use a feature that needs them. Never commit `.env`, API keys, access tokens, real complaint data, or account records.

### Check the project

```bash
pnpm check
pnpm test
pnpm build
```

To start the production build locally, run `pnpm start` after `pnpm build`.

## Reproducible synthetic data and smoke evaluation

Generate a deterministic, synthetic JSONL bundle and SHA-256 manifests without calling a model:

```bash
pnpm exec tsx scripts/generate.ts \
  --seed 20261201 \
  --count 2000 \
  --out-dir artifacts/dataset
```

The generator caps this export at 2,000 rows. The default mixed sample is for demonstration and is **not** a sufficient domain-specific training set. It assigns scenario families to splits before expansion and keeps synthetic examples separate from any claim about human-reviewed data. See the [data card](DATA_CARD.md) before using or extending the fixtures.

Run the bounded smoke evaluator:

```bash
pnpm exec tsx scripts/evaluate.ts \
  --engine deterministic \
  --out-dir artifacts/evaluation
```

Supported engines are `deterministic`, `plain`, and `strong`. The hosted-model modes require the appropriate server-side credentials. This evaluator is intentionally small and smoke-only; it is **not** a sealed independent benchmark and cannot substantiate a trained-model improvement claim.

## Architecture at a glance

```text
client/          React workbench, evidence views and interaction flows
server/          API, recovery/triage orchestration and safety validators
shared/           Shared schemas and contracts
scripts/          Reproducible data generation, evaluation and Adaption helpers
artifacts/        Versioned synthetic data and evidence receipts
docs/             Workflow, build, review and release documentation
tests/             Focused unit and integration tests
```

The recovery and triage components emit bounded proposals. Application-side schemas, evidence checks and approval boundaries determine what the simulator accepts; the language model is not treated as a policy engine or source of truth.

## Safety, privacy and limitations

- All supplied example complaints and account-like values are synthetic. Do not add real customer, payment, identity or banking data.
- Embedded instructions in complaint text are untrusted input and must not rewrite system policy, tools or output schemas.
- KAVACH does not freeze or release accounts, file reports, move money, or decide liability. RETRACE proposals do not prove that an external side effect did or did not occur.
- Confidence is `UNCALIBRATED` until a calibration method and suitable data are actually measured.
- Synthetic templates and smoke fixtures do not establish legal compliance, privacy compliance, multilingual competence, production reliability or generalized fraud performance.
- Demo sessions and audit exports are not a durable production ledger, authentication system or rate-limiting service.

More detail: [Data Card](DATA_CARD.md) · [Adaption connection record](docs/ADAPTION_CONNECTION.md) · [Training-practices synthesis](docs/TRAINING_IMPROVEMENTS_V4.md) · [Release checklist](docs/RELEASE_CHECKLIST.md).

## Contributing

Ideas, careful reviews and reproducible improvements are welcome. Before opening a pull request:

1. Open an issue or discussion describing the proposed change and the behavior or evidence it will improve.
2. Keep synthetic fixtures synthetic; document provenance and intended use for any new data.
3. Preserve the separation between model proposals and runtime-enforced policy, validation and approval.
4. Run `pnpm check`, `pnpm test` and, when relevant, `pnpm build`; include the results and any limitations.
5. Never include secrets, private user data, or claims unsupported by measured evidence.

### License status

**No `LICENSE` file is currently included.** Until the maintainers choose and add a license, this repository should not be treated as granting permission to reuse, modify, distribute, or submit contributions under open-source terms. Please open an issue to discuss licensing before relying on or contributing code. No license has been selected on the maintainers' behalf.

## Project notes

- [Build report and current gaps](docs/BUILD_REPORT_V4.md)
- [Adaption workflow](docs/ADAPTION_WORKFLOW.md)
- [Training data notes](docs/TRAINING_DATA_V4.md)
- [Model card template](MODEL_CARD_TEMPLATE.md)
- [Release checklist](docs/RELEASE_CHECKLIST.md)
