import { useState } from "react";
import type { IntentControlEvaluation } from "@shared/experiments";
import { api, download, pretty } from "@/lib/workbench";
import { Action, ErrorNotice, Label, Panel, Status } from "./WorkbenchUI";

export function IntentEvaluation() {
  const [result, setResult] = useState<IntentControlEvaluation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api.intentControl());
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Extraction evaluation failed."
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Intent extraction · separate task" number="EXTRACT">
      <div className="panel-body">
        <Label>Rules control only · no paid model calls</Label>
        <p className="micro-note">
          Measure typed intent extraction before any recovery transition. This
          authored smoke suite is separate from the pending compact-base/adapted
          comparison.
        </p>
        <Action
          busy={busy}
          disabled={busy}
          secondary
          onClick={() => void run()}
        >
          Run extraction control
        </Action>
        <ErrorNotice error={error} />
        {result && (
          <>
            <div className="experiment-summary">
              <div>
                <strong>
                  {result.exactMatches}/{result.cases} exact status + quantity
                  matches
                </strong>
                <p>
                  {result.schemaValid}/{result.cases} schema valid ·{" "}
                  {result.preservationPassed}/{result.cases} preservation checks
                  · {result.actionsTaken} actions
                </p>
                <small>{result.note}</small>
              </div>
            </div>
            <details>
              <summary>Inspect every authored fixture</summary>
              <div className="evaluation-rows">
                {result.rows.map(row => (
                  <div key={row.id} className="evaluation-row">
                    <code>{row.id}</code>
                    <p>
                      {row.expectedStatus} / {row.expectedDesks ?? "no draft"} →{" "}
                      {row.actualStatus} / {row.actualDesks ?? "no draft"}
                    </p>
                    <Status tone={row.passed ? "green" : "amber"}>
                      {row.passed ? "Pass" : "Inspect"}
                    </Status>
                  </div>
                ))}
              </div>
            </details>
            <button
              className="text-button"
              onClick={() =>
                download("intent-extraction-control.json", pretty(result))
              }
            >
              Export measured extraction results
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}
