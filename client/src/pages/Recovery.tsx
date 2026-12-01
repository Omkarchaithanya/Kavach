import { useState } from "react";
import { Check, ChevronDown, Download, FileClock, LockKeyhole, ShieldCheck, Terminal, TimerReset } from "lucide-react";
import type { Engine, RecoveryState, SimulatorConfig, StepResult } from "@shared/workbench";
import { api, download, jsonl, pretty, engineLabels } from "@/lib/workbench";
import { Action, Empty, EnginePicker, ErrorNotice, Field, Label, Metric, Panel, Status } from "@/components/WorkbenchUI";

const initialConfig: SimulatorConfig = { committed: true, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: true, originalDesks: 20, chairs: 20 };
const presets = [
  { name: "Timeout after commit", config: initialConfig },
  { name: "Timeout before commit", config: { ...initialConfig, committed: false } },
  { name: "No authoritative lookup", config: { ...initialConfig, lookupAvailable: false, idempotent: false } },
  { name: "No amendment available", config: { ...initialConfig, amendmentAvailable: false } },
];
export default function Recovery() {
  const [config, setConfig] = useState(initialConfig);
  const [engine, setEngine] = useState<Engine>("deterministic");
  const [state, setState] = useState<RecoveryState | null>(null);
  const [token, setToken] = useState("");
  const [desks, setDesks] = useState(10);
  const [results, setResults] = useState<StepResult[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const last = results.at(-1);
  async function perform(action: string, fn: () => Promise<void>) {
    if (busy) return; setBusy(action); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "The operation could not be completed."); } finally { setBusy(null); }
  }
  function start() { void perform("start", async () => { const result = await api.start(config); setState(result.state); setToken(result.token); setResults([]); }); }
  function step() { if (!state) return; void perform("step", async () => { const result = await api.step(state.sessionId, engine, token); setState(result.state); setResults(prev => [...prev, result]); }); }
  function revise() { if (!state) return; void perform("revise", async () => { const revised = await api.revise(state.sessionId, desks, token); setState(revised); }); }
  function approve() { if (!state) return; void perform("approve", async () => { setState(await api.approve(state.sessionId, token)); }); }
  const finished = state?.status === "complete" || state?.status === "unknown";
  return <>
    <div className="page-heading"><div><Label>01 / workflow recovery</Label><h1>Plans change.<br /><em>Evidence stays.</em></h1><p>Interrupt a workflow. Change the goal. Watch the agent reconcile what actually happened—one verified step at a time.</p></div><div className="heading-aside"><Status tone="green">Simulated tools only</Status><span className="mono">RETRACE / POLICY v1</span></div></div>
    <ErrorNotice error={error} />
    <div className="recovery-layout">
      <div className="control-column">
        <Panel title="Set the interruption" number="A">
          <div className="panel-body">
            <Field label="Counterfactual scenario"><select disabled={!!busy} value={presets.findIndex(p => JSON.stringify(p.config) === JSON.stringify(config))} onChange={e => setConfig(presets[Number(e.target.value)].config)}>{presets.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}</select></Field>
            <div className="scenario-sketch"><span><Check size={14} />{config.chairs} chairs reserved</span><span><Check size={14} />Delivery booked</span><span className="unknown-line"><TimerReset size={14} />{config.originalDesks} desks · response timed out</span></div>
            <div className="toggle-stack">
              {([['committed', 'Desk order committed', 'Judge-only hidden world'], ['lookupAvailable', 'Authoritative lookup', 'Provider exposes effect status'], ['idempotent', 'Stable-key deduplication', 'Original arguments only'], ['amendmentAvailable', 'Amendment supported', 'Compensation is a new action'], ['approvalRequired', 'Require human approval', 'Before changing committed work']] as const).map(([key, label, hint]) => <label className="toggle-row" key={key}><span><strong>{label}</strong><small>{hint}</small></span><input type="checkbox" role="switch" checked={config[key]} disabled={!!busy} onChange={e => setConfig(c => ({ ...c, [key]: e.target.checked }))} /></label>)}
            </div>
            <p className="micro-note">The hidden commit flag stays out of the model prompt. Changes above apply to the next session.</p>
            <Action busy={busy === "start"} disabled={!!busy} onClick={start}>{state ? "Start a fresh session" : "Create interrupted workflow"}</Action>
          </div>
        </Panel>
        <Panel title="Revise the goal" number="B"><div className="panel-body"><Field label="Latest authorised desk quantity"><input type="number" min="1" max="1000" value={desks} onChange={e => setDesks(Number(e.target.value))} disabled={!!busy} /></Field><div className="intent-quote">“Make it <b>{desks} desks</b>. Keep the chairs. Don’t change delivery.”</div><Action secondary busy={busy === "revise"} disabled={!state || state.status !== "active" || !!busy || !Number.isInteger(desks) || desks < 1 || desks > 1000} onClick={revise}>Apply human revision</Action></div></Panel>
      </div>
      <div className="execution-column">
        <Panel title="Recovery console" number="C" actions={<Status tone={state?.status === "complete" ? "green" : state?.status === "human_review" ? "amber" : "neutral"}>{state?.status.replaceAll("_", " ") || "Awaiting session"}</Status>}>
          <div className="console-toolbar"><EnginePicker value={engine} onChange={setEngine} disabled={!!busy} /><Action busy={busy === "step"} disabled={!state || !!busy || !!finished || (state?.status === "human_review" && state.approvalRequired)} onClick={step}>Run next step</Action></div>
          <p className="engine-note">{engine === "deterministic" ? "An explicit rules control—not a trained model." : "Real model inference with a versioned prompt—not Adaption-trained weights. Calls use project credits."}</p>
          {state?.approvalRequired && state.status === "human_review" && <div className="approval-banner"><LockKeyhole size={20} /><div><strong>Human review required</strong><p>Approve the next simulated amendment. The model cannot approve its own action.</p></div><Action secondary busy={busy === "approve"} disabled={!!busy} onClick={approve}>Approve simulation</Action></div>}
          {state ? <>
            <div className="effect-strip">{state.effects.map(effect => <div className={`effect-card ${effect.preserved ? "effect-preserved" : ""}`} key={effect.id}><Label>{effect.label}</Label><strong>{effect.label.toLowerCase().includes("delivery") ? state.intent.delivery : effect.quantity}</strong><Status tone={effect.status === "UNKNOWN" ? "amber" : effect.status === "CONFIRMED" ? "green" : "neutral"}>{effect.status.toLowerCase()}</Status>{effect.preserved && <small><ShieldCheck size={12} />Preserved work</small>}</div>)}</div>
            <div className="live-intent"><Label>Active intent / version {state.version}</Label><span>{state.intent.desks} desks · {state.intent.chairs} chairs · delivery {state.intent.delivery}</span><small>{state.steps}/{state.maxSteps} recovery steps</small></div>
            {last ? <div className="dispatch-card"><div className="dispatch-title"><Label>Policy dispatch / {String(results.length).padStart(3, "0")}</Label><Status tone={last.accepted ? "green" : "red"}>{last.accepted ? "Validated" : "Rejected"}</Status></div><h3>{last.proposal?.operation.replaceAll("_", " ") || "Invalid model output"}</h3><p>{last.proposal?.reason || last.validatorReason}</p><dl><div><dt>TOOL</dt><dd>{last.proposal?.tool || "none"}</dd></div><div><dt>EVIDENCE</dt><dd>{last.proposal?.evidenceIds.join(", ") || "none"}</dd></div><div><dt>VALIDATOR</dt><dd>{last.validatorReason}</dd></div><div><dt>ENGINE</dt><dd>{engineLabels[last.engine]}{last.model ? ` / ${last.model}` : ""}</dd></div></dl><details><summary>Inspect actual raw proposal <ChevronDown size={14} /></summary><pre>{last.rawOutput || pretty(last.proposal)}</pre></details></div> : <Empty icon={<Terminal size={25} />} title="Ready to reconcile" detail="Apply the revised goal, then run a step. No failure or model improvement is pre-scripted." />}
          </> : <Empty icon={<FileClock size={30} />} title="No workflow in progress" detail="Create an interrupted procurement session to reveal public observations, valid work, and the agent’s next decision." />}
        </Panel>
        <div className="metric-row"><Metric label="Preserved effects" value={last?.metrics.preserved ?? "—"} detail="Eligible unrelated work" /><Metric label="Duplicate effects" value={last?.metrics.duplicates ?? "—"} detail="Measured by simulator" /><Metric label="Raw invalid proposals" value={last?.metrics.invalidProposals ?? "—"} detail="Before validator shielding" /><Metric label="Certified completion" value={last ? last.metrics.evidenceCertified ? "YES" : "NO" : "—"} detail="State and evidence agree" /></div>
        <Panel title="Append-only event ledger" number="D" actions={<button className="text-button" disabled={!state} onClick={() => state && download("retrace-audit.jsonl", jsonl(state.ledger), "application/x-ndjson")}><Download size={14} />Export ledger</button>}>
          {state ? <div className="ledger">{state.ledger.map(event => <div className="ledger-row" key={event.id}><span className="ledger-sequence">{String(event.sequence).padStart(2, "0")}</span><div><div className="ledger-title"><strong>{event.kind.replaceAll("_", " ")}</strong><code>{event.id}</code></div><p>{event.summary}</p><small>v{event.version} / {event.target} / hash {event.hash.slice(0, 12)}</small></div><span className={`evidence-marker ${event.evidence ? "is-evidence" : ""}`}>{event.evidence ? "EVIDENCE" : "EVENT"}</span></div>)}</div> : <div className="ledger-empty">Events appear here after the first simulated attempt.</div>}
        </Panel>
        <p className="micro-note">Sessions are temporary server demo state. Export the audit trail before leaving; the prototype does not provide production-grade durable storage.</p>
      </div>
    </div>
  </>;
}
