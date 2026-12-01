import { useState } from "react";
import { Download, Route } from "lucide-react";
import type { Engine, RecoveryState } from "@shared/workbench";
import type { RecoveryRun } from "@shared/recoveryRun";
import { Action, Label, Status } from "./WorkbenchUI";
import { download, pretty } from "@/lib/workbench";
import "./ResearchV3.css";

export function BoundedRecovery({
  state,
  engine,
  busy,
  disabled,
  run,
  onRun,
}: {
  state: RecoveryState | null;
  engine: Engine;
  busy: boolean;
  disabled: boolean;
  run: RecoveryRun | null;
  onRun: (cap: number) => void;
}) {
  const [cap, setCap] = useState(4);
  return (
    <section className="bounded-controller" aria-labelledby="bounded-title">
      <Label>Bounded autonomy / original runtime</Label>
      <h3 id="bounded-title">Advance until the human boundary.</h3>
      <p className="engine-note">
        Let the agent reconcile evidence across several steps. It stops at the
        first rejection or human boundary. Approval never happens automatically.
      </p>
      <label className="run-cap">
        Maximum proposals
        <select
          value={cap}
          disabled={busy || disabled}
          onChange={event => setCap(Number(event.target.value))}
        >
          {[1, 2, 3, 4, 5, 6].map(value => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      <Action
        busy={busy}
        disabled={disabled || !state || state.status !== "active"}
        onClick={() => onRun(cap)}
      >
        <Route size={16} /> Run to boundary
      </Action>
      <p className="micro-note">
        {engine === "deterministic"
          ? "0 hosted calls. Rules control, not model adaptation."
          : `Reserves up to ${cap} hosted requests; no internal recovery retries. Up to 60 seconds per request. Uses project credits.`}{" "}
        One user-started run only; no background monitor.
      </p>
      {run && (
        <div className="run-receipt" aria-live="polite">
          <Status
            tone={
              run.stopReason === "complete"
                ? "green"
                : run.stopReason === "provider_failure" ||
                    run.stopReason === "rejection"
                  ? "red"
                  : "amber"
            }
          >
            Run stopped
          </Status>
          <strong>{run.stopReason.replaceAll("_", " ")}</strong>
          <p>
            {run.attemptedSteps}/{run.maxSteps} attempts · {run.modelCalls}/
            {run.maxCalls} hosted requests · final v{run.finalState.version}
          </p>
          {run.providerError && <p role="alert">{run.providerError}</p>}
          {state && state.version !== run.finalState.version && (
            <small>
              Historical receipt. Current state is v{state.version}; a decision
              or revision does not execute a proposal.
            </small>
          )}
          <ol className="run-trace">
            {run.steps.map((step, index) => (
              <li key={`${step.state.version}-${index}`}>
                <b>
                  {String(index + 1).padStart(2, "0")} /{" "}
                  {step.proposal?.operation || "No valid proposal"}
                </b>
                <span>
                  {step.accepted ? "Accepted" : "Blocked / rejected"} · v
                  {step.state.version}
                </span>
              </li>
            ))}
          </ol>
          <button
            className="text-button"
            onClick={() => download("retrace-bounded-run.json", pretty(run))}
          >
            <Download size={14} /> Export actual run
          </button>
        </div>
      )}
    </section>
  );
}
