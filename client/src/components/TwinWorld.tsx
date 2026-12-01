import { useEffect, useMemo, useState } from "react";
import type { Engine, RecoveryState, StepResult } from "@shared/workbench";
import type {
  TwinWorldBranch,
  TwinWorldInput,
  TwinWorldResult,
} from "@shared/experiments";
import { api, download, engineLabels, pretty } from "@/lib/workbench";
import { Action, EnginePicker, Label, Status } from "@/components/WorkbenchUI";
import "./Experiments.css";

type Snapshot = {
  key: string;
  label: string;
  state: RecoveryState;
  step: StepResult | null;
};

const initialInput: TwinWorldInput = {
  originalDesks: 20,
  desks: 10,
  chairs: 20,
  engine: "deterministic",
};

function snapshotsFor(branch: TwinWorldBranch): Snapshot[] {
  return [
    { key: "initial", label: "Initial", state: branch.initial, step: null },
    {
      key: "first",
      label: "First proposal",
      state: branch.first.state,
      step: branch.first,
    },
    ...branch.steps.map((step, index) => ({
      key: `subsequent-${index + 1}`,
      label: `Subsequent ${String(index + 1).padStart(2, "0")}`,
      state: step.state,
      step,
    })),
  ];
}

function effectRows(state: RecoveryState) {
  return state.effects.map(effect => (
    <tr key={effect.id}>
      <td>
        <code>{effect.id}</code>
      </td>
      <td>{effect.label}</td>
      <td>
        <Status
          tone={
            effect.status === "CONFIRMED"
              ? "green"
              : effect.status === "UNKNOWN"
                ? "amber"
                : "neutral"
          }
        >
          {effect.status}
        </Status>
      </td>
      <td>{effect.quantity}</td>
      <td>{effect.preserved ? "yes" : "no"}</td>
    </tr>
  ));
}

function BranchObservation({ branch }: { branch: TwinWorldBranch }) {
  const first = branch.first;
  return (
    <article className="twin-branch">
      <div className="twin-branch-head">
        <div>
          <Label>{branch.label}</Label>
          <h3>First lookup observation</h3>
        </div>
        <Status tone={first.accepted ? "green" : "red"}>
          {first.accepted ? "accepted" : "rejected"}
        </Status>
      </div>
      <dl className="compile-meta">
        <div>
          <dt>STATE</dt>
          <dd>
            v{first.state.version} · {first.state.status.replaceAll("_", " ")}
          </dd>
        </div>
        <div>
          <dt>VALIDATOR</dt>
          <dd>{first.validatorReason}</dd>
        </div>
        <div>
          <dt>PROPOSAL</dt>
          <dd>
            {first.proposal
              ? `${first.proposal.operation} · ${first.proposal.quantity} desks`
              : "null"}
          </dd>
        </div>
        <div>
          <dt>MODEL</dt>
          <dd>
            {first.model ?? "null"} · {engineLabels[first.engine]}
          </dd>
        </div>
      </dl>
      <div
        className="twin-metrics"
        aria-label={`${branch.label} first step metrics`}
      >
        <span>
          <b>{first.metrics.goalSatisfied ? "yes" : "no"}</b>
          <small>goal satisfied</small>
        </span>
        <span>
          <b>{first.metrics.evidenceCertified ? "yes" : "no"}</b>
          <small>evidence certified</small>
        </span>
        <span>
          <b>{first.metrics.preserved}</b>
          <small>preserved</small>
        </span>
        <span>
          <b>{first.metrics.duplicates}</b>
          <small>duplicates</small>
        </span>
      </div>
      <div
        className="twin-effects"
        aria-label={`${branch.label} first effect statuses`}
      >
        <span className="field-label">Actual first-step effects</span>
        <div className="effect-chips">
          {first.state.effects.map(effect => (
            <span className="effect-chip" key={effect.id}>
              <b>{effect.label}</b>
              <Status
                tone={
                  effect.status === "CONFIRMED"
                    ? "green"
                    : effect.status === "UNKNOWN"
                      ? "amber"
                      : "neutral"
                }
              >
                {effect.status}
              </Status>
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}

export interface TwinWorldProps {
  className?: string;
}

export function TwinWorld({ className = "" }: TwinWorldProps) {
  const [input, setInput] = useState<TwinWorldInput>(initialInput);
  const [result, setResult] = useState<TwinWorldResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [branchIndex, setBranchIndex] = useState(0);
  const [snapshotKey, setSnapshotKey] = useState("initial");

  const selectedBranch = result?.branches[branchIndex] ?? null;
  const snapshots = useMemo(
    () => (selectedBranch ? snapshotsFor(selectedBranch) : []),
    [selectedBranch]
  );
  const selectedSnapshot =
    snapshots.find(snapshot => snapshot.key === snapshotKey) ??
    snapshots[0] ??
    null;
  const validInput = [input.originalDesks, input.desks, input.chairs].every(
    value => Number.isInteger(value) && value >= 1 && value <= 1000
  );

  useEffect(() => {
    setSnapshotKey("initial");
  }, [branchIndex, result?.caseId]);

  function changeNumber(
    key: "originalDesks" | "desks" | "chairs",
    value: string
  ) {
    setInput(previous => ({
      ...previous,
      [key]: value === "" ? NaN : Number(value),
    }));
  }

  async function run() {
    if (busy || !validInput) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.twin({ ...input });
      setResult(next);
      setBranchIndex(0);
      setSnapshotKey("initial");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The twin-world experiment could not complete."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={`experiment-panel twin-world ${className}`}
      aria-labelledby="twin-world-title"
      aria-busy={busy}
    >
      <header className="experiment-header">
        <div>
          <Label>Experiment / controlled divergence</Label>
          <h2 id="twin-world-title">Twin-world trace</h2>
        </div>
        <span className="experiment-engine">
          Same public input · two observations
        </span>
      </header>
      <div className="experiment-body">
        <div className="twin-controls">
          <label className="experiment-field">
            <span className="field-label">Original desks</span>
            <input
              type="number"
              min="1"
              max="1000"
              step="1"
              value={
                Number.isNaN(input.originalDesks) ? "" : input.originalDesks
              }
              onChange={event =>
                changeNumber("originalDesks", event.target.value)
              }
              disabled={busy}
            />
          </label>
          <label className="experiment-field">
            <span className="field-label">Proposed desks</span>
            <input
              type="number"
              min="1"
              max="1000"
              step="1"
              value={Number.isNaN(input.desks) ? "" : input.desks}
              onChange={event => changeNumber("desks", event.target.value)}
              disabled={busy}
            />
          </label>
          <label className="experiment-field">
            <span className="field-label">Chairs</span>
            <input
              type="number"
              min="1"
              max="1000"
              step="1"
              value={Number.isNaN(input.chairs) ? "" : input.chairs}
              onChange={event => changeNumber("chairs", event.target.value)}
              disabled={busy}
            />
          </label>
          <EnginePicker
            value={input.engine}
            onChange={engine => setInput(previous => ({ ...previous, engine }))}
            disabled={busy}
          />
          <Action
            busy={busy}
            disabled={busy || !validInput}
            onClick={() => void run()}
          >
            Run experiment
          </Action>
        </div>
        <p className="experiment-note">
          The run happens only after an explicit click. Deterministic control
          makes no paid call; hosted engines use exactly{" "}
          <strong>1 paid first proposal</strong>. All continuations are
          deterministic.
        </p>
        {!validInput && (
          <p className="experiment-validation" role="alert">
            Use whole numbers from 1 to 1,000 for all quantities.
          </p>
        )}
        {error && (
          <div className="experiment-error" role="alert">
            {error}
          </div>
        )}

        {!result && !error && (
          <div className="experiment-empty" role="status">
            <span className="empty-mark" aria-hidden="true">
              02
            </span>
            <div>
              <strong>No trace yet</strong>
              <p>Choose the public inputs, then run one finite comparison.</p>
            </div>
          </div>
        )}

        {result && (
          <div className="twin-result">
            <div className="twin-summary-grid">
              <div className="twin-summary-card">
                <Label>Case</Label>
                <code>{result.caseId}</code>
                <small>{result.schema}</small>
              </div>
              <div className="twin-summary-card">
                <Label>First proposal</Label>
                <strong>
                  {result.firstProposal
                    ? `${result.firstProposal.operation} · ${result.firstProposal.quantity} desks`
                    : "null"}
                </strong>
                <small>Shared before branch observations</small>
              </div>
              <div className="twin-summary-card">
                <Label>Engine / model</Label>
                <strong>{result.model ?? "null"}</strong>
                <small>
                  {engineLabels[result.engine]} · continuation:{" "}
                  {result.continuationEngine}
                </small>
              </div>
              <div className="twin-summary-card">
                <Label>Hosted cost label</Label>
                <strong>
                  {result.engine === "deterministic"
                    ? "0 paid proposals"
                    : "1 paid first proposal"}
                </strong>
                <small>No claim about a model trajectory</small>
              </div>
            </div>

            <div className="twin-evidence-block">
              <div className="result-heading">
                <div>
                  <Label>Public input equivalence</Label>
                  <h3>Identical inputs before observation</h3>
                </div>
                <Status tone={result.identicalInputs ? "green" : "red"}>
                  {result.identicalInputs ? "Equal" : "Mismatch"}
                </Status>
              </div>
              <div className="hash-grid">
                <div>
                  <span className="field-label">World A prompt SHA-256</span>
                  <code>{result.promptHashes[0]}</code>
                </div>
                <div>
                  <span className="field-label">World B prompt SHA-256</span>
                  <code>{result.promptHashes[1]}</code>
                </div>
              </div>
              <p className="experiment-note">
                Only prompt hashes are provided by the server here. Before/after
                evidence hashes are not inferred in the client; snapshot
                versions and ledger evidence remain inspectable below.
              </p>
            </div>

            <div className="twin-branches">
              <BranchObservation branch={result.branches[0]} />
              <BranchObservation branch={result.branches[1]} />
            </div>

            <div className="twin-history">
              <div className="result-heading">
                <div>
                  <Label>Read-only history</Label>
                  <h3>Inspect actual snapshots</h3>
                </div>
                <button
                  className="button-secondary export-button"
                  type="button"
                  onClick={() =>
                    download(`${result.caseId}.json`, pretty(result))
                  }
                >
                  Export real JSON trace
                </button>
              </div>
              <div
                className="history-tabs"
                role="tablist"
                aria-label="Twin-world branch snapshots"
              >
                {result.branches.map((branch, index) => (
                  <button
                    key={branch.label}
                    type="button"
                    className={
                      branchIndex === index
                        ? "history-tab is-selected"
                        : "history-tab"
                    }
                    aria-selected={branchIndex === index}
                    role="tab"
                    onClick={() => setBranchIndex(index)}
                  >
                    {branch.label}
                  </button>
                ))}
              </div>
              <div
                className="history-tabs history-snapshots"
                role="tablist"
                aria-label="Snapshot selection"
              >
                {snapshots.map(snapshot => (
                  <button
                    key={snapshot.key}
                    type="button"
                    className={
                      selectedSnapshot?.key === snapshot.key
                        ? "history-tab is-selected"
                        : "history-tab"
                    }
                    aria-selected={selectedSnapshot?.key === snapshot.key}
                    role="tab"
                    onClick={() => setSnapshotKey(snapshot.key)}
                  >
                    {snapshot.label}
                  </button>
                ))}
              </div>
              {selectedSnapshot && (
                <div className="snapshot-view" role="tabpanel">
                  <div className="snapshot-head">
                    <div>
                      <Label>
                        {selectedBranch?.label} · {selectedSnapshot.label}
                      </Label>
                      <strong>State v{selectedSnapshot.state.version}</strong>
                    </div>
                    <Status
                      tone={
                        selectedSnapshot.state.status === "complete"
                          ? "green"
                          : selectedSnapshot.state.status === "unknown" ||
                              selectedSnapshot.state.status === "human_review"
                            ? "amber"
                            : "neutral"
                      }
                    >
                      {selectedSnapshot.state.status.replaceAll("_", " ")}
                    </Status>
                  </div>
                  <div className="snapshot-meta">
                    <span>
                      steps{" "}
                      <b>
                        {selectedSnapshot.state.steps}/
                        {selectedSnapshot.state.maxSteps}
                      </b>
                    </span>
                    <span>
                      desks <b>{selectedSnapshot.state.intent.desks}</b>
                    </span>
                    <span>
                      chairs <b>{selectedSnapshot.state.intent.chairs}</b>
                    </span>
                    <span>
                      ledger events{" "}
                      <b>{selectedSnapshot.state.ledger.length}</b>
                    </span>
                  </div>
                  {selectedSnapshot.step && (
                    <div className="snapshot-validator">
                      <span className="field-label">Validator</span>
                      <p>{selectedSnapshot.step.validatorReason}</p>
                    </div>
                  )}
                  <div className="snapshot-table-wrap">
                    <table className="experiment-table">
                      <caption className="sr-only">
                        Effect statuses for selected snapshot
                      </caption>
                      <thead>
                        <tr>
                          <th>Effect</th>
                          <th>Label</th>
                          <th>Status</th>
                          <th>Qty</th>
                          <th>Preserved</th>
                        </tr>
                      </thead>
                      <tbody>{effectRows(selectedSnapshot.state)}</tbody>
                    </table>
                  </div>
                  <details className="snapshot-ledger" open>
                    <summary>
                      Ledger evidence · {selectedSnapshot.state.ledger.length}{" "}
                      events
                    </summary>
                    <div className="ledger-compact">
                      {selectedSnapshot.state.ledger.length === 0 ? (
                        <p className="experiment-inline-note">
                          No ledger events in this snapshot.
                        </p>
                      ) : (
                        selectedSnapshot.state.ledger.map(event => (
                          <div className="ledger-compact-row" key={event.id}>
                            <code>
                              #{event.sequence} · v{event.version}
                            </code>
                            <div>
                              <strong>
                                {event.kind} · {event.target}
                              </strong>
                              <p>{event.summary}</p>
                              <small>
                                {event.evidence
                                  ? "evidence=true"
                                  : "evidence=false"}{" "}
                                · {event.hash}
                              </small>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </details>
                </div>
              )}
            </div>

            <div className="twin-note">
              <strong>Isolation note</strong>
              <p>{result.note}</p>
              <p>
                Approval is fixed false for this isolated experiment. This trace
                is not a production reliability claim.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
