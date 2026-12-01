import { useState } from "react";
import {
  ArrowRight,
  CircleHelp,
  FileCheck2,
  GitBranch,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import type { Effect, RecoveryState, StepResult } from "@shared/workbench";
import { Label, Status } from "./WorkbenchUI";
import "./RecoveryCanvas.css";

function effectTone(effect: Effect) {
  return effect.status === "CONFIRMED"
    ? ("green" as const)
    : effect.status === "UNKNOWN" || effect.status === "PENDING"
      ? ("amber" as const)
      : ("neutral" as const);
}
function quantityLabel(effect: Effect) {
  return effect.status === "UNKNOWN" || effect.status === "PENDING"
    ? "Attempted quantity"
    : effect.status === "ABSENT"
      ? "Original request quantity"
      : "Public effect quantity";
}

export function RecoveryCanvas({
  state,
  last,
}: {
  state: RecoveryState | null;
  last: StepResult | undefined;
}) {
  const [selectedId, setSelectedId] = useState("effect-desks");
  if (!state)
    return (
      <div className="recovery-canvas recovery-canvas--empty">
        <div className="recovery-canvas__empty-orbit" aria-hidden="true">
          <GitBranch size={34} />
        </div>
        <Label>Intent → evidence → decision</Label>
        <h2>No public observations yet.</h2>
        <p>
          Create an interrupted workflow above. Then change the desk quantity
          and watch the runtime reconcile one step at a time.
        </p>
        <div className="recovery-canvas__empty-rule">
          <span />
          No blind retries
          <span />
        </div>
      </div>
    );

  const selected =
    state.effects.find(effect => effect.id === selectedId) || state.effects[0];
  const events =
    selected?.evidenceIds.map(id => ({
      id,
      event: state.ledger.find(event => event.id === id),
    })) || [];
  const latest = events.at(-1);
  const earlier = events.slice(0, -1);
  const resultEffect = last?.state.effects.find(
    effect => effect.id === last.proposal?.targetEffectId
  );

  return (
    <div className="recovery-canvas">
      <div className="recovery-canvas__intent">
        <div>
          <Label>Original authorization</Label>
          <strong>
            {state.originalIntent.desks}
            <span> desks</span>
          </strong>
        </div>
        <ArrowRight size={22} aria-hidden="true" />
        <div className="recovery-canvas__active-intent">
          <Label>Active authorized intent</Label>
          <strong>
            {state.intent.desks}
            <span> desks</span>
          </strong>
        </div>
        <div className="recovery-canvas__intent-preserved">
          <ShieldCheck size={17} />
          <p>
            Keep {state.intent.chairs} chairs.
            <br />
            Delivery {state.intent.delivery}.
          </p>
        </div>
      </div>
      <div className="recovery-canvas__map-caption">
        <span>Effect map</span>
        <span>Select an effect to inspect its evidence</span>
      </div>
      <div
        className="recovery-canvas__effects"
        aria-label="Public effect nodes"
      >
        {state.effects.map(effect => (
          <button
            key={effect.id}
            type="button"
            aria-pressed={selected?.id === effect.id}
            onClick={() => setSelectedId(effect.id)}
            className={`recovery-canvas__effect ${effect.id === "effect-desks" ? "is-desk" : ""} ${selected?.id === effect.id ? "is-selected" : ""}`}
          >
            <div className="recovery-canvas__node-title">
              <Label>{effect.label}</Label>
              {effect.preserved ? (
                <ShieldCheck size={17} />
              ) : (
                <ScanSearch size={17} />
              )}
            </div>
            <strong className="recovery-canvas__quantity">
              {effect.quantity}
              <span>
                {effect.id === "effect-delivery" ? " booking" : " units"}
              </span>
            </strong>
            <span className="recovery-canvas__quantity-label">
              {quantityLabel(effect)}
            </span>
            <div className="recovery-canvas__node-status">
              <Status tone={effectTone(effect)}>{effect.status}</Status>
              <span>{effect.preserved ? "Preserved" : "In scope"}</span>
            </div>
          </button>
        ))}
      </div>
      {selected && (
        <div className="recovery-canvas__evidence">
          <div className="recovery-canvas__evidence-heading">
            <FileCheck2 size={18} />
            <h3>{selected.label} evidence</h3>
            <code>{selected.id}</code>
          </div>
          {selected.status === "UNKNOWN" && (
            <p className="recovery-canvas__uncertainty">
              A timeout does not establish whether this effect exists. The
              quantity above is the attempted request, not a confirmed outcome.
            </p>
          )}
          {selected.status === "ABSENT" && (
            <p className="recovery-canvas__uncertainty">
              Authoritative absence is confirmed. The quantity above is the
              original request, not an existing order.
            </p>
          )}
          {latest ? (
            <article className="recovery-canvas__stamp">
              <div>
                <code>{latest.id}</code>
                <Status tone={latest.event?.evidence ? "green" : "neutral"}>
                  {latest.event?.evidence ? "Evidence record" : "Public event"}
                </Status>
              </div>
              <p>
                {latest.event?.summary ||
                  "This reference has no matching record in the public ledger."}
              </p>
              {latest.event && (
                <small>
                  v{latest.event.version} ·{" "}
                  {latest.event.kind.replaceAll("_", " ")} · hash{" "}
                  {latest.event.hash.slice(0, 12)}
                </small>
              )}
            </article>
          ) : (
            <p className="recovery-canvas__no-evidence">
              No evidence reference is attached to this effect.
            </p>
          )}
          {earlier.length > 0 && (
            <details className="recovery-canvas__previous-evidence">
              <summary>
                {earlier.length} earlier reference
                {earlier.length > 1 ? "s" : ""}
              </summary>
              {earlier.map(({ id, event }) => (
                <article key={id}>
                  <code>{id}</code>
                  <p>{event?.summary || "No matching public ledger record."}</p>
                </article>
              ))}
            </details>
          )}
        </div>
      )}
      <div
        className="recovery-canvas__track"
        aria-label="Latest recorded proposal and runtime boundary"
      >
        {last ? (
          <>
            <div>
              <Label>
                Proposal · input v{last.proposal?.stateVersion ?? "?"}
              </Label>
              <strong>
                {last.proposal?.operation.replaceAll("_", " ") ||
                  "Invalid output"}
              </strong>
            </div>
            <ArrowRight size={16} aria-hidden="true" />
            <div>
              <Label>Runtime validator</Label>
              <Status tone={last.accepted ? "green" : "amber"}>
                {last.accepted ? "Accepted" : "Not executed"}
              </Status>
            </div>
            <ArrowRight size={16} aria-hidden="true" />
            <div>
              <Label>Recorded result · v{last.state.version}</Label>
              <strong>
                {last.state.status === "complete"
                  ? "Certified complete"
                  : resultEffect?.status.toLowerCase() ||
                    last.state.status.replaceAll("_", " ")}
              </strong>
            </div>
          </>
        ) : (
          <div className="recovery-canvas__track-empty">
            <CircleHelp size={18} />
            <p>
              No decision recorded yet. Run the next step to expose the proposal
              → validator boundary.
            </p>
          </div>
        )}
      </div>
      {last && last.state.version !== state.version && (
        <p className="recovery-canvas__history-note">
          The track shows the last recorded step, not a new proposal for current
          state v{state.version}.
        </p>
      )}
      <p className="recovery-canvas__scope">
        Public-state workflow map · not inferred causal discovery · hidden
        oracle not rendered
      </p>
    </div>
  );
}
