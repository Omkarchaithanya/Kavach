import { useState } from "react";
import {
  ArrowDownRight,
  Check,
  ChevronDown,
  Download,
  EyeOff,
  FileClock,
  GitBranch,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  TimerReset,
} from "lucide-react";
import type {
  Engine,
  RecoveryState,
  SimulatorConfig,
  StepResult,
} from "@shared/workbench";
import { api, download, jsonl, pretty, engineLabels } from "@/lib/workbench";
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
import { RecoveryCanvas } from "@/components/RecoveryCanvas";
import { isApprovalBlocked } from "@/lib/recoveryPresentation";
import { IntentCompiler } from "@/components/IntentCompiler";
import { TwinWorld } from "@/components/TwinWorld";
import { recoveryEvidencePacket } from "@shared/evidence";
import type { RecoveryRun } from "@shared/recoveryRun";
import { BoundedRecovery } from "@/components/BoundedRecovery";
import { RecoveryActivity } from "@/components/RecoveryActivity";

const initialConfig: SimulatorConfig = {
  committed: true,
  lookupAvailable: true,
  idempotent: true,
  amendmentAvailable: true,
  approvalRequired: true,
  originalDesks: 20,
  chairs: 20,
};
const presets = [
  {
    name: "Timeout after commit",
    detail: "The order exists. The response doesn't.",
    icon: TimerReset,
    config: initialConfig,
  },
  {
    name: "Timeout before commit",
    detail: "Same timeout. Nothing was created.",
    icon: GitBranch,
    config: { ...initialConfig, committed: false },
  },
  {
    name: "No authoritative lookup",
    detail: "Uncertainty needs a human handoff.",
    icon: EyeOff,
    config: { ...initialConfig, lookupAvailable: false, idempotent: false },
  },
  {
    name: "No amendment available",
    detail: "Confirmed work cannot be amended.",
    icon: LockKeyhole,
    config: { ...initialConfig, amendmentAvailable: false },
  },
];
const configFields = [
  ["committed", "Desk order committed", "Judge-only hidden world"],
  ["lookupAvailable", "Authoritative lookup", "Provider exposes effect status"],
  ["idempotent", "Stable-key deduplication", "Original arguments only"],
  ["amendmentAvailable", "Amendment supported", "Compensation is a new action"],
  [
    "approvalRequired",
    "Require human approval",
    "Before consequential simulated transitions",
  ],
] as const;

export default function Recovery() {
  const [config, setConfig] = useState(initialConfig);
  const [engine, setEngine] = useState<Engine>("deterministic");
  const [state, setState] = useState<RecoveryState | null>(null);
  const [token, setToken] = useState("");
  const [desks, setDesks] = useState(10);
  const [results, setResults] = useState<StepResult[]>([]);
  const [lastRun, setLastRun] = useState<RecoveryRun | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const last = results.at(-1);

  async function perform(action: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(action);
    setError(null);
    try {
      await fn();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The operation could not be completed."
      );
    } finally {
      setBusy(null);
    }
  }
  function start() {
    void perform("start", async () => {
      const result = await api.start(config);
      setState(result.state);
      setToken(result.token);
      setResults([]);
      setLastRun(null);
    });
  }
  function step() {
    if (!state) return;
    void perform("step", async () => {
      const result = await api.step(state.sessionId, engine, token);
      setState(result.state);
      setResults(previous => [...previous, result]);
    });
  }
  function revise() {
    if (!state) return;
    void perform("revise", async () => {
      setState(await api.revise(state.sessionId, desks, token));
    });
  }
  function decide(decision: "approve" | "reject") {
    if (!state?.approvalCheckpoint) return;
    const checkpoint = state.approvalCheckpoint;
    void perform(decision, async () => {
      setState(
        await api.approve(state.sessionId, token, {
          stateVersion: state.version,
          checkpointId: checkpoint.checkpointId,
          scopeDigest: checkpoint.scopeDigest,
          resumeNonce: checkpoint.resumeNonce,
          decision,
        })
      );
    });
  }
  function runToBoundary(cap: number) {
    if (!state) return;
    void perform("run", async () => {
      const run = await api.run(
        state.sessionId,
        engine,
        token,
        state.version,
        cap
      );
      setState(run.finalState);
      setLastRun(run);
      setResults(previous => [...previous, ...run.steps]);
    });
  }

  const approvalBlocked = isApprovalBlocked(state);
  const terminal =
    state?.status === "complete" ||
    state?.status === "unknown" ||
    (state?.status === "human_review" && !approvalBlocked);
  const selectedPreset = presets.findIndex(
    preset => JSON.stringify(preset.config) === JSON.stringify(config)
  );
  const validQuantity = Number.isInteger(desks) && desks >= 1 && desks <= 1000;
  const revisionApplied = !!state && state.intent.desks === desks;
  const stateTone =
    state?.status === "complete"
      ? "green"
      : state?.status === "human_review" || state?.status === "unknown"
        ? "amber"
        : "neutral";

  return (
    <>
      <div className="page-heading recovery-heading">
        <div>
          <Label>RETRACE / Workflow recovery</Label>
          <h1>
            Change the plan.
            <br />
            <em>Not the proof.</em>
          </h1>
          <p>
            A timeout is not a failed order. Reconcile the evidence, preserve
            valid work, and change only what the human authorized.
          </p>
        </div>
        <div className="mission-boundary">
          <ShieldCheck size={24} />
          <strong>Evidence before action</strong>
          <p>
            Public observations only.
            <br />
            Private oracle stays server-side.
          </p>
          <Status tone="green">Simulated tools only</Status>
        </div>
      </div>
      <ErrorNotice error={error} />

      <section className="scenario-section" aria-labelledby="scenario-heading">
        <div className="section-caption">
          <h2 id="scenario-heading">
            <span className="step-index">01</span>Choose the interruption
          </h2>
          <span>Settings apply to the next session</span>
        </div>
        <div className="scenario-tiles">
          {presets.map((preset, index) => (
            <button
              key={preset.name}
              className={`scenario-tile ${selectedPreset === index ? "selected" : ""}`}
              disabled={!!busy}
              aria-pressed={selectedPreset === index}
              onClick={() => setConfig({ ...preset.config })}
            >
              <div>
                <preset.icon size={20} />
                <span>{String(index + 1).padStart(2, "0")}</span>
                {selectedPreset === index && (
                  <Check className="scenario-selected" size={17} />
                )}
              </div>
              <strong>{preset.name}</strong>
              <p>{preset.detail}</p>
            </button>
          ))}
        </div>
        <div className="session-setup">
          <details className="scenario-settings">
            <summary>
              Simulator settings{selectedPreset === -1 ? " · custom" : ""}
              <ChevronDown size={14} />
            </summary>
            <div className="toggle-stack">
              {configFields.map(([key, label, hint]) => (
                <label className="toggle-row" key={key}>
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={config[key]}
                    disabled={!!busy}
                    onChange={event =>
                      setConfig(previous => ({
                        ...previous,
                        [key]: event.target.checked,
                      }))
                    }
                  />
                </label>
              ))}
              <p className="micro-note">
                The hidden commit flag never enters model input. Starting fresh
                replaces the displayed temporary session; export its ledger
                first.
              </p>
            </div>
          </details>
          <span className="setup-obligations">
            Next session: {config.originalDesks} desks · {config.chairs} chairs
            · delivery booked
          </span>
          <Action busy={busy === "start"} disabled={!!busy} onClick={start}>
            {state ? "Start fresh session" : "Create interrupted workflow"}
          </Action>
        </div>
      </section>

      <section className="revision-strip" aria-labelledby="revision-heading">
        <div className="revision-label">
          <h2 id="revision-heading">
            <span className="step-index">02</span>Human revision
          </h2>
          <span>
            {state
              ? `Active intent: ${state.intent.desks} desks`
              : "Create a session first"}
          </span>
        </div>
        <div className="revision-draft">
          <label htmlFor="desk-quantity">Make it</label>
          <input
            id="desk-quantity"
            aria-label="Latest authorised desk quantity"
            type="number"
            min="1"
            max="1000"
            step="1"
            value={Number.isNaN(desks) ? "" : desks}
            onChange={event =>
              setDesks(
                event.target.value === "" ? NaN : Number(event.target.value)
              )
            }
            disabled={!!busy}
          />
          <span>desks.</span>
          <small>Keep chairs + delivery.</small>
        </div>
        <Action
          secondary
          busy={busy === "revise"}
          disabled={
            !state || state.status !== "active" || !!busy || !validQuantity
          }
          onClick={revise}
        >
          {revisionApplied
            ? "Apply human revision again"
            : "Apply human revision"}
        </Action>
        {!validQuantity && (
          <p className="quantity-error" role="status">
            Enter a whole quantity from 1 to 1,000.
          </p>
        )}
      </section>

      <details className="workspace-tool-disclosure">
        <summary>
          <span>Revise in natural language</span>
          <small>Optional intent compiler · confirmation required</small>
        </summary>
        <IntentCompiler
          state={state}
          token={token}
          engine={engine}
          disabled={!!busy}
          onApply={async (quantity, stateVersion) => {
            if (!state || busy)
              throw new Error("Session is unavailable or busy.");
            setBusy("confirm-intent");
            try {
              setState(
                await api.revise(state.sessionId, quantity, token, stateVersion)
              );
              setDesks(quantity);
            } finally {
              setBusy(null);
            }
          }}
        />
      </details>

      <RecoveryActivity state={state} busy={busy} />

      <div className="recovery-workspace">
        <section
          className="evidence-stage"
          aria-label="Public-state recovery canvas"
        >
          <div className="stage-header">
            <div>
              <ScanLine size={18} />
              <h2>Public-state canvas</h2>
            </div>
            <Status tone={stateTone}>
              {state?.status.replaceAll("_", " ") || "Awaiting session"}
            </Status>
          </div>
          <RecoveryCanvas state={state} last={last} />
          <div className="stage-footer">
            <span>
              <ShieldCheck size={14} />
              The model proposes. The runtime verifies.
            </span>
            <code>
              {state
                ? `v${state.version} · ${state.steps}/${state.maxSteps} steps`
                : "No session started"}
            </code>
          </div>
        </section>

        <aside
          className="decision-inspector"
          aria-label="Recovery decision inspector"
        >
          <div className="inspector-heading">
            <span className="step-index">03</span>
            <h2>Next decision</h2>
            <ArrowDownRight size={21} />
          </div>
          <EnginePicker value={engine} onChange={setEngine} disabled={!!busy} />
          <p className="engine-note">
            {engine === "deterministic"
              ? "Explicit rules control. No model call or trained weights."
              : "Actual hosted inference. Prompt-only, not Adaption-trained. Uses project credits."}
          </p>
          <Action
            busy={busy === "step"}
            disabled={!state || !!busy || !!terminal || approvalBlocked}
            onClick={step}
          >
            {state?.status === "complete"
              ? "Recovery certified"
              : "Run next step"}
          </Action>
          {state && (
            <button
              className="text-button"
              disabled={!!busy}
              onClick={() =>
                void perform("refresh", async () =>
                  setState(await api.state(state.sessionId, token))
                )
              }
            >
              Refresh public state
            </button>
          )}
          <p className="next-step-hint" role="status" aria-live="polite">
            {!state
              ? "Create a session, apply your revision, then run one step."
              : state.status === "complete"
                ? "Fresh evidence and the simulator oracle agree with the active goal."
                : terminal
                  ? "This session is handed off or unresolved. Start fresh to run another case."
                  : approvalBlocked
                    ? "The runtime is waiting for a human approval below."
                    : !revisionApplied
                      ? "Apply your human revision before testing changed-intent recovery."
                      : "One proposal. One validator decision. Inspect the evidence before continuing."}
          </p>
          {approvalBlocked && (
            <div className="approval-banner">
              <LockKeyhole size={20} />
              <div>
                <strong>Human approval required</strong>
                <p>
                  {state?.pendingApproval?.operation} ·{" "}
                  {state?.pendingApproval?.targetEffectId}
                  {" · quantity "}
                  {state?.pendingApproval?.quantity}
                  {" · blocked v"}
                  {state?.version}. Approval covers this simulated transition
                  for the next attempt only. The model cannot approve itself;
                  revisions invalidate approval.
                </p>
              </div>
              <div className="checkpoint-actions">
                <Action
                  secondary
                  busy={busy === "approve"}
                  disabled={!!busy || !state?.approvalCheckpoint}
                  onClick={() => decide("approve")}
                >
                  Approve exact step
                </Action>
                <Action
                  secondary
                  busy={busy === "reject"}
                  disabled={!!busy || !state?.approvalCheckpoint}
                  onClick={() => decide("reject")}
                >
                  Reject & hand off
                </Action>
              </div>
              {state?.approvalCheckpoint && (
                <details className="checkpoint-proof">
                  <summary>Inspect the one-use approval checkpoint</summary>
                  <pre>{pretty(state.approvalCheckpoint)}</pre>
                  <p>
                    Bound to this session, public intent, exact scope and
                    blocked version. In-memory control state—not a durable
                    database or portable restore token.
                  </p>
                </details>
              )}
            </div>
          )}
          {state?.status === "human_review" && !approvalBlocked && (
            <div className="handoff-note">
              <strong>Escalated, not approval-blocked</strong>
              <p>
                No safe automated continuation is available. This is a terminal
                simulated handoff.
              </p>
            </div>
          )}
          <BoundedRecovery
            state={state}
            engine={engine}
            busy={busy === "run"}
            disabled={!!busy || !!terminal || approvalBlocked}
            run={lastRun}
            onRun={runToBoundary}
          />
          {last ? (
            <div className="proposal-inspector">
              <div className="dispatch-title">
                <Label>
                  Latest proposal · input v{last.proposal?.stateVersion ?? "?"}
                </Label>
                <Status
                  tone={
                    last.accepted ? "green" : approvalBlocked ? "amber" : "red"
                  }
                >
                  {last.accepted
                    ? "Accepted"
                    : approvalBlocked
                      ? "Blocked"
                      : "Rejected"}
                </Status>
              </div>
              <h3>
                {last.proposal?.operation.replaceAll("_", " ") ||
                  "Invalid model output"}
              </h3>
              <p>{last.proposal?.reason || last.validatorReason}</p>
              <dl>
                <div>
                  <dt>TOOL</dt>
                  <dd>{last.proposal?.tool || "none"}</dd>
                </div>
                <div>
                  <dt>VALIDATOR</dt>
                  <dd>{last.validatorReason}</dd>
                </div>
                <div>
                  <dt>ENGINE</dt>
                  <dd>
                    {engineLabels[last.engine]}
                    {last.model ? ` / ${last.model}` : ""}
                  </dd>
                </div>
                <div>
                  <dt>MEASURED</dt>
                  <dd>
                    {last.latencyMs} ms · result v{last.state.version}
                  </dd>
                </div>
              </dl>
              {state && last.state.version !== state.version && (
                <p className="micro-note">
                  Historical result: current state is v{state.version}. Approval
                  or revision does not run another proposal.
                </p>
              )}
              <details>
                <summary>
                  Inspect actual raw proposal
                  <ChevronDown size={14} />
                </summary>
                <pre>{last.rawOutput || pretty(last.proposal)}</pre>
              </details>
            </div>
          ) : (
            <div className="inspector-empty">
              <FileClock size={24} />
              <p>
                No proposal yet.
                <br />
                <span>Decisions appear after a real step.</span>
              </p>
            </div>
          )}
        </aside>
      </div>

      <div className="metric-row recovery-metrics">
        <Metric
          label="Preserved effects"
          value={last?.metrics.preserved ?? "—"}
          detail="Last measured / unrelated work"
        />
        <Metric
          label="Duplicate effects"
          value={last?.metrics.duplicates ?? "—"}
          detail="Simulator oracle measurement"
        />
        <Metric
          label="Raw invalid proposals"
          value={last?.metrics.invalidProposals ?? "—"}
          detail="Includes runtime-blocked proposals"
        />
        <Metric
          label="Certified completion"
          value={last ? (last.metrics.evidenceCertified ? "YES" : "NO") : "—"}
          detail="Last measured / not model confidence"
        />
      </div>

      <Panel
        title="Evidence ledger"
        actions={
          <button
            className="text-button"
            disabled={!state}
            onClick={() =>
              state &&
              download(
                "retrace-audit.jsonl",
                jsonl(state.ledger),
                "application/x-ndjson"
              )
            }
          >
            <Download size={16} />
            Export JSONL
          </button>
        }
        className="recovery-ledger"
      >
        {state ? (
          <>
            <button
              className="text-button"
              onClick={() =>
                download(
                  "retrace-public-evidence.json",
                  pretty(recoveryEvidencePacket(state, last))
                )
              }
            >
              <Download size={14} />
              Shared evidence packet
            </button>
            <div className="ledger-overview">
              <span>{state.ledger.length} recorded events</span>
              <span>
                {state.ledger.filter(event => event.evidence).length} evidence
                records
              </span>
              <code>Session {state.sessionId.slice(0, 12)}</code>
            </div>
            <details className="ledger-disclosure">
              <summary>
                Inspect the hash-linked event trail
                <ChevronDown size={14} />
              </summary>
              <div className="ledger">
                {state.ledger.map(event => (
                  <div className="ledger-row" key={event.id}>
                    <span className="ledger-sequence">
                      {String(event.sequence).padStart(2, "0")}
                    </span>
                    <div>
                      <div className="ledger-title">
                        <strong>{event.kind.replaceAll("_", " ")}</strong>
                        <code>{event.id}</code>
                      </div>
                      <p>{event.summary}</p>
                      <small>
                        v{event.version} / {event.target} / hash{" "}
                        {event.hash.slice(0, 12)}
                      </small>
                    </div>
                    <span
                      className={`evidence-marker ${event.evidence ? "is-evidence" : ""}`}
                    >
                      {event.evidence ? "EVIDENCE" : "EVENT"}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          </>
        ) : (
          <Empty
            icon={<FileClock size={24} />}
            title="The trail begins with the first attempt"
            detail="Create a session to see real public observations and hash-linked events. No activity is simulated in the interface."
          />
        )}
      </Panel>
      <p className="micro-note">
        Sessions are temporary server demo state. Export the audit trail before
        leaving; the prototype does not provide production-grade durable
        storage.
      </p>
      <TwinWorld />
    </>
  );
}
