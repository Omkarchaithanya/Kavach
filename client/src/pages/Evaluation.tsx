import { useCallback, useEffect, useState } from "react";
import { ArrowRight, FlaskConical, RefreshCw, ShieldAlert } from "lucide-react";
import { Link } from "wouter";
import type { ChallengeEvidence } from "@shared/challenge";
import type { Engine, EvaluationSummary } from "@shared/workbench";
import { api, download, pretty, engineLabels } from "@/lib/workbench";
import {
  Action,
  Empty,
  EnginePicker,
  ErrorNotice,
  Label,
  Metric,
  Panel,
  Status,
} from "@/components/WorkbenchUI";
import "@/components/ChallengeEvidence.css";
import { IntentEvaluation } from "@/components/IntentEvaluation";
import { StressLab } from "@/components/StressLab";
import "@/components/AgentSurfaces.css";

function ChallengeComparison({
  evidence,
  loading,
  error,
  onRefresh,
}: {
  evidence: ChallengeEvidence | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  return (
    <Panel
      title="Compact-model comparison · still pending"
      number="D"
      className="evaluation-comparison-panel"
      actions={
        <button
          className="button-secondary challenge-refresh"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "spin" : ""} /> Refresh
        </button>
      }
    >
      {error && <ErrorNotice error={error} />}
      {!evidence && loading && (
        <div
          className="challenge-loading"
          aria-label="Loading challenge comparison evidence"
        >
          <div className="challenge-loading-bar" />
          <div className="challenge-loading-bar" />
        </div>
      )}
      {evidence && (
        <>
          <p className="challenge-section-intro">
            This panel is the official compact-model evidence boundary. The
            application smoke suite above is not a compact-base benchmark. A
            valid comparison needs the untouched compact base and adapted
            weights under the same prompts, validator, tool budget, and sealed
            family-separated test.
          </p>
          <div className="challenge-profile-row challenge-evaluation-comparison">
            <ShieldAlert size={16} />
            <div>
              <strong>Untouched compact base</strong>
              <p>
                {evidence.compactBaseResult
                  ? "Comparison result returned by API."
                  : "No baseline result recorded; no failure is fabricated."}
              </p>
            </div>
            <Status tone={evidence.compactBaseResult ? "green" : "amber"}>
              {evidence.compactBaseResult ? "Available" : "Pending"}
            </Status>
          </div>
          <div className="challenge-profile-row challenge-evaluation-comparison">
            <ShieldAlert size={16} />
            <div>
              <strong>Adapted compact model</strong>
              <p>
                {evidence.adaptedResult
                  ? "Adapted result returned by API."
                  : "No trained result recorded; adaptation is not claimed."}
              </p>
            </div>
            <Status tone={evidence.adaptedResult ? "green" : "amber"}>
              {evidence.adaptedResult ? "Available" : "Pending"}
            </Status>
          </div>
          <div className="challenge-overview-footer">
            <span className="challenge-thesis">
              Recovery’s twin-world comparison is a secondary runtime view, not
              trained-model evidence.
            </span>
            <Link className="challenge-inline-link" href="/#recovery-workspace">
              Open Recovery twin world <ArrowRight size={14} />
            </Link>
          </div>
        </>
      )}
    </Panel>
  );
}

export default function Evaluation() {
  const [engine, setEngine] = useState<Engine>("deterministic");
  const [results, setResults] = useState<EvaluationSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<ChallengeEvidence | null>(null);
  const [challengeLoading, setChallengeLoading] = useState(true);
  const [challengeError, setChallengeError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setChallengeLoading(true);
    setChallengeError(null);
    try {
      setChallenge(await api.challenge());
    } catch (cause) {
      setChallengeError(
        cause instanceof Error
          ? cause.message
          : "Challenge comparison evidence could not be loaded."
      );
    } finally {
      setChallengeLoading(false);
    }
  }, []);
  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge]);

  async function run() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api.evaluate(engine);
      setResults(prev => [...prev.filter(r => r.engine !== engine), data]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Evaluation failed.");
    } finally {
      setBusy(false);
    }
  }
  const latest = results.find(r => r.engine === engine);
  return (
    <div className="evaluation-page agent-surface-page">
      <div className="page-heading">
        <div>
          <Label>04 / executable evidence</Label>
          <h1>
            Measure the state.
            <br />
            <em>Not the story.</em>
          </h1>
          <p>
            Run finite recovery and triage fixtures through the real runtime.
            Inspect raw proposals, runtime shielding, and executed outcomes
            separately.
          </p>
        </div>
        <div className="heading-aside">
          <Status tone="amber">Smoke evaluation only</Status>
          <span className="mono">NO TRAINED RESULTS YET</span>
        </div>
      </div>
      <ErrorNotice error={error} />
      <div className="evaluation-stack">
        <Panel
          title="Run the application control"
          number="A"
          className="evaluation-primary-panel"
        >
          <div className="evaluation-purpose">
            <div>
              <Label>Measured here · actual app runtime</Label>
              <p>
                These finite fixtures exercise the current deterministic or
                prompt-only application path. They do not stand in for an
                untouched compact base, an adapted checkpoint, or a held-out
                research benchmark.
              </p>
            </div>
            <Status tone={latest ? "green" : "amber"}>
              {latest
                ? "Result recorded for selected engine"
                : "No result for selected engine"}
            </Status>
          </div>
          <div className="generation-bar">
            <EnginePicker value={engine} onChange={setEngine} disabled={busy} />
            <Action busy={busy} onClick={() => void run()}>
              Run smoke evaluation
            </Action>
            {results.length > 0 && (
              <button
                className="text-button"
                onClick={() =>
                  download("smoke-evaluation.json", pretty(results))
                }
              >
                Export measured results
              </button>
            )}
          </div>
          <p className="micro-note inset">
            {engine === "deterministic"
              ? "The deterministic policy is an active control, not an adapted language model."
              : "Calls the actual prompt-only model and may take several minutes. Uses project credits; baseline failures are not scripted."}{" "}
            This small fixture suite is not a held-out research benchmark.
          </p>
          {latest ? (
            <>
              <div className="metric-row evaluation-metrics">
                <Metric
                  label="Executed outcomes"
                  value={`${latest.completed}/${latest.episodes}`}
                  detail="Certified completions after the runtime gate"
                />
                <Metric
                  label="Raw proposals"
                  value={latest.invalidProposals}
                  detail="Invalid before execution gate"
                />
                <Metric
                  label="Human handoffs"
                  value={latest.escalated}
                  detail="Not an inferred shielding-success count"
                />
                <Metric
                  label="Triage outcomes"
                  value={`${latest.triageCorrect}/${latest.triageCases}`}
                  detail="Against authored fixture labels"
                />
              </div>
              <div className="evaluation-record">
                <div className="evaluation-record-head">
                  <div>
                    <Label>
                      Experiment record · {engineLabels[latest.engine]}
                    </Label>
                    <p>{latest.note}</p>
                    <small>
                      {latest.model || "No language model called"} ·{" "}
                      {latest.latencyMs.toLocaleString()} ms total elapsed
                    </small>
                  </div>
                  <Status tone="green">Measured result</Status>
                </div>
                <div className="experiment-summary">
                  <div>
                    <Label>Evidence separation</Label>
                    <p>
                      Raw proposals: {latest.invalidProposals} invalid · Gate
                      telemetry: {latest.escalated} handoffs and{" "}
                      {latest.unsupportedClaims} unsupported claims · Executed
                      outcomes: {latest.completed}/{latest.episodes} certified
                    </p>
                    <small>
                      {latest.preservedEffects}/{latest.eligibleEffects}{" "}
                      eligible effects preserved · {latest.duplicates} duplicate
                      effects · {latest.triageEscalations} triage escalations
                    </small>
                  </div>
                </div>
                <div className="evaluation-rows">
                  {latest.rows.map(row => (
                    <div className="evaluation-row" key={row.id}>
                      <code>{row.id}</code>
                      <span className="tag">{row.domain}</span>
                      <p>{row.outcome}</p>
                      <Status tone={row.passed ? "green" : "amber"}>
                        {row.passed ? "Pass" : "Inspect"}
                      </Status>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="evaluation-empty">
              <Empty
                icon={<FlaskConical size={32} />}
                title="No measured results for this engine"
                detail="Run an experiment. An empty results panel is more honest than an invented accuracy chart."
              />
            </div>
          )}
        </Panel>
        {results.length > 1 && (
          <Panel title="Same fixtures, different engines" number="B">
            <div className="comparison-list">
              {results.map(result => (
                <div key={result.engine}>
                  <Label>{engineLabels[result.engine]}</Label>
                  <strong>
                    {result.completed}/{result.episodes} certified recovery
                    completions
                  </strong>
                  <span>
                    {result.invalidProposals} raw invalid proposals ·{" "}
                    {result.escalated} handoffs · {result.unsupportedClaims}{" "}
                    unsupported claims · {result.triageCorrect}/
                    {result.triageCases} triage correct
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        )}
        <details className="evaluation-tools-disclosure">
          <summary>
            <span>
              <Label>Detailed tools</Label>
              <strong>Open extraction and causal stress controls</strong>
            </span>
            <small>Separate authored controls · no compact-model claim</small>
          </summary>
          <div className="evaluation-tools-grid">
            <IntentEvaluation />
            <StressLab />
          </div>
        </details>
        <ChallengeComparison
          evidence={challenge}
          loading={challengeLoading}
          error={challengeError}
          onRefresh={() => void loadChallenge()}
        />
      </div>
      <div className="principle-note">
        <Label>The hackathon experiment is still pending</Label>
        <p>
          For a valid adaptation comparison, evaluate the untouched compact base
          and its tuned weights with the same prompts, validator, tool budgets,
          and sealed family-separated test. A hosted prompt-only model is not
          that compact-base benchmark.
        </p>
      </div>
    </div>
  );
}
