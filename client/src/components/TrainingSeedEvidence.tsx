import { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  Database,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { ModelLifecycle } from "@shared/modelLifecycle";
import { trainingSeedPresentation } from "@shared/modelLifecycle";

/** Read-only local receipt. This component cannot start processing or training. */
export default function TrainingSeedEvidence() {
  const [receipt, setReceipt] = useState<ModelLifecycle | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    setReceipt(null);
    setError(false);
    fetch("/api/workbench/model-lifecycle", { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Receipt unavailable");
        return response.json() as Promise<ModelLifecycle>;
      })
      .then(value => {
        if (active) setReceipt(value);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  const seed = receipt?.trainingSeed;
  const artifact = (id: string) => `/api/workbench/challenge/artifacts/${id}`;
  return (
    <section
      className="dataset-lab__card seed-evidence"
      aria-labelledby="current-training-seed-title"
    >
      <div className="seed-evidence-heading">
        <div>
          <span className="dataset-lab__field-label">
            <Database size={13} /> CURRENT RETRACE EXPERIMENT / V4
          </span>
          <h2 id="current-training-seed-title">The data behind the model.</h2>
          <p>
            A separate intent/recovery bundle uploaded to Adaption—not the
            historical generator below and not a second KAVACH model.
          </p>
        </div>
        <button
          className="dataset-lab__quiet-button"
          type="button"
          onClick={() => setAttempt(value => value + 1)}
          aria-label="Refresh training seed receipt"
        >
          <RefreshCw size={15} aria-hidden="true" /> Refresh receipt
        </button>
      </div>
      <div className="seed-evidence-body" aria-live="polite">
        {error ? (
          <p className="seed-receipt-error" role="alert">
            The observed receipt is unavailable. No training state is inferred;
            use Refresh to retry.
          </p>
        ) : !receipt ? (
          <p className="seed-receipt-loading">
            Reading the timestamped training receipt…
          </p>
        ) : (
          <>
            <div className="seed-evidence-stats">
              <div>
                <span className="dataset-lab__field-label">Uploaded seed</span>
                <strong>{seed?.rowCount?.toLocaleString() ?? "Unknown"}</strong>
                <small>original synthetic rows</small>
              </div>
              <div>
                <span className="dataset-lab__field-label">Processed rows</span>
                <strong>{receipt.adaptiveData.effectiveRows ?? "—"}</strong>
                <small>
                  {receipt.adaptiveData.effectiveRows === null
                    ? "not measured yet"
                    : "account-reported count"}
                </small>
              </div>
              <div>
                <span className="dataset-lab__field-label">AutoScientist</span>
                <strong className="seed-evidence-text-stat">
                  {receipt.autoscientist.status.replaceAll("_", " ")}
                </strong>
                <small>actual recorded run status</small>
              </div>
            </div>
            <div className="seed-evidence-boundary">
              <ShieldCheck size={19} />
              <div>
                <b>{trainingSeedPresentation(receipt.trainingSeed).label}</b>
                <p>
                  Adaptive Data:{" "}
                  <strong>
                    {receipt.adaptiveData.status.replaceAll("_", " ")}
                  </strong>
                  . Estimated credits:{" "}
                  <strong>
                    {receipt.adaptiveData.estimatedCredits ?? "not recorded"}
                  </strong>
                  —an estimate, not a hard cap or final charge.
                </p>
              </div>
              <span>SNAPSHOT / NOT LIVE</span>
            </div>
            <div className="seed-evidence-next">
              <span className="dataset-lab__field-label">Next step</span>
              <p>{receipt.nextAction}</p>
            </div>
            <details className="seed-evidence-provenance">
              <summary>
                Inspect provenance & exact artifacts{" "}
                <span>IDs · hashes · source files</span>
              </summary>
              <dl className="dataset-lab__row-meta">
                <div>
                  <dt>dataset ID</dt>
                  <dd>{seed?.datasetId ?? "Not recorded"}</dd>
                </div>
                <div>
                  <dt>seed SHA-256</dt>
                  <dd>{seed?.sha256 ?? "Not recorded"}</dd>
                </div>
                <div>
                  <dt>observed at</dt>
                  <dd>
                    {new Date(receipt.observedAt).toLocaleString()} · snapshot,
                    not live
                  </dd>
                </div>
              </dl>
              <p>
                Schema and programmatic semantic checks are not a completed
                human annotation pass. Held-out cases and local lineage metadata
                were not uploaded. No model gain or active trained checkpoint is
                implied.
              </p>
              <div className="dataset-lab__button-row">
                {[
                  ["training-seed-v4", "Review uploaded seed"],
                  ["training-manifest-v4", "Manifest"],
                  ["training-audit-v4", "Validation audit"],
                  ["adaptive-data-quote-v4", "Actual estimate"],
                  ["adaptive-data-request-v4", "Exact proposed request"],
                ].map(([id, label]) => (
                  <a
                    className="dataset-lab__secondary-button"
                    key={id}
                    href={artifact(id)}
                    download
                  >
                    <ArrowDownToLine size={14} aria-hidden="true" />
                    {label}
                  </a>
                ))}
              </div>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
