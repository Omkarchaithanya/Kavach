import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock3,
  LockKeyhole,
} from "lucide-react";
import type { RecoveryState } from "@shared/workbench";
import { recoveryActivityLabel } from "@/lib/recoveryPresentation";
import "./RecoveryActivity.css";

export function RecoveryActivity({
  state,
  busy,
}: {
  state: RecoveryState | null;
  busy: string | null;
}) {
  const recent = state?.ledger.slice(-4) ?? [];
  const label = recoveryActivityLabel(state, busy);
  return (
    <section
      className="recovery-activity"
      aria-labelledby="recovery-activity-title"
    >
      <header>
        <div>
          <Activity size={17} />
          <h2 id="recovery-activity-title">Actual run activity</h2>
        </div>
        <span className={busy ? "is-busy" : ""} role="status">
          {busy ? (
            <Clock3 size={13} />
          ) : state?.status === "complete" ? (
            <CheckCircle2 size={13} />
          ) : (
            <LockKeyhole size={13} />
          )}
          {label}
        </span>
      </header>
      {recent.length ? (
        <ol className="activity-events">
          {recent.map((event, index) => (
            <li key={event.id}>
              <div className="activity-event-kicker">
                <span>{String(event.sequence).padStart(2, "0")}</span>
                <code>v{event.version}</code>
                {event.evidence && <small>EVIDENCE</small>}
              </div>
              <strong>{event.kind.replaceAll("_", " ")}</strong>
              <p>{event.summary}</p>
              {index < recent.length - 1 && (
                <ArrowRight
                  size={14}
                  className="activity-event-arrow"
                  aria-hidden="true"
                />
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="activity-empty">
          <span>01 / Create a session</span>
          <ArrowRight size={14} />
          <span>02 / Apply your revision</span>
          <ArrowRight size={14} />
          <span>03 / Run & inspect</span>
        </div>
      )}
      <footer>
        <span>
          {state
            ? `${state.ledger.length} recorded events · session ${state.sessionId.slice(0, 8)} · current v${state.version}`
            : "No session, events or model proposals yet."}
        </span>
        <span>Public ledger only · not an illustrative replay</span>
      </footer>
    </section>
  );
}
