import { useEffect, useState } from "react";
import { ArrowDownToLine, RefreshCw } from "lucide-react";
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
      className="dataset-lab__card"
      aria-labelledby="current-training-seed-title"
    >
      <div className="dataset-lab__card-head">
        <div>
          <span className="dataset-lab__field-label">
            Current model experiment · V4
          </span>
          <h2 id="current-training-seed-title">
            The seed actually uploaded to Adaption
          </h2>
        </div>
        <button
          className="dataset-lab__quiet-button"
          type="button"
          onClick={() => setAttempt(value => value + 1)}
          aria-label="Refresh training seed receipt"
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </button>
      </div>
      <div
        className="dataset-lab__card-body dataset-lab__handoff-copy"
        aria-live="polite"
      >
        {error ? (
          <p role="alert">
            The observed receipt is unavailable. No training state is inferred;
            use Refresh to retry.
          </p>
        ) : !receipt ? (
          <p>Reading the timestamped training receipt…</p>
        ) : (
          <>
            <p>
              <b>
                {seed?.rowCount?.toLocaleString() ?? "Unknown"} original
                synthetic rows
              </b>{" "}
              · {trainingSeedPresentation(receipt.trainingSeed).label}. This is
              a separate intent/recovery bundle, not the historical generator
              below and not a second KAVACH model.
            </p>
            <p>
              Adaptive Data:{" "}
              <b>{receipt.adaptiveData.status.replaceAll("_", " ")}</b>.
              Estimated credits:{" "}
              {receipt.adaptiveData.estimatedCredits ?? "not recorded"} (not a
              hard cap or final charge) . Effective processed rows:{" "}
              <b>{receipt.adaptiveData.effectiveRows ?? "unknown"}</b>.
              AutoScientist:{" "}
              <b>{receipt.autoscientist.status.replaceAll("_", " ")}</b>.
            </p>
            <dl className="dataset-lab__row-meta">
              <div>
                <dt>dataset ID</dt>
                <dd>{seed?.datasetId ?? "Not recorded"}</dd>
              </div>
              <div>
                <dt>seed SHA-256</dt>
                <dd style={{ overflowWrap: "anywhere" }}>
                  {seed?.sha256 ?? "Not recorded"}
                </dd>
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
              Schema and programmatic semantic checks are not a completed human
              annotation pass. Held-out cases and local lineage metadata were
              not uploaded. No model gain or active trained checkpoint is
              implied.
            </p>
            <div className="dataset-lab__button-row">
              <a
                className="dataset-lab__secondary-button"
                href={artifact("training-seed-v4")}
                download
              >
                <ArrowDownToLine size={15} aria-hidden="true" /> Review uploaded
                seed
              </a>
              <a
                className="dataset-lab__secondary-button"
                href={artifact("training-manifest-v4")}
                download
              >
                Manifest
              </a>
              <a
                className="dataset-lab__secondary-button"
                href={artifact("training-audit-v4")}
                download
              >
                Validation audit
              </a>
              <a
                className="dataset-lab__secondary-button"
                href={artifact("adaptive-data-quote-v4")}
                download
              >
                Actual estimate
              </a>
              <a
                className="dataset-lab__secondary-button"
                href={artifact("adaptive-data-request-v4")}
                download
              >
                Exact proposed request
              </a>
            </div>
            <p>
              <b>Next:</b> {receipt.nextAction}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
