import { useRef, useState } from "react";
import type { Engine, RecoveryState } from "@shared/workbench";
import type { IntentCompileResult } from "@shared/experiments";
import { api, engineLabels, pretty } from "@/lib/workbench";
import { Action, Label, Status } from "@/components/WorkbenchUI";
import "./Experiments.css";

const PRESET = "Reduce desks to twelve; keep chairs and delivery unchanged.";
const MAX_TEXT_LENGTH = 2000;
const CONFIRMATION = "Confirm desks-only draft";

function formatRawOutput(rawOutput: string): string {
  try {
    return pretty(JSON.parse(rawOutput));
  } catch {
    return rawOutput;
  }
}

export interface IntentCompilerProps {
  state: RecoveryState | null;
  token: string;
  engine: Engine;
  disabled?: boolean;
  onApply: (desks: number, stateVersion: number) => Promise<void>;
}

type CompileRun = {
  requestedText: string;
  sessionId: string;
  stateVersion: number;
  engine: Engine;
  intent: RecoveryState["intent"];
  result: IntentCompileResult;
  finishedSessionId: string | null;
  finishedStateVersion: number | null;
};

function resultTone(result: IntentCompileResult): "green" | "amber" | "red" {
  return result.status === "draft"
    ? "green"
    : result.status === "clarify"
      ? "amber"
      : "red";
}

export function IntentCompiler({
  state,
  token,
  engine,
  disabled = false,
  onApply,
}: IntentCompilerProps) {
  const [text, setText] = useState(PRESET);
  const [confirmation, setConfirmation] = useState("");
  const [run, setRun] = useState<CompileRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const requestIsStale =
    !!run &&
    (run.requestedText !== text ||
      run.engine !== engine ||
      run.sessionId !== state?.sessionId ||
      run.stateVersion !== state?.version ||
      state?.status !== "active" ||
      run.finishedSessionId !== state?.sessionId ||
      run.finishedStateVersion !== state?.version);
  const draftMatchesCurrent =
    !!run?.result.draft &&
    run.result.draft.chairs === state?.intent.chairs &&
    run.result.draft.delivery === state?.intent.delivery &&
    run.result.stateVersion === state?.version;
  const canApply =
    !!run &&
    run.result.status === "draft" &&
    !requestIsStale &&
    draftMatchesCurrent &&
    confirmation === CONFIRMATION &&
    !busy &&
    !applying &&
    !disabled &&
    !!state &&
    state.status === "active";

  async function compile() {
    const requestedText = text;
    const requestedState = stateRef.current;
    if (busy || !requestedState || requestedState.status !== "active") return;
    if (!requestedText.trim()) {
      setError("Enter a desks-only request before compiling.");
      return;
    }
    setBusy(true);
    setError(null);
    setConfirmation("");
    const captured = {
      requestedText,
      sessionId: requestedState.sessionId,
      stateVersion: requestedState.version,
      engine,
      intent: { ...requestedState.intent },
    };
    try {
      const result = await api.compile(
        captured.sessionId,
        captured.requestedText,
        captured.stateVersion,
        captured.engine,
        token
      );
      const finishedState = stateRef.current;
      setRun({
        ...captured,
        result,
        finishedSessionId: finishedState?.sessionId ?? null,
        finishedStateVersion: finishedState?.version ?? null,
      });
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The intent compiler could not complete."
      );
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    const currentState = stateRef.current;
    if (!run || !run.result.draft || !canApply || !currentState) return;
    setApplying(true);
    setError(null);
    try {
      await onApply(run.result.draft.desks, run.result.stateVersion);
      setConfirmation("");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The desks-only draft could not be applied."
      );
    } finally {
      setApplying(false);
    }
  }

  return (
    <section
      className="experiment-panel intent-compiler"
      aria-labelledby="intent-compiler-title"
      aria-busy={busy || applying}
    >
      <header className="experiment-header">
        <div>
          <Label>Intent / controlled draft</Label>
          <h2 id="intent-compiler-title">Compile a desks-only revision</h2>
        </div>
        <span className="experiment-engine">{engineLabels[engine]}</span>
      </header>
      <div className="experiment-body">
        <label className="experiment-field" htmlFor="intent-request">
          <span className="field-label">Natural-language request</span>
          <textarea
            id="intent-request"
            value={text}
            maxLength={MAX_TEXT_LENGTH}
            rows={3}
            onChange={event => setText(event.target.value)}
            aria-describedby="intent-request-help intent-request-count"
            placeholder={PRESET}
            disabled={busy}
          />
          <span id="intent-request-help" className="field-help">
            Only desks may change. Chairs and delivery are carried through
            unchanged.
          </span>
          <span id="intent-request-count" className="field-count">
            {text.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()}
          </span>
        </label>
        <div className="experiment-actions">
          <Action
            busy={busy}
            disabled={busy || !state || state.status !== "active"}
            onClick={() => void compile()}
          >
            Compile draft
          </Action>
          {!state && (
            <span className="experiment-inline-note">
              Start a session before compiling.
            </span>
          )}
          {state && state.status !== "active" && (
            <span className="experiment-inline-note">
              This session is not active; start a new one before compiling.
            </span>
          )}
        </div>
        {error && (
          <div className="experiment-error" role="alert">
            {error}
          </div>
        )}

        {!run && !error && (
          <div className="experiment-empty" role="status">
            <span className="empty-mark" aria-hidden="true">
              01
            </span>
            <div>
              <strong>No draft compiled</strong>
              <p>
                The compiler calls the selected engine only when you press
                Compile draft.
              </p>
            </div>
          </div>
        )}

        {run && (
          <article
            className={`compile-result ${requestIsStale ? "is-stale" : ""}`}
            aria-label="Intent compile result"
          >
            <div className="result-heading">
              <div>
                <Label>Captured result · v{run.result.stateVersion}</Label>
                <h3>
                  <Status tone={resultTone(run.result)}>
                    {run.result.status}
                  </Status>
                </h3>
              </div>
              {requestIsStale ? (
                <Status tone="amber">Read-only historical preview</Status>
              ) : (
                <Status tone={draftMatchesCurrent ? "green" : "red"}>
                  {draftMatchesCurrent
                    ? "Current state"
                    : "Preservation mismatch"}
                </Status>
              )}
            </div>

            {requestIsStale && (
              <p className="stale-note" role="status">
                This result is retained for inspection, but the request, engine,
                session, or state version changed. Recompile before applying.
              </p>
            )}
            {run.result.status === "clarify" && (
              <div className="result-callout result-callout-amber">
                <strong>Clarification needed</strong>
                <p>
                  {run.result.question ||
                    "The compiler did not return a clarification question."}
                </p>
              </div>
            )}
            {run.result.status === "rejected" && (
              <div className="result-callout result-callout-red">
                <strong>Request rejected</strong>
                <p>{run.result.reason}</p>
              </div>
            )}

            <div className="compile-grid">
              <div className="compile-card">
                <Label>Desks</Label>
                <strong className="desk-delta">
                  {run.intent.desks} <span aria-hidden="true">→</span>{" "}
                  {run.result.draft?.desks ?? "—"}
                </strong>
                <small>Captured current → proposed</small>
              </div>
              <div className="compile-card">
                <Label>Chairs</Label>
                <strong>{run.result.draft?.chairs ?? run.intent.chairs}</strong>
                <small>
                  {run.result.draft
                    ? "Preserved exactly"
                    : "Current value · no executable draft"}
                </small>
              </div>
              <div className="compile-card">
                <Label>Delivery</Label>
                <strong className="compile-value">
                  {run.result.draft?.delivery ?? run.intent.delivery}
                </strong>
                <small>
                  {run.result.draft
                    ? "Preserved exactly"
                    : "Current value · no executable draft"}
                </small>
              </div>
            </div>

            <dl className="compile-meta">
              <div>
                <dt>MODEL</dt>
                <dd>{run.result.model ?? "null"}</dd>
              </div>
              <div>
                <dt>ENGINE</dt>
                <dd>{engineLabels[run.result.engine]}</dd>
              </div>
              <div>
                <dt>CONFIRMATION</dt>
                <dd>Required · no action taken</dd>
              </div>
              <div>
                <dt>REASON</dt>
                <dd>{run.result.reason}</dd>
              </div>
            </dl>

            {run.result.status === "draft" && run.result.draft && (
              <div className="compile-confirmation">
                <label
                  className="experiment-field"
                  htmlFor="intent-confirmation"
                >
                  <span className="field-label">Manual confirmation</span>
                  <input
                    id="intent-confirmation"
                    value={confirmation}
                    onChange={event => setConfirmation(event.target.value)}
                    placeholder={CONFIRMATION}
                    autoComplete="off"
                    disabled={requestIsStale || disabled || busy || applying}
                    aria-describedby="intent-confirmation-help"
                  />
                  <span id="intent-confirmation-help" className="field-help">
                    Type exactly “{CONFIRMATION}”. This only asks the parent to
                    revise desks; it does not approve or run a step.
                  </span>
                </label>
                <Action
                  secondary
                  busy={applying}
                  disabled={!canApply}
                  onClick={() => void apply()}
                >
                  Apply desks-only draft
                </Action>
              </div>
            )}

            <details className="compile-details">
              <summary>Raw JSON and hashes</summary>
              <dl className="compile-meta compile-hashes">
                <div>
                  <dt>SOURCE SHA-256</dt>
                  <dd>
                    <code>{run.result.sourceSha256}</code>
                  </dd>
                </div>
                <div>
                  <dt>PUBLIC INPUT SHA-256</dt>
                  <dd>
                    <code>{run.result.publicInputSha256}</code>
                  </dd>
                </div>
                <div>
                  <dt>SCHEMA</dt>
                  <dd>{run.result.schemaValid ? "valid" : "invalid"}</dd>
                </div>
              </dl>
              <pre aria-label="Raw compiler JSON">
                {formatRawOutput(run.result.rawOutput)}
              </pre>
            </details>
          </article>
        )}
      </div>
    </section>
  );
}
