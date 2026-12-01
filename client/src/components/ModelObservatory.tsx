import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  ExternalLink,
  Pause,
  Play,
  RotateCw,
} from "lucide-react";
import { Link } from "wouter";
import "./ModelObservatory.css";

type TrainingSeedStatus = "preparing" | "validated" | "imported" | "blocked";
type RunStatus =
  | "not_started"
  | "awaiting_approval"
  | "running"
  | "succeeded"
  | "failed";
type StationId =
  | "data"
  | "adaptive-data"
  | "autoscientist"
  | "evaluation-release";

type ModelLifecycleSnapshot = {
  schema: "retrace.model-lifecycle.v1";
  observedAt: string;
  source: "adaption-connector-snapshot";
  account: {
    datasetCount: number;
    trainingRunCount: number;
  };
  trainingSeed: {
    status: TrainingSeedStatus;
    rowCount: number | null;
    datasetId: string | null;
    sha256: string | null;
  };
  adaptiveData: {
    status: RunStatus;
    runId: string | null;
    estimatedCredits: number | null;
    effectiveRows: number | null;
  };
  autoscientist: {
    status: RunStatus;
    runId: string | null;
    baseModel: string | null;
    bestWinRate: number | null;
  };
  visualize: {
    status: "not_used" | "recorded";
  };
  weights: {
    status: "not_available" | "downloaded" | "verified";
  };
  inference: {
    source: "rules_or_hosted_demo" | "trained_checkpoint";
    trainedModelActive: boolean;
    hostedModel: string;
  };
  nextAction: string;
};

type SnapshotState = "loading" | "ready" | "error";

const pauseStorageKey = "retrace.model-observatory.motion-paused.v0";

const stations: Array<{
  id: StationId;
  number: string;
  label: string;
  kicker: string;
  detail: string;
  route: string;
  routeLabel: string;
}> = [
  {
    id: "data",
    number: "01",
    label: "Data",
    kicker: "Author → seed",
    detail:
      "The source rows and provenance that give the experiment something real to learn from.",
    route: "/dataset",
    routeLabel: "Open Data lab",
  },
  {
    id: "adaptive-data",
    number: "02",
    label: "Adaptive Data",
    kicker: "Process → inspect",
    detail:
      "A bounded processing step with an account receipt, not a local estimate dressed as a result.",
    route: "/dataset",
    routeLabel: "Review Data lab",
  },
  {
    id: "autoscientist",
    number: "03",
    label: "AutoScientist",
    kicker: "Train → compare",
    detail:
      "The compact-model experiment belongs here only after the real run, base model, and comparison exist.",
    route: "/evaluation",
    routeLabel: "Open Evaluation",
  },
  {
    id: "evaluation-release",
    number: "04",
    label: "Evaluation / Release",
    kicker: "Prove → own",
    detail:
      "Visualize evidence, verify weights, and make the current inference boundary impossible to miss.",
    route: "/release",
    routeLabel: "Open Training & release",
  },
];

const trainingSeedLabels: Record<TrainingSeedStatus, string> = {
  preparing: "Preparing",
  validated: "Validated",
  imported: "Imported",
  blocked: "Blocked",
};

const runLabels: Record<RunStatus, string> = {
  not_started: "Not started",
  awaiting_approval: "Awaiting approval",
  running: "Running",
  succeeded: "Succeeded",
  failed: "Failed",
};

function readPausedPreference() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(pauseStorageKey) === "true";
  } catch {
    return false;
  }
}

function formatNullable(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "")
    return "Not recorded";
  return String(value);
}

function formatObservedAt(value: string | undefined) {
  if (!value) return "Awaiting timestamp";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusForStation(
  station: StationId,
  snapshot: ModelLifecycleSnapshot | null
): { label: string; tone: "quiet" | "good" | "warn" | "bad" } {
  if (!snapshot) return { label: "Awaiting snapshot", tone: "quiet" };
  if (station === "data") {
    const status = snapshot.trainingSeed.status;
    return {
      label: trainingSeedLabels[status],
      tone:
        status === "blocked" ? "bad" : status === "imported" ? "good" : "warn",
    };
  }
  if (station === "adaptive-data") {
    const status = snapshot.adaptiveData.status;
    return {
      label: runLabels[status],
      tone:
        status === "failed"
          ? "bad"
          : status === "succeeded"
            ? "good"
            : status === "not_started"
              ? "quiet"
              : "warn",
    };
  }
  if (station === "autoscientist") {
    const status = snapshot.autoscientist.status;
    return {
      label: runLabels[status],
      tone:
        status === "failed"
          ? "bad"
          : status === "succeeded"
            ? "good"
            : status === "not_started"
              ? "quiet"
              : "warn",
    };
  }
  const releaseReady = snapshot.weights.status === "verified";
  return {
    label: releaseReady
      ? "Weights verified"
      : snapshot.visualize.status === "recorded"
        ? "Evidence recorded"
        : "Evidence pending",
    tone: releaseReady
      ? "good"
      : snapshot.visualize.status === "recorded"
        ? "warn"
        : "quiet",
  };
}

async function readLifecycleSnapshot(signal: AbortSignal) {
  const response = await fetch("/api/workbench/model-lifecycle", {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(
      "The lifecycle snapshot could not be read. Try again shortly."
    );
  }
  if (!response.ok) {
    const error = payload as { error?: string; message?: string };
    throw new Error(
      error.error ||
        error.message ||
        `Snapshot request failed (${response.status}).`
    );
  }
  return payload as ModelLifecycleSnapshot;
}

function DetailRow({
  label,
  value,
  code = false,
}: {
  label: string;
  value: string;
  code?: boolean;
}) {
  return (
    <div className="observatory-detail-row">
      <dt>{label}</dt>
      <dd className={code ? "observatory-code" : ""}>{value}</dd>
    </div>
  );
}

function StationDetails({
  station,
  snapshot,
}: {
  station: StationId;
  snapshot: ModelLifecycleSnapshot | null;
}) {
  if (!snapshot) {
    return (
      <div className="observatory-empty-detail">
        <Clock3 size={18} aria-hidden="true" />
        <div>
          <strong>Waiting for the account snapshot</strong>
          <p>
            The inspector will show recorded IDs, counts, and statuses here. No
            local placeholder metrics are substituted.
          </p>
        </div>
      </div>
    );
  }

  if (station === "data") {
    return (
      <dl className="observatory-detail-list">
        <DetailRow
          label="Seed status"
          value={trainingSeedLabels[snapshot.trainingSeed.status]}
        />
        <DetailRow
          label="Rows"
          value={formatNullable(snapshot.trainingSeed.rowCount)}
        />
        <DetailRow
          label="Dataset ID"
          value={formatNullable(snapshot.trainingSeed.datasetId)}
          code
        />
        <DetailRow
          label="SHA-256"
          value={formatNullable(snapshot.trainingSeed.sha256)}
          code
        />
      </dl>
    );
  }

  if (station === "adaptive-data") {
    return (
      <dl className="observatory-detail-list">
        <DetailRow
          label="Run status"
          value={runLabels[snapshot.adaptiveData.status]}
        />
        <DetailRow
          label="Run ID"
          value={formatNullable(snapshot.adaptiveData.runId)}
          code
        />
        <DetailRow
          label="Effective rows"
          value={formatNullable(snapshot.adaptiveData.effectiveRows)}
        />
        <DetailRow
          label="Estimated credits"
          value={formatNullable(snapshot.adaptiveData.estimatedCredits)}
        />
      </dl>
    );
  }

  if (station === "autoscientist") {
    return (
      <dl className="observatory-detail-list">
        <DetailRow
          label="Run status"
          value={runLabels[snapshot.autoscientist.status]}
        />
        <DetailRow
          label="Run ID"
          value={formatNullable(snapshot.autoscientist.runId)}
          code
        />
        <DetailRow
          label="Base model"
          value={formatNullable(snapshot.autoscientist.baseModel)}
          code
        />
        <DetailRow
          label="Best win rate"
          value={formatNullable(snapshot.autoscientist.bestWinRate)}
        />
      </dl>
    );
  }

  return (
    <dl className="observatory-detail-list">
      <DetailRow
        label="Visualize"
        value={
          snapshot.visualize.status === "recorded" ? "Recorded" : "Not used"
        }
      />
      <DetailRow
        label="Weights"
        value={snapshot.weights.status.replace("_", " ")}
      />
      <DetailRow
        label="Inference source"
        value={
          snapshot.inference.source === "trained_checkpoint"
            ? "Trained checkpoint"
            : "Rules or hosted demo"
        }
      />
      <DetailRow
        label="Trained active"
        value={snapshot.inference.trainedModelActive ? "Yes" : "No"}
      />
    </dl>
  );
}

export function ModelObservatory() {
  const [snapshot, setSnapshot] = useState<ModelLifecycleSnapshot | null>(null);
  const [snapshotState, setSnapshotState] = useState<SnapshotState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<StationId>("data");
  const [isPaused, setIsPaused] = useState(readPausedPreference);

  const loadSnapshot = useCallback(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    setSnapshotState("loading");
    setError(null);
    readLifecycleSnapshot(controller.signal)
      .then(data => {
        setSnapshot(data);
        setSnapshotState("ready");
      })
      .catch(reason => {
        if (reason?.name === "AbortError") {
          setError(
            "The lifecycle snapshot timed out. Try again when the account receipt is available."
          );
        } else {
          setError(
            reason instanceof Error
              ? reason.message
              : "The lifecycle snapshot could not be read."
          );
        }
        setSnapshotState("error");
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  useEffect(() => loadSnapshot(), [loadSnapshot]);

  const activeStation = useMemo(
    () =>
      stations.find(station => station.id === selectedStation) || stations[0],
    [selectedStation]
  );
  const activeStatus = statusForStation(activeStation.id, snapshot);
  const inferenceBoundary = snapshot
    ? snapshot.inference.trainedModelActive
      ? "Our trained model is active"
      : "Our trained model is not active"
    : "Our trained model status is awaiting receipt";

  const togglePause = () => {
    setIsPaused(previous => {
      const next = !previous;
      try {
        window.localStorage.setItem(pauseStorageKey, String(next));
      } catch {
        // The control remains usable when storage is unavailable.
      }
      return next;
    });
  };

  return (
    <div
      className="model-observatory"
      aria-labelledby="model-observatory-title"
    >
      <section className="observatory-hero">
        <div className="observatory-hero-copy">
          <p className="observatory-eyebrow">
            <span className="observatory-eyebrow-mark" /> Early viewable · model
            lifecycle
          </p>
          <h1 id="model-observatory-title">
            Build a model.
            <br />
            <em>Prove what changed.</em>
          </h1>
          <p className="observatory-lede">
            A read-only window into the experiment: authored data, account
            receipts, model comparison, and the boundary between a hosted demo
            and our own checkpoint.
          </p>
          <div className="observatory-hero-meta" aria-label="Observatory scope">
            <span>
              SCHEMA <code>retrace.model-lifecycle.v1</code>
            </span>
            <span>WORKFLOW ILLUSTRATION · NOT LIVE TRAINING</span>
          </div>
        </div>
        <aside className="observatory-boundary" aria-label="Inference boundary">
          <span className="observatory-label">Inference boundary</span>
          <strong>{inferenceBoundary}</strong>
          <p>
            Demo host{" "}
            <code>
              {snapshot
                ? formatNullable(snapshot.inference.hostedModel)
                : "Awaiting snapshot"}
            </code>
          </p>
          <div className="observatory-boundary-rule" />
          <span className="observatory-label">Current source</span>
          <p>
            {snapshot
              ? "Adaption connector snapshot"
              : "No account receipt loaded"}
          </p>
        </aside>
      </section>

      <section
        className="observatory-status-strip"
        aria-label="Snapshot status"
      >
        <div className="observatory-snapshot-state">
          {snapshotState === "loading" && (
            <RotateCw
              size={15}
              className="observatory-spin"
              aria-hidden="true"
            />
          )}
          {snapshotState === "ready" && <Check size={15} aria-hidden="true" />}
          {snapshotState === "error" && (
            <CircleAlert size={15} aria-hidden="true" />
          )}
          <span>
            <strong>
              {snapshotState === "ready"
                ? "Snapshot received"
                : snapshotState === "error"
                  ? "Snapshot unavailable"
                  : "Reading snapshot"}
            </strong>
            <small>
              {snapshot
                ? formatObservedAt(snapshot.observedAt)
                : "Timestamp unavailable"}
            </small>
          </span>
        </div>
        <span className="observatory-not-live">SNAPSHOT · NOT LIVE</span>
        {snapshotState !== "loading" && (
          <button
            type="button"
            className="observatory-text-button"
            onClick={loadSnapshot}
          >
            {snapshotState === "error" ? "Retry snapshot" : "Refresh receipt"}{" "}
            <RotateCw size={14} aria-hidden="true" />
          </button>
        )}
      </section>

      <section className="observatory-canvas" aria-labelledby="lifecycle-title">
        <header className="observatory-canvas-head">
          <div>
            <p className="observatory-label">The kinetic path</p>
            <h2 id="lifecycle-title">
              From authored rows to accountable release.
            </h2>
          </div>
          <button
            type="button"
            className="observatory-pause"
            onClick={togglePause}
            aria-pressed={isPaused}
          >
            {isPaused ? (
              <Play size={15} aria-hidden="true" />
            ) : (
              <Pause size={15} aria-hidden="true" />
            )}
            {isPaused ? "Resume illustration" : "Pause illustration"}
          </button>
        </header>

        <div className={`observatory-pipeline ${isPaused ? "is-paused" : ""}`}>
          <div className="observatory-pipeline-track" aria-hidden="true" />
          {stations.map(station => {
            const status = statusForStation(station.id, snapshot);
            const selected = station.id === activeStation.id;
            return (
              <button
                key={station.id}
                type="button"
                className={`observatory-station observatory-tone-${status.tone} ${selected ? "is-selected" : ""}`}
                aria-pressed={selected}
                onClick={() => setSelectedStation(station.id)}
              >
                <span className="observatory-station-topline">
                  <span className="observatory-station-number">
                    {station.number}
                  </span>
                  <span className="observatory-station-kicker">
                    {station.kicker}
                  </span>
                </span>
                <span className="observatory-station-dot" aria-hidden="true">
                  <span />
                </span>
                <strong>{station.label}</strong>
                <span className="observatory-station-status">
                  {status.label}
                </span>
              </button>
            );
          })}
        </div>
        <p className="observatory-motion-note">
          The moving signal explains the order of work; it does not claim that
          training is running.
        </p>
      </section>

      <section
        className="observatory-inspector"
        aria-labelledby="inspector-title"
      >
        <div className="observatory-inspector-main">
          <div className="observatory-inspector-heading">
            <div>
              <p className="observatory-label">
                Station {activeStation.number}
              </p>
              <h2 id="inspector-title">{activeStation.label}</h2>
            </div>
            <span
              className={`observatory-inspector-status observatory-tone-${activeStatus.tone}`}
            >
              <i />
              {activeStatus.label}
            </span>
          </div>
          <p className="observatory-inspector-intro">{activeStation.detail}</p>
          <StationDetails station={activeStation.id} snapshot={snapshot} />
          <Link className="observatory-route-link" href={activeStation.route}>
            {activeStation.routeLabel}{" "}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <aside
          className="observatory-inspector-side"
          aria-label="Account receipt and next action"
        >
          <div className="observatory-receipt-block">
            <p className="observatory-label">Account receipt</p>
            <div className="observatory-receipt-grid">
              <div>
                <strong>
                  {snapshot
                    ? formatNullable(snapshot.account.datasetCount)
                    : "—"}
                </strong>
                <span>Datasets</span>
              </div>
              <div>
                <strong>
                  {snapshot
                    ? formatNullable(snapshot.account.trainingRunCount)
                    : "—"}
                </strong>
                <span>Training runs</span>
              </div>
            </div>
          </div>
          <div className="observatory-next-action">
            <p className="observatory-label">Next action</p>
            <p>
              {snapshot
                ? snapshot.nextAction
                : "Awaiting the read-only connector snapshot."}
            </p>
          </div>
          <div className="observatory-inspector-links">
            <Link href="/evaluation">
              Evaluation <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/release">
              Training &amp; release <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <a
              href="https://adaptionlabs.ai/app"
              target="_blank"
              rel="noreferrer"
            >
              Open official Adaption app{" "}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </aside>
      </section>

      {error && (
        <div className="observatory-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <p>{error}</p>
          <button
            type="button"
            className="observatory-error-retry"
            onClick={loadSnapshot}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}

export default ModelObservatory;
