import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Download,
  ExternalLink,
  FileCode2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import type { ChallengeEvidence } from "@shared/challenge";
import { api } from "@/lib/workbench";
import { ErrorNotice, Label, Panel, Status } from "@/components/WorkbenchUI";
import "@/components/ChallengeEvidence.css";
import "@/components/AgentSurfaces.css";

const requiredCriteria = [
  "Baseline gain",
  "Dataset quality & originality",
  "Applicability & impact",
  "Technical use of 3 products",
  "Open-release reproducibility",
];

function displayDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date) + " IST"
  );
}

function statusTone(status: "available" | "pending" | "partial") {
  return status === "available" ? ("green" as const) : ("amber" as const);
}

function ChallengeLoading() {
  return (
    <div className="challenge-loading" aria-label="Loading challenge evidence">
      <div className="challenge-loading-bar" />
      <div className="challenge-loading-bar" />
      <div className="challenge-loading-bar" />
    </div>
  );
}

function CriterionRows({ evidence }: { evidence: ChallengeEvidence }) {
  return (
    <div className="challenge-criteria">
      {requiredCriteria.map((fallbackTitle, index) => {
        const criterion = evidence.criteria[index];
        const title = criterion?.title || fallbackTitle;
        const status = criterion?.status || "pending";
        return (
          <div
            className="challenge-criterion"
            key={criterion?.id || fallbackTitle}
          >
            <span className="challenge-criterion-index">0{index + 1}</span>
            <div>
              <h3>{title}</h3>
              <p>
                {criterion?.explanation ||
                  "No evidence record returned for this criterion."}
              </p>
              {criterion?.artifactIds.length ? (
                <small>
                  linked artifacts: {criterion.artifactIds.join(", ")}
                </small>
              ) : (
                <small>linked artifacts: none recorded</small>
              )}
            </div>
            <Status tone={statusTone(status)}>
              {status === "partial" ? "Partial" : "Pending"}
            </Status>
          </div>
        );
      })}
    </div>
  );
}

function Pipeline({ evidence }: { evidence: ChallengeEvidence }) {
  return (
    <div className="challenge-pipeline">
      {evidence.pipeline.map(stage => (
        <div className="challenge-pipeline-row" key={stage.id}>
          {stage.status === "available" ? (
            <CheckCircle2 size={16} />
          ) : (
            <ShieldAlert size={16} />
          )}
          <div>
            <strong>{stage.label}</strong>
            <p>{stage.detail}</p>
            {stage.href && (
              <a
                href={stage.href.startsWith("/") ? stage.href : stage.href}
                target={stage.href.startsWith("/") ? undefined : "_blank"}
                rel={stage.href.startsWith("/") ? undefined : "noreferrer"}
              >
                {stage.href.startsWith("/")
                  ? "Open internal evidence"
                  : "Open product guidance"}{" "}
                <ExternalLink size={12} />
              </a>
            )}
          </div>
          <Status tone={statusTone(stage.status)}>
            {stage.status === "available" ? "Available" : "Pending"}
          </Status>
        </div>
      ))}
    </div>
  );
}

function ArtifactLedger({ evidence }: { evidence: ChallengeEvidence }) {
  return (
    <div className="challenge-artifacts">
      {evidence.artifacts.length === 0 && (
        <p className="challenge-section-intro">
          No artifact records returned by the API.
        </p>
      )}
      {evidence.artifacts.map(artifact => (
        <div className="challenge-artifact-row" key={artifact.id}>
          {artifact.status === "available" ? (
            <CheckCircle2 size={16} />
          ) : (
            <ClipboardCheck size={16} />
          )}
          <div>
            <strong>{artifact.label}</strong>
            <p>
              {artifact.kind} artifact ·{" "}
              {artifact.status === "available"
                ? "available for inspection"
                : "required evidence is still missing"}
            </p>
            <code>SHA-256: {artifact.sha256 || "unknown"}</code>
            {artifact.status === "available" && (
              <a
                className="challenge-artifact-link"
                href={`/api/workbench/challenge/artifacts/${encodeURIComponent(artifact.id)}`}
                target="_blank"
                rel="noreferrer"
              >
                Download artifact <Download size={12} />
              </a>
            )}
          </div>
          <Status tone={artifact.status === "available" ? "green" : "amber"}>
            {artifact.status === "available" ? "Available" : "Pending"}
          </Status>
        </div>
      ))}
    </div>
  );
}

function DataProfiles({ evidence }: { evidence: ChallengeEvidence }) {
  return (
    <div className="challenge-profiles">
      {evidence.dataProfiles.map(profile => (
        <div className="challenge-profile-row" key={profile.domain}>
          <Code2 size={16} />
          <div>
            <strong>
              {profile.domain === "retrace" ? "RETRACE" : "KAVACH"}
            </strong>
            <p>
              {profile.counts
                ? `${profile.counts.train} train · ${profile.counts.validation} validation · ${profile.counts.evaluation} evaluation`
                : "effective counts unknown"}{" "}
              · generated rows {profile.generatedRows ?? "unknown"} · after
              Adaptive Data{" "}
              {profile.effectiveRowsAfterAdaptiveData ?? "unknown"}
            </p>
            <code>manifest SHA-256: {profile.manifestSha256 || "unknown"}</code>
          </div>
        </div>
      ))}
      <div className="challenge-profile-row">
        <Code2 size={16} />
        <div>
          <strong>Compact base result</strong>
          <p>unknown · no baseline comparison returned</p>
        </div>
        <Status tone="amber">Pending</Status>
      </div>
      <div className="challenge-profile-row">
        <Code2 size={16} />
        <div>
          <strong>Adapted result</strong>
          <p>unknown · no trained checkpoint comparison returned</p>
        </div>
        <Status tone="amber">Pending</Status>
      </div>
    </div>
  );
}

function ReleaseHosts({ evidence }: { evidence: ChallengeEvidence }) {
  return (
    <div className="challenge-release-hosts">
      <div className="challenge-host-row">
        <ExternalLink size={16} />
        <div>
          <strong>Hugging Face</strong>
          <p>
            {evidence.modelRelease.huggingFace
              ? "Release recorded by API."
              : "No open-weight release recorded."}
          </p>
        </div>
        <Status tone={evidence.modelRelease.huggingFace ? "green" : "amber"}>
          {evidence.modelRelease.huggingFace ? "Available" : "Missing"}
        </Status>
      </div>
      <div className="challenge-host-row">
        <ExternalLink size={16} />
        <div>
          <strong>Kaggle</strong>
          <p>
            {evidence.modelRelease.kaggle
              ? "Release recorded by API."
              : "No open-weight release recorded."}
          </p>
        </div>
        <Status tone={evidence.modelRelease.kaggle ? "green" : "amber"}>
          {evidence.modelRelease.kaggle ? "Available" : "Missing"}
        </Status>
      </div>
    </div>
  );
}

export default function Release() {
  const [evidence, setEvidence] = useState<ChallengeEvidence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEvidence(await api.challenge());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Challenge evidence could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="challenge-page release-page agent-surface-page">
      <div className="page-heading">
        <div>
          <Label>05 / challenge evidence</Label>
          <h1>
            Make the entry
            <br />
            <em>inspectable.</em>
          </h1>
          <p>
            One board for what the official brief requires, what this harness
            currently proves, and what still needs a real Adaption account and
            trained release.
          </p>
        </div>
        <div className="challenge-heading-note">
          <Status tone="amber">Submission incomplete</Status>
          <span className="mono">DEC 10 18:00 → DEC 17 23:59 IST</span>
          <span>Individual · immutable submission window</span>
        </div>
      </div>
      <ErrorNotice error={error} />
      {loading && !evidence ? (
        <Panel title="Actual pipeline & proof state" number="A">
          <ChallengeLoading />
        </Panel>
      ) : evidence ? (
        <>
          <Panel
            title="Actual pipeline & proof state"
            number="A"
            className="release-pipeline-panel"
            actions={
              <button
                className="button-secondary challenge-refresh"
                onClick={() => void load()}
                disabled={loading}
              >
                <RefreshCw size={14} className={loading ? "spin" : ""} />{" "}
                Refresh evidence
              </button>
            }
          >
            <div className="release-proof-intro">
              <div>
                <Label>Observed from the challenge evidence API</Label>
                <h2>Proof path, not a readiness score.</h2>
                <p>
                  Each stage below reports whether an inspectable record exists.
                  Pending stages are not simulated, and no trained weights or
                  account completion is inferred from local files.
                </p>
              </div>
              <Status tone="amber">
                {evidence.submissionComplete
                  ? "Submission complete"
                  : "Submission incomplete"}
              </Status>
            </div>
            <Pipeline evidence={evidence} />
            <div className="release-blockers">
              <Label>Current blockers returned by API</Label>
              {evidence.blockers.length ? (
                <ul>
                  {evidence.blockers.map(blocker => (
                    <li key={blocker}>{blocker}</li>
                  ))}
                </ul>
              ) : (
                <p>
                  No blocker record returned; submissionComplete remains false.
                </p>
              )}
            </div>
          </Panel>
          <Panel
            title="Official brief &amp; boundary"
            number="B"
            className="challenge-hero-panel release-brief-panel"
          >
            <div className="challenge-hero-grid">
              <div className="challenge-hero-copy">
                <Label>{evidence.official.title}</Label>
                <h2>{evidence.official.theme}</h2>
                <p>{evidence.thesis}</p>
                <p>
                  This project is the custom model harness for learned intent
                  and evidence next-step, with KAVACH applying conservative
                  gates. A local source file or manifest is not Adaptive Data
                  processing, and prompt-only or deterministic behaviour is not
                  a trained compact model.
                </p>
              </div>
              <div className="challenge-hero-aside">
                <dl className="challenge-meta-list">
                  <div>
                    <dt>Entry</dt>
                    <dd>{evidence.official.participation}</dd>
                  </div>
                  <div>
                    <dt>Registration</dt>
                    <dd>
                      <Status tone="amber">
                        {evidence.official.registrationStatus}
                      </Status>
                    </dd>
                  </div>
                  <div>
                    <dt>Submission</dt>
                    <dd className="challenge-deadline">
                      {displayDate(evidence.official.submissionOpens)}
                      <br />
                      to {displayDate(evidence.official.submissionCloses)}
                    </dd>
                  </div>
                  <div>
                    <dt>Weights</dt>
                    <dd>Hugging Face + Kaggle required</dd>
                  </div>
                </dl>
              </div>
            </div>
            <div className="challenge-hero-actions">
              <a
                className="button-secondary"
                href={evidence.official.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Official challenge brief <ExternalLink size={14} />
              </a>
              <a
                className="button-secondary"
                href={evidence.official.guidanceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Official Adaption guidance <ExternalLink size={14} />
              </a>
            </div>
          </Panel>
          <div className="release-board-grid">
            <Panel title="Five unweighted criteria" number="C">
              <p className="challenge-section-intro">
                The board reports the API’s evidence state. Partial means
                something inspectable exists; pending means the required proof
                is absent. No readiness score or outcome guarantee is inferred.
              </p>
              <CriterionRows evidence={evidence} />
            </Panel>
            <div className="release-side-stack">
              <Panel title="Actual artifacts" number="D">
                <ArtifactLedger evidence={evidence} />
              </Panel>
              <details className="release-disclosure">
                <summary>
                  <span>Data &amp; model comparison</span>
                  <small>Counts, manifests, and missing model results</small>
                </summary>
                <Panel title="Data &amp; model comparison" number="E">
                  <DataProfiles evidence={evidence} />
                </Panel>
              </details>
              <details className="release-disclosure">
                <summary>
                  <span>Dual-host release</span>
                  <small>Open-weight destinations</small>
                </summary>
                <Panel title="Dual-host release" number="F">
                  <ReleaseHosts evidence={evidence} />
                </Panel>
              </details>
            </div>
          </div>
          <details className="release-disclosure release-reproducibility">
            <summary>
              <span>Reproducibility path</span>
              <small>
                Commands and product guidance · no fabricated training proof
              </small>
            </summary>
            <Panel
              title="Reproducibility path"
              number="G"
              className="challenge-command-panel"
            >
              <div className="challenge-command-grid">
                <div>
                  <Label>
                    <FileCode2 size={14} /> Repository commands
                  </Label>
                  <pre>{`pnpm install --frozen-lockfile
pnpm dev
pnpm check && pnpm test

# Reproducible synthetic data
pnpm exec tsx scripts/generate_profiles.ts --domain all --seed 20261201
# Import ONLY sft/train.jsonl; preserve held-out partitions

# Explicit deterministic control
pnpm exec tsx scripts/evaluate.ts --engine deterministic

# Inspect the Adaption training entrypoint
python3 scripts/adaption_train.py --help`}</pre>
                </div>
                <div>
                  <p>
                    These commands reproduce the application harness and
                    authored fixtures. They do not manufacture Adaptive Data, a
                    trained checkpoint, baseline gain, or host releases.
                  </p>
                  <div className="challenge-command-links">
                    <a
                      href="https://adaptionlabs.ai/adaptive-data"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Adaptive Data <ExternalLink size={12} />
                    </a>
                    <a
                      href="https://docs.adaptionlabs.ai/autoscientist/supported-models/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      AutoScientist models <ExternalLink size={12} />
                    </a>
                    <a
                      href="https://docs.adaptionlabs.ai/autoscientist/download-the-model/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download model guidance <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>
              <div className="challenge-account-note">
                <AlertTriangle size={16} />
                <span>
                  A real Adaption account and actual training run are required
                  to complete Adaptive Data → AutoScientist → Visualize. The
                  official submission is individual and immutable during the
                  stated window.
                </span>
              </div>
            </Panel>
          </details>
        </>
      ) : null}
    </div>
  );
}
