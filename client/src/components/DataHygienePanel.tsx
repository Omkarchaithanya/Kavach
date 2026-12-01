import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Fingerprint,
  Hash,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import "@/components/DataHygienePanel.css";

type Domain = "retrace" | "kavach";
type AuditSplit = "train" | "validation" | "evaluation";
type HeldoutSplit = "validation" | "evaluation";

type Digest = {
  sha256?: unknown;
  bytes?: unknown;
  rows?: unknown;
};

type DuplicateSummary = {
  duplicateGroupCount?: unknown;
  rowsInGroups?: unknown;
  duplicateRows?: unknown;
};

type CrossSplitSummary = {
  groupCount?: unknown;
  rowsInGroups?: unknown;
  trainRowsInGroups?: unknown;
};

type HeldoutOverlapCheck = {
  sourceRows?: unknown;
  candidateRowsWithExactPromptOverlap?: unknown;
  candidateRowsWithStructuralPromptOverlap?: unknown;
  candidateRowsWithStructuralSignatureOverlap?: unknown;
  exactPromptGroupCount?: unknown;
  structuralPromptGroupCount?: unknown;
  unchangedSourceBytes?: unknown;
};

type PublicTrainingCandidate = {
  candidateDigest?: Digest;
  uniqueRemovedCount?: unknown;
  reasonCounts?: Record<string, unknown>;
};

type PublicAudit = {
  sourceRows?: unknown;
  sourceCounts?: Partial<Record<AuditSplit, unknown>>;
  sourceDigests?: Partial<Record<AuditSplit | "all", Digest>>;
  exactPrompt?: DuplicateSummary;
  structuralPrompt?: DuplicateSummary;
  crossSplitExactPrompt?: CrossSplitSummary;
  crossSplitStructuralPrompt?: CrossSplitSummary;
  conflictingCompletions?: {
    exactPromptGroupCount?: unknown;
    structuralPromptGroupCount?: unknown;
  };
  trainingCandidate?: PublicTrainingCandidate;
  heldoutOverlapChecks?: Partial<Record<HeldoutSplit, HeldoutOverlapCheck>>;
  exportStatus?: unknown;
  trainingReadiness?: unknown;
  effectiveRowsAfterAdaptiveData?: unknown;
  humanSemanticLabelReview?: unknown;
  warnings?: unknown;
};

type PublicManifest = {
  schema?: unknown;
  domain?: unknown;
  candidateRows?: unknown;
  candidateSha256?: unknown;
  sourceDigests?: Partial<Record<AuditSplit | "all", Digest>>;
  exportStatus?: unknown;
  trainingReadiness?: unknown;
  effectiveRowsAfterAdaptiveData?: unknown;
  humanSemanticLabelReview?: unknown;
  note?: unknown;
};

type HygienePayload = {
  domain: Domain;
  manifest: PublicManifest;
  audit: PublicAudit;
  summary?: Record<string, unknown>;
};

type HygieneState = {
  status: "loading" | "ready" | "error";
  payload: HygienePayload | null;
  error: string | null;
};

const SPLITS: AuditSplit[] = ["train", "validation", "evaluation"];
const HELDOUT_SPLITS: HeldoutSplit[] = ["validation", "evaluation"];
const DOCUMENTED_SFT_MINIMUM = 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatNumber(value: number | null): string {
  return value === null ? "—" : new Intl.NumberFormat("en-US").format(value);
}

function formatHash(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (isRecord(value) && typeof value.sha256 === "string") return value.sha256;
  return null;
}

function formatStatus(value: unknown): string {
  return typeof value === "string" && value.length > 0
    ? value.replaceAll("_", " ")
    : "—";
}

function shortHash(value: string | null): string {
  return value && value.length > 22
    ? `${value.slice(0, 12)}…${value.slice(-8)}`
    : (value ?? "—");
}

function domainName(domain: Domain): string {
  return domain === "retrace" ? "RETRACE" : "KAVACH";
}

function decodePayload(value: unknown, expectedDomain: Domain): HygienePayload {
  if (!isRecord(value) || !isRecord(value.manifest) || !isRecord(value.audit)) {
    throw new Error(
      "The hygiene endpoint returned an incomplete audit payload."
    );
  }
  if (value.domain !== expectedDomain) {
    throw new Error("The hygiene response did not match the selected domain.");
  }
  return {
    domain: expectedDomain,
    manifest: value.manifest as PublicManifest,
    audit: value.audit as PublicAudit,
    summary: isRecord(value.summary) ? value.summary : undefined,
  };
}

function Metric({
  label,
  value,
  note,
  accent = false,
}: {
  label: string;
  value: string;
  note: string;
  accent?: boolean;
}) {
  return (
    <article
      className={`data-hygiene-panel__metric${accent ? " is-accent" : ""}`}
    >
      <span className="data-hygiene-panel__label">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function PairValue({
  exact,
  structural,
}: {
  exact: unknown;
  structural: unknown;
}) {
  return (
    <span className="data-hygiene-panel__pair-value">
      <b>{formatNumber(asNumber(exact))}</b> exact
      <i aria-hidden="true">·</i>
      <b>{formatNumber(asNumber(structural))}</b> structural
    </span>
  );
}

export default function DataHygienePanel({ domain }: { domain: Domain }) {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<HygieneState>({
    status: "loading",
    payload: null,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 30_000);

    setState({ status: "loading", payload: null, error: null });

    fetch(`/api/workbench/dataset/hygiene?domain=${domain}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async response => {
        let body: unknown = null;
        try {
          body = await response.json();
        } catch {
          throw new Error("The hygiene endpoint returned unreadable JSON.");
        }
        if (!response.ok) {
          const errorBody = isRecord(body) ? body : {};
          const message =
            typeof errorBody.error === "string"
              ? errorBody.error
              : typeof errorBody.message === "string"
                ? errorBody.message
                : `Hygiene request failed (${response.status}).`;
          throw new Error(message);
        }
        return decodePayload(body, domain);
      })
      .then(payload => {
        if (active) setState({ status: "ready", payload, error: null });
      })
      .catch(cause => {
        if (
          !active ||
          (cause instanceof DOMException && cause.name === "AbortError")
        )
          return;
        setState({
          status: "error",
          payload: null,
          error:
            cause instanceof Error
              ? cause.message
              : "The frozen hygiene audit could not be loaded.",
        });
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [domain, retry]);

  const payload = state.payload;
  const audit = payload?.audit;
  const manifest = payload?.manifest;

  const sourceTrainRows =
    asNumber(audit?.sourceCounts?.train) ??
    asNumber(audit?.sourceDigests?.train?.rows) ??
    asNumber(manifest?.sourceDigests?.train?.rows);
  const retainedRows =
    asNumber(audit?.trainingCandidate?.candidateDigest?.rows) ??
    asNumber(manifest?.candidateRows);
  const removedRows =
    asNumber(audit?.trainingCandidate?.uniqueRemovedCount) ??
    (sourceTrainRows !== null && retainedRows !== null
      ? sourceTrainRows - retainedRows
      : null);
  const heldoutSummary = useMemo(() => {
    if (!audit?.heldoutOverlapChecks) return null;
    let duplicateGroups = 0;
    let retainedOverlapRows = 0;
    for (const split of HELDOUT_SPLITS) {
      const check = audit.heldoutOverlapChecks?.[split];
      if (!check) return null;
      const values = [
        check.exactPromptGroupCount,
        check.structuralPromptGroupCount,
        check.candidateRowsWithExactPromptOverlap,
        check.candidateRowsWithStructuralPromptOverlap,
        check.candidateRowsWithStructuralSignatureOverlap,
      ].map(asNumber);
      if (values.some(value => value === null)) return null;
      duplicateGroups += (values[0] ?? 0) + (values[1] ?? 0);
      retainedOverlapRows +=
        (values[2] ?? 0) + (values[3] ?? 0) + (values[4] ?? 0);
    }
    return { duplicateGroups, retainedOverlapRows };
  }, [audit?.heldoutOverlapChecks]);

  const sourceDigest = (split: AuditSplit | "all") =>
    audit?.sourceDigests?.[split] ?? manifest?.sourceDigests?.[split];
  const candidateHash =
    formatHash(audit?.trainingCandidate?.candidateDigest) ??
    formatHash(manifest?.candidateSha256);
  const candidateHref = `/api/workbench/challenge/artifacts/${domain}-training-candidate`;
  const manifestHref = `/api/workbench/challenge/artifacts/${domain}-hygiene-manifest`;
  const readinessStatus = formatStatus(
    audit?.trainingReadiness ?? manifest?.trainingReadiness
  );
  const exportStatus = formatStatus(
    audit?.exportStatus ?? manifest?.exportStatus
  );
  const effectiveRows =
    audit?.effectiveRowsAfterAdaptiveData ??
    manifest?.effectiveRowsAfterAdaptiveData;
  const reviewStatus = formatStatus(
    audit?.humanSemanticLabelReview ?? manifest?.humanSemanticLabelReview
  );
  const thresholdWarning =
    domain === "retrace" &&
    retainedRows !== null &&
    retainedRows < DOCUMENTED_SFT_MINIMUM;

  if (state.status === "loading") {
    return (
      <section
        className="data-hygiene-panel"
        aria-labelledby="data-hygiene-title"
      >
        <div className="data-hygiene-panel__loading" role="status">
          <RefreshCw
            className="data-hygiene-panel__spin"
            size={18}
            aria-hidden="true"
          />
          <div>
            <span className="data-hygiene-panel__label">
              frozen-source hygiene
            </span>
            <h2 id="data-hygiene-title">
              Loading the {domainName(domain)} audit…
            </h2>
            <p>Reading the review-only 20261201 manifest and audit payload.</p>
          </div>
        </div>
      </section>
    );
  }

  if (state.status === "error" || !payload || !audit || !manifest) {
    return (
      <section
        className="data-hygiene-panel"
        aria-labelledby="data-hygiene-title"
      >
        <div className="data-hygiene-panel__error" role="alert">
          <AlertCircle size={19} aria-hidden="true" />
          <div>
            <span className="data-hygiene-panel__label">
              frozen-source hygiene
            </span>
            <h2 id="data-hygiene-title">
              Audit unavailable for {domainName(domain)}
            </h2>
            <p>{state.error ?? "No hygiene audit was returned."}</p>
            <button
              className="data-hygiene-panel__secondary-button"
              type="button"
              onClick={() => setRetry(value => value + 1)}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Retry audit
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="data-hygiene-panel"
      aria-labelledby="data-hygiene-title"
    >
      <header className="data-hygiene-panel__head">
        <div>
          <span className="data-hygiene-panel__label">
            04 / data hygiene · deterministic audit
          </span>
          <h2 id="data-hygiene-title">
            Freeze the boundary before any handoff.
          </h2>
          <p>
            This panel audits the frozen default <code>20261201</code> sources.
            The current generator seed does not filter this view, and no rows
            are rewritten here.
          </p>
        </div>
        <div className="data-hygiene-panel__head-status">
          <span className="data-hygiene-panel__domain-mark">
            {domainName(domain)}
          </span>
          <span className="data-hygiene-panel__status data-hygiene-panel__status--amber">
            <i /> {exportStatus}
          </span>
        </div>
      </header>

      <div className="data-hygiene-panel__body">
        <div
          className="data-hygiene-panel__metrics"
          aria-label="Hygiene counts"
        >
          <Metric
            label="Retained candidate"
            value={`${formatNumber(retainedRows)} / ${formatNumber(sourceTrainRows)}`}
            note="original train rows · review candidate"
            accent
          />
          <Metric
            label="Removed from candidate"
            value={formatNumber(removedRows)}
            note="quarantined by deterministic audit"
          />
          <Metric
            label="Exact prompt queue"
            value={formatNumber(
              asNumber(audit.exactPrompt?.duplicateGroupCount)
            )}
            note={`${formatNumber(asNumber(audit.exactPrompt?.duplicateRows))} duplicate rows`}
          />
          <Metric
            label="Structural queue"
            value={formatNumber(
              asNumber(audit.structuralPrompt?.duplicateGroupCount)
            )}
            note={`${formatNumber(asNumber(audit.structuralPrompt?.duplicateRows))} duplicate rows`}
          />
          <Metric
            label="Conflicting queue"
            value={`${formatNumber(asNumber(audit.conflictingCompletions?.exactPromptGroupCount))} / ${formatNumber(asNumber(audit.conflictingCompletions?.structuralPromptGroupCount))}`}
            note="exact / structural groups"
          />
          <Metric
            label="Cross-split queue"
            value={`${formatNumber(asNumber(audit.crossSplitExactPrompt?.groupCount))} / ${formatNumber(asNumber(audit.crossSplitStructuralPrompt?.groupCount))}`}
            note="exact / structural groups"
          />
        </div>

        <div className="data-hygiene-panel__columns">
          <div className="data-hygiene-panel__column">
            <div className="data-hygiene-panel__subhead">
              <div>
                <span className="data-hygiene-panel__label">
                  candidate decision
                </span>
                <h3>
                  Retain original rows. Quarantine only what the audit flags.
                </h3>
              </div>
              <Fingerprint size={20} aria-hidden="true" />
            </div>
            <div
              className="data-hygiene-panel__ratio"
              aria-label="Retained candidate ratio"
            >
              <div
                className="data-hygiene-panel__ratio-track"
                aria-hidden="true"
              >
                <span
                  style={{
                    width:
                      sourceTrainRows && retainedRows !== null
                        ? `${Math.min(100, Math.max(0, (retainedRows / sourceTrainRows) * 100))}%`
                        : "0%",
                  }}
                />
              </div>
              <div>
                <b>{formatNumber(retainedRows)} retained</b>
                <span>
                  {formatNumber(removedRows)} removed · source train remains
                  unchanged
                </span>
              </div>
            </div>
            <dl className="data-hygiene-panel__details">
              <div>
                <dt>Removed reasons</dt>
                <dd>
                  <span>held-out overlap</span>
                  <b>
                    {formatNumber(
                      asNumber(
                        audit.trainingCandidate?.reasonCounts
                          ?.heldout_exact_prompt_overlap
                      )
                    )}
                  </b>
                  <span>structural duplicate</span>
                  <b>
                    {formatNumber(
                      asNumber(
                        audit.trainingCandidate?.reasonCounts
                          ?.duplicate_structural_signature_within_train
                      )
                    )}
                  </b>
                </dd>
              </div>
              <div>
                <dt>Candidate hash</dt>
                <dd>
                  <code>{shortHash(candidateHash)}</code>
                </dd>
              </div>
              <div>
                <dt>Candidate bytes</dt>
                <dd>
                  {formatNumber(
                    asNumber(audit.trainingCandidate?.candidateDigest?.bytes)
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="data-hygiene-panel__column data-hygiene-panel__column--boundary">
            <div className="data-hygiene-panel__subhead">
              <div>
                <span className="data-hygiene-panel__label">
                  training boundary
                </span>
                <h3>Review required. Not training ready.</h3>
              </div>
              <ShieldAlert size={20} aria-hidden="true" />
            </div>
            <div className="data-hygiene-panel__status-stack">
              <div>
                <span>Export status</span>
                <b>{exportStatus}</b>
              </div>
              <div>
                <span>Training readiness</span>
                <b>{readinessStatus}</b>
              </div>
              <div>
                <span>Adaptive Data effective rows</span>
                <b>
                  {effectiveRows === null
                    ? "null · not processed"
                    : formatNumber(asNumber(effectiveRows))}
                </b>
              </div>
              <div>
                <span>Semantic label review</span>
                <b>{reviewStatus}</b>
              </div>
            </div>
            <p className="data-hygiene-panel__boundary-note">
              Generated or retained counts do not establish an effective SFT
              count. The candidate is a review artifact, not a green “ready”
              signal.
            </p>
            {thresholdWarning && (
              <div className="data-hygiene-panel__warning">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  RETRACE retained rows are below the documented{" "}
                  {formatNumber(DOCUMENTED_SFT_MINIMUM)}-row SFT effective
                  minimum. Do not pad with copied examples.
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="data-hygiene-panel__audit-block">
          <div className="data-hygiene-panel__subhead">
            <div>
              <span className="data-hygiene-panel__label">
                held-out integrity
              </span>
              <h3>
                {heldoutSummary === null
                  ? "Retained prompt overlap versus held-outs — audited signatures only."
                  : heldoutSummary.retainedOverlapRows === 0
                    ? "Zero retained prompt overlap versus held-outs — audited signatures only."
                    : `${formatNumber(heldoutSummary.retainedOverlapRows)} retained overlap rows versus held-outs — audited signatures only.`}
              </h3>
            </div>
            <span className="data-hygiene-panel__quiet-count">
              {heldoutSummary === null
                ? "— unresolved groups"
                : `${formatNumber(heldoutSummary.duplicateGroups)} unresolved within-heldout groups`}
            </span>
          </div>
          <div
            className="data-hygiene-panel__heldout-table"
            role="table"
            aria-label="Held-out overlap audit"
          >
            <div
              className="data-hygiene-panel__heldout-row data-hygiene-panel__heldout-row--head"
              role="row"
            >
              <span role="columnheader">Held-out split</span>
              <span role="columnheader">Retained overlap</span>
              <span role="columnheader">
                Unresolved within-heldout duplicates
              </span>
              <span role="columnheader">Source bytes</span>
            </div>
            {HELDOUT_SPLITS.map(split => {
              const check = audit.heldoutOverlapChecks?.[split];
              return (
                <div
                  className="data-hygiene-panel__heldout-row"
                  role="row"
                  key={split}
                >
                  <b role="cell">{split}</b>
                  <span className="data-hygiene-panel__overlap" role="cell">
                    <b>
                      {formatNumber(
                        asNumber(check?.candidateRowsWithExactPromptOverlap)
                      )}
                    </b>{" "}
                    exact
                    <i aria-hidden="true">·</i>
                    <b>
                      {formatNumber(
                        asNumber(
                          check?.candidateRowsWithStructuralPromptOverlap
                        )
                      )}
                    </b>{" "}
                    structural
                    <i aria-hidden="true">·</i>
                    <b>
                      {formatNumber(
                        asNumber(
                          check?.candidateRowsWithStructuralSignatureOverlap
                        )
                      )}
                    </b>{" "}
                    signature
                  </span>
                  <span role="cell">
                    {formatNumber(asNumber(check?.exactPromptGroupCount))} exact
                    <i aria-hidden="true">·</i>{" "}
                    {formatNumber(asNumber(check?.structuralPromptGroupCount))}{" "}
                    structural
                  </span>
                  <span className="data-hygiene-panel__unchanged" role="cell">
                    {check?.unchangedSourceBytes === true ? "unchanged" : "—"}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="data-hygiene-panel__audit-note">
            Held-out validation/evaluation bytes are preserved. Within-heldout
            duplicate groups stay unresolved for review; this audit does not
            claim semantic label validation.
          </p>
        </div>

        <details className="data-hygiene-panel__hashes">
          <summary>
            <Hash size={14} aria-hidden="true" /> Source and candidate hashes
          </summary>
          <div className="data-hygiene-panel__hash-grid">
            {(
              [
                ["all source", sourceDigest("all")],
                ["train source", sourceDigest("train")],
                ["validation source", sourceDigest("validation")],
                ["evaluation source", sourceDigest("evaluation")],
                [
                  "candidate",
                  audit.trainingCandidate?.candidateDigest ??
                    manifest.candidateSha256,
                ],
              ] as Array<[string, unknown]>
            ).map(([label, digest]) => (
              <div key={label}>
                <span>{label}</span>
                <code>{formatHash(digest)}</code>
              </div>
            ))}
          </div>
        </details>

        <footer className="data-hygiene-panel__footer">
          <div>
            <span className="data-hygiene-panel__label">
              review-only artifacts
            </span>
            <p>
              Original audit exports remain available. The candidate download is
              explicitly review-required and must not be treated as an import.
            </p>
          </div>
          <div className="data-hygiene-panel__actions">
            <a
              className="data-hygiene-panel__candidate-link"
              href={candidateHref}
            >
              <Download size={15} aria-hidden="true" />
              Download review-required candidate
            </a>
            <a
              className="data-hygiene-panel__manifest-link"
              href={manifestHref}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              Open hygiene manifest
            </a>
          </div>
        </footer>
      </div>
    </section>
  );
}
