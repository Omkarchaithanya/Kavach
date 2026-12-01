import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type {
  ChallengeArtifact,
  ChallengeEvidence,
} from "../../shared/challenge";

const root = process.cwd();
const registry: {
  id: string;
  label: string;
  relative: string;
  kind: ChallengeArtifact["kind"];
}[] = [
  {
    id: "challenge-alignment",
    label: "Official brief → project capability",
    relative: "docs/CHALLENGE_ALIGNMENT.md",
    kind: "guide",
  },
  {
    id: "data-card",
    label: "Synthetic data card & limitations",
    relative: "DATA_CARD.md",
    kind: "guide",
  },
  {
    id: "open-source-research-v3",
    label: "Six-project research and original implementation rationale",
    relative: "docs/OPEN_SOURCE_RESEARCH_V3.md",
    kind: "guide",
  },
  {
    id: "build-report-v3",
    label: "Research-led v3 implementation and limitations",
    relative: "docs/BUILD_REPORT_RESEARCH_V3.md",
    kind: "guide",
  },
  {
    id: "integration-v3",
    label: "Actual v3 HTTP integration — no hosted calls",
    relative: "artifacts/http-integration-research-v3.json",
    kind: "evaluation",
  },
  {
    id: "stress-lab-v3",
    label: "Original deterministic causal stress evidence — not model accuracy",
    relative: "artifacts/stress-lab/result.json",
    kind: "evaluation",
  },
  {
    id: "stress-bundle-provenance-v3",
    label: "Actual bundled Stress Lab provenance checks",
    relative: "artifacts/stress-lab/bundle-provenance.json",
    kind: "evaluation",
  },
  {
    id: "review-resolution-v3",
    label: "V3 integration review finding and verified repair",
    relative: "docs/REVIEW_RESOLUTION_RESEARCH_V3.md",
    kind: "guide",
  },
  {
    id: "hygiene-summary",
    label: "Frozen-source training quarantine summary",
    relative: "artifacts/data-hygiene/summary.json",
    kind: "data",
  },
  {
    id: "retrace-hygiene-manifest",
    label: "RETRACE review-required candidate manifest",
    relative: "artifacts/data-hygiene/retrace/manifest.json",
    kind: "data",
  },
  {
    id: "kavach-hygiene-manifest",
    label: "KAVACH review-required candidate manifest",
    relative: "artifacts/data-hygiene/kavach/manifest.json",
    kind: "data",
  },
  {
    id: "retrace-hygiene-audit",
    label: "RETRACE exact and structural quarantine audit",
    relative: "artifacts/data-hygiene/retrace/audit.json",
    kind: "data",
  },
  {
    id: "kavach-hygiene-audit",
    label: "KAVACH exact and structural quarantine audit",
    relative: "artifacts/data-hygiene/kavach/audit.json",
    kind: "data",
  },
  {
    id: "retrace-training-candidate",
    label: "RETRACE original-train candidate — NOT training ready",
    relative: "artifacts/data-hygiene/retrace/train.candidate.jsonl",
    kind: "data",
  },
  {
    id: "kavach-training-candidate",
    label: "KAVACH original-train candidate — NOT training ready",
    relative: "artifacts/data-hygiene/kavach/train.candidate.jsonl",
    kind: "data",
  },
  {
    id: "retrace-manifest",
    label: "RETRACE frozen family manifest",
    relative: "artifacts/challenge-data/retrace/manifest.json",
    kind: "data",
  },
  {
    id: "kavach-manifest",
    label: "KAVACH frozen family manifest",
    relative: "artifacts/challenge-data/kavach/manifest.json",
    kind: "data",
  },
  {
    id: "retrace-generator",
    label: "Semantic generator & replay contracts",
    relative: "server/agent/datasetProfiles.ts",
    kind: "source",
  },
  {
    id: "intent-prompt",
    label: "Versioned intent task & schema",
    relative: "prompts/intent.ts",
    kind: "source",
  },
  {
    id: "smoke-evaluation",
    label: "Historical deterministic smoke — not compact baseline",
    relative: "artifacts/evaluation/summary.json",
    kind: "evaluation",
  },
  {
    id: "integration-v2",
    label: "Challenge experiment HTTP checks",
    relative: "artifacts/http-integration-challenge-v2.json",
    kind: "evaluation",
  },
  {
    id: "adaption-connection",
    label: "Verified read-only Adaption connection",
    relative: "artifacts/adaption/connection.json",
    kind: "guide",
  },
  {
    id: "adaptive-data",
    label: "Actual Adaptive Data processing receipt",
    relative: "artifacts/adaption/processed-dataset.json",
    kind: "data",
  },
  {
    id: "visualize",
    label: "Actual Visualize findings",
    relative: "artifacts/adaption/visualize-findings.json",
    kind: "evaluation",
  },
  {
    id: "autoscientist",
    label: "Actual AutoScientist training receipt",
    relative: "artifacts/adaption/training-run.json",
    kind: "evaluation",
  },
  {
    id: "compact-comparison",
    label: "Untouched compact base vs adapted benchmark",
    relative: "artifacts/adaption/compact-comparison.json",
    kind: "evaluation",
  },
  {
    id: "model-card",
    label: "Completed trained-model card — not template",
    relative: "artifacts/release/MODEL_CARD.md",
    kind: "guide",
  },
];
// Fixed allowlist only: never resolve a caller-supplied filesystem path.
export async function challengeArtifact(
  id: string
): Promise<{ bytes: Buffer; filename: string } | null> {
  const entry = registry.find(item => item.id === id);
  if (!entry) return null;
  try {
    return {
      bytes: await fs.readFile(path.join(root, entry.relative)),
      filename: path.basename(entry.relative),
    };
  } catch {
    return null;
  }
}
export async function challengeEvidence(): Promise<ChallengeEvidence> {
  const artifacts: ChallengeArtifact[] = await Promise.all(
    registry.map(async entry => {
      const file = await challengeArtifact(entry.id);
      return {
        id: entry.id,
        label: entry.label,
        kind: entry.kind,
        status: file ? "available" : "missing",
        sha256: file
          ? crypto.createHash("sha256").update(file.bytes).digest("hex")
          : null,
        href: file ? `/api/workbench/challenge/artifacts/${entry.id}` : null,
      };
    })
  );
  const dataProfiles: ChallengeEvidence["dataProfiles"] = await Promise.all(
    (["retrace", "kavach"] as const).map(async domain => {
      const artifact = artifacts.find(
        item => item.id === `${domain}-manifest`
      )!;
      const file = await challengeArtifact(`${domain}-manifest`);
      let counts = null;
      let generatedRows = null;
      if (file) {
        try {
          const parsed = JSON.parse(file.bytes.toString());
          counts = parsed.counts;
          generatedRows = parsed.rowCount;
        } catch {
          /* No invented fallback counts. */
        }
      }
      return {
        domain,
        counts,
        generatedRows,
        effectiveRowsAfterAdaptiveData: null,
        manifestSha256: artifact.sha256,
      };
    })
  );
  return {
    official: {
      title: "HackCulture · Adaptive Intelligence Challenge",
      theme: "Build, Customize & Release Your Model",
      sourceUrl:
        "https://hackculture.io/hackathons/adaptive-intelligence-challenge",
      guidanceUrl:
        "https://hackculture.io/blog/build-your-own-ai-model-adaptive-intelligence-challenge",
      submissionOpens: "2026-12-10T18:00:00+05:30",
      submissionCloses: "2026-12-17T23:59:00+05:30",
      participation: "individual",
      registrationStatus: "participant_reported",
    },
    thesis:
      "Teach a compact model to draft changed human intent and propose the next evidence-grounded recovery step after an ambiguous tool timeout. RETRACE is the original core use case; KAVACH tests conservative evidence gating in a separate synthetic triage application. Neither is an organizer-mandated track.",
    submissionComplete: false,
    criteria: [
      {
        id: "gain",
        title: "Measurable improvement over the base model",
        status: "pending",
        explanation:
          "No untouched compact-base or adapted checkpoint result exists. Deterministic controls and hosted frontier inference are harness evidence, not baseline gain.",
        artifactIds: ["compact-comparison"],
      },
      {
        id: "dataset",
        title: "Quality & originality of the adapted dataset",
        status: "partial",
        explanation:
          "Original profiles and frozen hashes exist. Training-only quarantine retains 961 RETRACE and 1,200 KAVACH review-required candidates. Held-out duplicate queues and semantic labels remain unresolved; no Adaptive Data effective-row receipt exists.",
        artifactIds: [
          "retrace-manifest",
          "kavach-manifest",
          "hygiene-summary",
          "retrace-hygiene-manifest",
          "kavach-hygiene-manifest",
          "data-card",
          "adaptive-data",
        ],
      },
      {
        id: "impact",
        title: "Real-world applicability & impact",
        status: "partial",
        explanation:
          "Working changed-intent and twin-world simulations preserve unrelated effects. KAVACH demonstrates redaction and review gating. These are synthetic demonstrations, not field-validated impact.",
        artifactIds: ["intent-prompt", "integration-v2"],
      },
      {
        id: "products",
        title: "Technical use of Adaptive Data, AutoScientist & Visualize",
        status: "partial",
        explanation:
          "Adaption account access and its live base-model catalog were verified read-only. Actual processing, row-backed Visualize analysis and training have not run.",
        artifactIds: [
          "adaption-connection",
          "adaptive-data",
          "visualize",
          "autoscientist",
        ],
      },
      {
        id: "release",
        title: "Open weights, documentation & reproducibility",
        status: "partial",
        explanation:
          "Reproducible source, prompts, manifests and tests exist. Genuine trained weights, final model card and releases on both mandatory hosts are missing.",
        artifactIds: ["retrace-generator", "model-card"],
      },
    ],
    pipeline: [
      {
        id: "author",
        label: "Author & freeze semantic data",
        status: dataProfiles.every(profile => profile.generatedRows !== null)
          ? "available"
          : "pending",
        detail:
          "Generated families and held-out split hashes. Only training rows may enter adaptation; generated count is not an effective-row guarantee.",
        href: "/dataset",
      },
      {
        id: "adaptive",
        label: "Adaptive Data",
        status: "pending",
        detail:
          "Connection verified; no dataset imported or processed. Estimate and inspect transformations before committing credits.",
        href: "https://docs.adaptionlabs.ai/adaptive-data-quickstart/",
      },
      {
        id: "visualize",
        label: "Visualize",
        status: "pending",
        detail:
          "Record row-backed failure and coverage findings inside Adaption. Local charts are not a substitute for this required product.",
        href: "https://adaptionlabs.ai/app",
      },
      {
        id: "baseline",
        label: "Test the untouched compact base",
        status: "pending",
        detail:
          "Freeze exact model revision, prompt and held-out task contracts before tuning.",
        href: "/evaluation",
      },
      {
        id: "train",
        label: "AutoScientist",
        status: "pending",
        detail:
          "Live training models discovered. Select a supported model and inspect configuration before a real credit-consuming run.",
        href: "https://docs.adaptionlabs.ai/autoscientist-quickstart/",
      },
      {
        id: "compare",
        label: "Measure base → adapted gain",
        status: "pending",
        detail:
          "Separate extraction accuracy, raw proposal errors, validator shielding and final oracle outcomes.",
        href: "/evaluation",
      },
      {
        id: "weights",
        label: "Release on Hugging Face + Kaggle",
        status: "pending",
        detail:
          "Actual weights on both hosts with license, model card and reproducibility evidence; no publication has occurred.",
        href: null,
      },
    ],
    artifacts,
    dataProfiles,
    compactBaseResult: null,
    adaptedResult: null,
    modelRelease: { huggingFace: null, kaggle: null },
    blockers: [
      "Review labels and unresolved held-out duplicate queues. RETRACE has only 961 retained training candidates; add original reviewed diversity, never pad counts.",
      "Run Adaptive Data and record real effective counts; complete Visualize findings.",
      "Measure an untouched supported compact base, then train and evaluate its genuine adapted weights.",
      "Release the actual load-tested weights on both Hugging Face and Kaggle after license checks.",
    ],
  };
}
