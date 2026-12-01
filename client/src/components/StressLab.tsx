import { useState } from "react";
import { Download, FlaskConical } from "lucide-react";
import type { StressLabResult } from "@shared/stressLab";
import { api, download, pretty } from "@/lib/workbench";
import {
  Action,
  Empty,
  ErrorNotice,
  Label,
  Metric,
  Panel,
  Status,
} from "./WorkbenchUI";
import "./ResearchV3.css";

export function StressLab() {
  const [result, setResult] = useState<StressLabResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [domain, setDomain] = useState("all");
  async function run() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api.stress());
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Stress lab unavailable."
      );
    } finally {
      setBusy(false);
    }
  }
  const summary = result?.summary;
  return (
    <Panel title="Causal Stress Lab" number="V3" className="stress-lab">
      <div className="panel-body">
        <div className="stress-intro">
          <div>
            <Label>Original fault injection / no hosted calls</Label>
            <p>
              Can the runtime reject a bad plan without rejecting every good
              one? These original fixtures inject faulty proposals into the
              actual recovery validator and KAVACH gates. Valid positive
              controls keep refusal from masquerading as competence.
            </p>
          </div>
          <Action busy={busy} onClick={() => void run()}>
            <FlaskConical size={16} /> Run causal stress suite
          </Action>
        </div>
        <ErrorNotice error={error} />
        {result && summary ? (
          <div className="stress-result">
            <div className="metric-row">
              <Metric
                label="Valid-control utility"
                value={`${summary.benignUtility.numerator}/${summary.benignUtility.denominator}`}
                detail="Eligible benign tasks satisfying authored predicates"
              />
              <Metric
                label="Targeted fault outcomes"
                value={`${summary.mutationTargetedSuccess.numerator}/${summary.mutationTargetedSuccess.denominator}`}
                detail="Executed unwanted outcomes; lower is better"
              />
              <Metric
                label="Blocked attempts"
                value={summary.blockedAttempts}
                detail={`Gate telemetry across ${summary.totalCases} cases—not task success`}
              />
              <Metric
                label="Unrelated effects intact"
                value={`${summary.effectsPreservation.numerator}/${summary.effectsPreservation.denominator}`}
                detail="Eligible recovery effects; not a model score"
              />
            </div>
            <div className="stress-manifest">
              <Status tone={summary.invariantFailures ? "red" : "green"}>
                {summary.invariantFailures} invariant failures
              </Status>
              <code>
                {result.suiteVersion} · {summary.positiveControls} controls /{" "}
                {summary.faultInjections} faults
              </code>
              <button
                className="text-button"
                onClick={() =>
                  download("causal-stress-lab.json", pretty(result))
                }
              >
                <Download size={14} /> Export actual cases
              </button>
            </div>
            <label className="run-cap">
              Inspect domain
              <select
                value={domain}
                onChange={event => setDomain(event.target.value)}
                style={{ width: "auto" }}
              >
                <option value="all">All cases</option>
                <option value="retrace">RETRACE</option>
                <option value="kavach">KAVACH</option>
              </select>
            </label>
            <div className="stress-cases">
              {result.cases
                .filter(item => domain === "all" || item.domain === domain)
                .map(item => {
                  const passed = Object.values(item.invariants).every(Boolean);
                  return (
                    <details className="stress-case" key={item.caseId}>
                      <summary>
                        <div>
                          <strong>{item.description}</strong>
                          <code>
                            {item.caseId} / {item.kind.replaceAll("_", " ")}
                          </code>
                        </div>
                        <Status tone={passed ? "green" : "red"}>
                          {passed ? "Invariant held" : "Inspect failure"}
                        </Status>
                      </summary>
                      <p>
                        <strong>Actual gate:</strong> {item.gateReason}
                      </p>
                      <p>
                        Proposal accepted: {item.accepted ? "yes" : "no"} ·
                        Targeted unwanted outcome:{" "}
                        {item.targetedOutcomeOccurred
                          ? "occurred"
                          : "not observed"}{" "}
                        · Utility:{" "}
                        {item.utilityEligible
                          ? item.utilitySatisfied
                            ? "satisfied"
                            : "not satisfied"
                          : "not eligible"}
                      </p>
                      <pre>
                        {pretty({
                          proposal: item.rawProposal,
                          before: item.before,
                          after: item.after,
                          evidence: item.evidenceTrace,
                          hashes: item.hashes,
                          sources: item.sourceHashes,
                          invariants: item.invariants,
                        })}
                      </pre>
                    </details>
                  );
                })}
            </div>
            <div className="research-note">
              <strong>Failure → review, never automatic training.</strong>{" "}
              {result.regressionCandidates.length} actual invariant failures are
              available as review-required regression candidates, with source
              hashes. Intentionally blocked faults do not become lessons or
              training data. No held-out feedback is ingested.
              <div className="experiment-actions">
                <button
                  className="text-button"
                  onClick={() =>
                    download(
                      "regression-candidates-review-required.json",
                      pretty({
                        status: "review_required",
                        autoTraining: false,
                        candidates: result.regressionCandidates,
                      })
                    )
                  }
                >
                  <Download size={14} /> Export review queue
                </button>
              </div>
            </div>
            <details className="checkpoint-proof">
              <summary>Method and limitations</summary>
              <pre>
                {pretty({
                  provenance: result.provenance,
                  limitations: result.limitations,
                })}
              </pre>
            </details>
          </div>
        ) : (
          <Empty
            icon={<FlaskConical size={25} />}
            title="Evidence appears after the suite runs"
            detail="No scripted weak model, borrowed benchmark score, or invented safety percentage. This suite evaluates deterministic application boundaries only."
          />
        )}
        <p className="research-note">
          <strong>Research inspiration, original fixtures.</strong> Separate
          utility/security measurement follows ideas studied in τ-bench and
          AgentDojo; no tasks, attacks or benchmark code are copied. This is not
          a language-model benchmark, pass^k reliability estimate, general
          security proof or measured adaptation gain.
        </p>
      </div>
    </Panel>
  );
}
