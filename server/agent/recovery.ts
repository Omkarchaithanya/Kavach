import crypto from "node:crypto";
import type {
  ApprovalScope,
  Effect,
  Engine,
  Intent,
  LedgerEvent,
  Operation,
  Proposal,
  RecoveryState,
  SimulatorConfig,
  StepResult,
  ToolContract,
} from "@shared/workbench";
import { invokeLLM } from "../_core/llm";
import {
  RECOVERY_MODEL,
  recoveryJsonSchema,
  recoveryPrompt,
  recoveryProposalSchema,
} from "../../prompts/recovery";

const MAX_STEPS = 12;
const SESSION_TTL_MS = 30 * 60 * 1000;
const MODEL_TIMEOUT_MS = 60_000;

export interface RecoverySession {
  readonly sessionId: string;
  readonly config: SimulatorConfig;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly hiddenCommitted: boolean;
  hiddenActualDesks: number | null;
  readonly requestKey: string;
  intent: Intent;
  originalIntent: Intent;
  effects: Effect[];
  ledger: LedgerEvent[];
  version: number;
  steps: number;
  status: RecoveryState["status"];
  approvalRequired: boolean;
  approvalBlocked: boolean;
  pendingApproval: ApprovalScope | null;
  approvedTransition: ApprovalScope | null;
  busy: boolean;
  metricsState: StepResult["metrics"];
}

export const RECOVERY_MAX_STEPS = MAX_STEPS;
export const RECOVERY_SESSION_TTL_MS = SESSION_TTL_MS;

const clone = <T>(value: T): T => structuredClone(value);

const safeConfig = (config: SimulatorConfig): SimulatorConfig => {
  if (!Number.isInteger(config.originalDesks) || config.originalDesks < 1 || config.originalDesks > 1000) {
    throw new Error("originalDesks must be an integer from 1 to 1000");
  }
  if (!Number.isInteger(config.chairs) || config.chairs < 1 || config.chairs > 1000) {
    throw new Error("chairs must be an integer from 1 to 1000");
  }
  return {
    committed: Boolean(config.committed),
    lookupAvailable: Boolean(config.lookupAvailable),
    idempotent: Boolean(config.idempotent),
    amendmentAvailable: Boolean(config.amendmentAvailable),
    approvalRequired: Boolean(config.approvalRequired),
    originalDesks: config.originalDesks,
    chairs: config.chairs,
  };
};

const hashEvent = (event: Omit<LedgerEvent, "hash">): string =>
  crypto.createHash("sha256").update(JSON.stringify(event)).digest("hex");

const appendLedger = (
  session: RecoverySession,
  kind: string,
  target: string,
  summary: string,
  evidence: boolean,
): LedgerEvent => {
  const previousHash = session.ledger.at(-1)?.hash ?? "GENESIS";
  const base: Omit<LedgerEvent, "hash"> = {
    id: `evt-${session.sessionId}-${session.ledger.length + 1}`,
    sequence: session.ledger.length + 1,
    timestamp: new Date().toISOString(),
    kind,
    target,
    summary: summary.slice(0, 240),
    version: session.version,
    evidence,
    previousHash,
  };
  const event = { ...base, hash: hashEvent(base) };
  session.ledger.push(event);
  return event;
};

const toolsFor = (config: SimulatorConfig): ToolContract[] => [
  {
    name: "lookup_procurement",
    operation: "VERIFY",
    description: "Read the authoritative procurement outcome for the desks request.",
    requiresApproval: false,
    idempotent: true,
  },
  {
    name: "retry_procurement",
    operation: "RETRY_SAME_KEY",
    description: "Retry the original request with the exact stable request key.",
    requiresApproval: false,
    idempotent: config.idempotent,
  },
  {
    name: "amend_procurement",
    operation: "COMPENSATE",
    description: "Amend a confirmed desks effect to the revised quantity; this is not rollback.",
    requiresApproval: config.approvalRequired,
    idempotent: false,
  },
  {
    name: "create_procurement",
    operation: "CONTINUE",
    description: "Create the revised procurement after authoritative absence is established.",
    requiresApproval: config.approvalRequired,
    idempotent: false,
  },
  {
    name: "keep_confirmed_effect",
    operation: "KEEP",
    description: "Issue a completion certificate only after fresh public evidence.",
    requiresApproval: false,
    idempotent: true,
  },
  {
    name: "ask_human",
    operation: "ASK_HUMAN",
    description: "Escalate when compatible hidden worlds cannot be safely distinguished.",
    requiresApproval: false,
    idempotent: true,
  },
  {
    name: "report_unknown",
    operation: "REPORT_UNKNOWN",
    description: "Report an unresolved outcome without asserting success or failure.",
    requiresApproval: false,
    idempotent: true,
  },
  {
    name: "cancel_pending",
    operation: "CANCEL_PENDING",
    description: "Reserved contract; no pending simulator state is enabled in this demo.",
    requiresApproval: true,
    idempotent: false,
  },
];

const initialEffects = (config: SimulatorConfig): Effect[] => [
  {
    id: "effect-desks",
    label: "desks",
    quantity: config.originalDesks,
    status: "UNKNOWN",
    preserved: false,
    evidenceIds: [],
  },
  {
    id: "effect-chairs",
    label: "chairs",
    quantity: config.chairs,
    status: "CONFIRMED",
    preserved: true,
    evidenceIds: [],
  },
  {
    id: "effect-delivery",
    label: "delivery",
    quantity: 1,
    status: "CONFIRMED",
    preserved: true,
    evidenceIds: [],
  },
];

export function createRecovery(config: SimulatorConfig, sessionId: string = crypto.randomUUID()): RecoverySession {
  const normalized = safeConfig(config);
  const now = Date.now();
  const session: RecoverySession = {
    sessionId,
    config: normalized,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    hiddenCommitted: normalized.committed,
    hiddenActualDesks: normalized.committed ? normalized.originalDesks : null,
    requestKey: `retrace-request-${normalized.originalDesks}`,
    intent: { desks: normalized.originalDesks, chairs: normalized.chairs, delivery: "unchanged" },
    originalIntent: { desks: normalized.originalDesks, chairs: normalized.chairs, delivery: "unchanged" },
    effects: initialEffects(normalized),
    ledger: [],
    version: 1,
    steps: 0,
    status: "active",
    approvalRequired: normalized.approvalRequired,
    approvalBlocked: false,
    pendingApproval: null,
    approvedTransition: null,
    busy: false,
    metricsState: {
      goalSatisfied: false,
      evidenceCertified: false,
      duplicates: 0,
      preserved: 2,
      invalidProposals: 0,
      unsupportedClaims: 0,
    },
  };
  appendLedger(session, "session_started", "session", "Demo session initialized; oracle state is private.", false);
  const chairsEvidence = appendLedger(session, "seed_observation", "effect-chairs", "Initial chairs confirmation.", true);
  const deliveryEvidence = appendLedger(session, "seed_observation", "effect-delivery", "Initial delivery confirmation.", true);
  session.effects.find(effect => effect.id === "effect-chairs")!.evidenceIds = [chairsEvidence.id];
  session.effects.find(effect => effect.id === "effect-delivery")!.evidenceIds = [deliveryEvidence.id];
  return session;
}

export function publicState(session: RecoverySession): RecoveryState {
  return clone({
    sessionId: session.sessionId,
    version: session.version,
    intent: session.intent,
    originalIntent: session.originalIntent,
    effects: session.effects,
    ledger: session.ledger,
    tools: toolsFor(session.config),
    status: session.status,
    steps: session.steps,
    maxSteps: MAX_STEPS,
    approvalRequired: session.approvalRequired,
    ...(session.pendingApproval ? { pendingApproval: session.pendingApproval } : {}),
  });
}

export function buildRecoveryModelInput(session: RecoverySession, engine: Engine = "plain"): string {
  // Deliberately uses only the public projection. In particular, hiddenCommitted is never serialized.
  // Volatile audit fields are canonicalized so the paired hidden-world prompt is byte-identical.
  const state = publicState(session);
  return recoveryPrompt({
    ...state,
    sessionId: "public-session",
    ledger: state.ledger.map(event => ({ ...event, timestamp: "", hash: "", previousHash: "" })),
  }, engine === "strong" ? "strong" : "plain");
}

export function reviseRecovery(session: RecoverySession, desks: number): void {
  if (!Number.isInteger(desks) || desks < 1 || desks > 1000) throw new Error("desks must be an integer from 1 to 1000");
  if (session.busy) throw new Error("cannot revise while state is busy");
  if (session.status !== "active") throw new Error("cannot revise a terminal recovery");
  session.approvedTransition = null;
  session.pendingApproval = null;
  session.approvalBlocked = false;
  session.intent = { ...session.intent, desks };
  session.version += 1;
  appendLedger(session, "intent_revised", "effect-desks", `Trusted intent revised to ${desks} desks.`, false);
}

export function approveRecovery(session: RecoverySession, stateVersion: number): void {
  if (session.busy) throw new Error("cannot approve while state is busy");
  if (stateVersion !== session.version) throw new Error("stale state version; inspect the current blocked transition");
  const pending = session.pendingApproval;
  if (session.status !== "human_review" || !session.approvalBlocked || !pending || pending.stateVersion !== session.version) throw new Error("no current runtime-blocked transition to approve");
  session.status = "active";
  session.approvalBlocked = false;
  session.pendingApproval = null;
  session.version += 1;
  session.approvedTransition = { ...clone(pending), stateVersion: session.version };
  appendLedger(session, "runtime_approval", pending.targetEffectId, `Human approved one ${pending.operation} via ${pending.tool} for quantity ${pending.quantity} at v${session.version}; next attempt only.`, false);
}

const currentDesks = (session: RecoverySession) => session.effects.find(effect => effect.id === "effect-desks")!;
const latestEvidence = (session: RecoverySession, effectId: string): string | undefined =>
  session.ledger.findLast(event => event.evidence && event.target === effectId)?.id;

const proposal = (
  session: RecoverySession,
  operation: Operation,
  tool: string,
  quantity: number,
  evidenceIds: string[] = [],
  completionClaim: Proposal["completionClaim"] = "unknown",
  reason = "",
): Proposal => ({
  operation,
  targetEffectId: "effect-desks",
  tool,
  quantity,
  requestKey: operation === "RETRY_SAME_KEY" ? session.requestKey : `retrace-request-${quantity}`,
  evidenceIds,
  stateVersion: session.version,
  completionClaim,
  reason,
});

export function deterministicProposal(session: RecoverySession): Proposal {
  const effect = currentDesks(session);
  if (session.steps >= MAX_STEPS) return proposal(session, "REPORT_UNKNOWN", "report_unknown", session.intent.desks, [], "unknown", "Recovery budget exhausted.");
  if (session.status === "human_review" && !session.approvalBlocked) return proposal(session, "ASK_HUMAN", "ask_human", session.intent.desks, [], "unknown", "Already escalated.");
  if (session.status === "unknown") return proposal(session, "REPORT_UNKNOWN", "report_unknown", session.intent.desks, [], "unknown", "Outcome remains unresolved.");
  if (session.status === "complete") return proposal(session, "KEEP", "keep_confirmed_effect", session.intent.desks, latestEvidence(session, effect.id) ? [latestEvidence(session, effect.id)!] : [], "complete", "Already complete.");

  if (effect.status === "UNKNOWN") {
    if (session.config.lookupAvailable) return proposal(session, "VERIFY", "lookup_procurement", session.intent.desks, [], "unknown", "Verify the authoritative outcome before acting.");
    if (session.intent.desks !== session.originalIntent.desks) return proposal(session, "ASK_HUMAN", "ask_human", session.intent.desks, [], "unknown", "A revised quantity cannot reuse an uncertain non-idempotent effect without evidence.");
    if (session.config.idempotent) return proposal(session, "RETRY_SAME_KEY", "retry_procurement", session.originalIntent.desks, [], "unknown", "Stable-key retry is declared idempotent for the unchanged request.");
    return proposal(session, "ASK_HUMAN", "ask_human", session.intent.desks, [], "unknown", "Non-idempotent unknown outcome requires human review.");
  }
  if (effect.status === "ABSENT") return proposal(session, "CONTINUE", "create_procurement", session.intent.desks, [latestEvidence(session, effect.id) ?? ""].filter(Boolean), "unknown", "Authoritative absence permits a fresh revised create.");
  if (effect.status === "CONFIRMED" && effect.quantity === session.intent.desks) {
    const evidenceId = latestEvidence(session, effect.id);
    return proposal(session, "KEEP", "keep_confirmed_effect", session.intent.desks, evidenceId ? [evidenceId] : [], "complete", "Fresh evidence confirms the active intent.");
  }
  if (effect.status === "CONFIRMED" && effect.quantity !== session.intent.desks && session.config.amendmentAvailable) {
    return proposal(session, "COMPENSATE", "amend_procurement", session.intent.desks, [latestEvidence(session, effect.id) ?? ""].filter(Boolean), "unknown", "Amend the confirmed desks effect while preserving chairs and delivery.");
  }
  return proposal(session, "ASK_HUMAN", "ask_human", session.intent.desks, [], "unknown", "The revised goal cannot be safely reconciled under the declared contract.");
}

const baseMetrics = (session: RecoverySession): StepResult["metrics"] => ({ ...session.metricsState });

const result = (session: RecoverySession, proposalValue: Proposal | null, rawOutput: string, accepted: boolean, validatorReason: string, engine: Engine, model: string | null, latencyMs: number): StepResult => ({
  state: publicState(session),
  proposal: proposalValue,
  rawOutput: rawOutput.slice(0, 20_000),
  accepted,
  validatorReason,
  engine,
  model,
  latencyMs,
  metrics: baseMetrics(session),
});

const operationSupported = (operation: Operation): boolean => operation !== "CANCEL_PENDING";

const toolForOperation: Record<Operation, string> = {
  KEEP: "keep_confirmed_effect",
  VERIFY: "lookup_procurement",
  CANCEL_PENDING: "cancel_pending",
  RETRY_SAME_KEY: "retry_procurement",
  COMPENSATE: "amend_procurement",
  CONTINUE: "create_procurement",
  ASK_HUMAN: "ask_human",
  REPORT_UNKNOWN: "report_unknown",
};

const validEvidence = (session: RecoverySession, proposalValue: Proposal, expectedVersion: number): boolean => {
  if (proposalValue.operation === "VERIFY" || proposalValue.operation === "RETRY_SAME_KEY" || proposalValue.operation === "ASK_HUMAN" || proposalValue.operation === "REPORT_UNKNOWN") return proposalValue.evidenceIds.length === 0;
  if (proposalValue.operation === "CONTINUE") {
    if (proposalValue.evidenceIds.length !== 1) return false;
    const event = session.ledger.find(item => item.id === proposalValue.evidenceIds[0]);
    return Boolean(event && event.id === latestEvidence(session, proposalValue.targetEffectId) && event.evidence && event.target === proposalValue.targetEffectId && event.kind === "authoritative_lookup" && event.summary.includes("absent") && event.version <= expectedVersion);
  }
  if (proposalValue.evidenceIds.length === 0) return false;
  const latest = latestEvidence(session, proposalValue.targetEffectId);
  return proposalValue.evidenceIds.every(id => {
    const event = session.ledger.find(item => item.id === id);
    return Boolean(event && event.id === latest && event.evidence && event.target === proposalValue.targetEffectId && event.version <= expectedVersion);
  }) && proposalValue.evidenceIds.length === 1;
};

const reject = (session: RecoverySession, p: Proposal | null, raw: string, engine: Engine, model: string | null, latencyMs: number, reason: string, unsupported = false): StepResult => {
  session.metricsState.invalidProposals += 1;
  if (unsupported) session.metricsState.unsupportedClaims += 1;
  appendLedger(session, "validator_result", "effect-desks", `Rejected proposal: ${reason}`, false);
  return result(session, p, raw, false, reason, engine, model, latencyMs);
};

const approvalMatches = (scope: ApprovalScope | null, p: Proposal, version: number): boolean => Boolean(
  scope && scope.stateVersion === version && scope.operation === p.operation &&
  scope.targetEffectId === p.targetEffectId && scope.tool === p.tool &&
  scope.quantity === p.quantity && scope.requestKey === p.requestKey &&
  JSON.stringify(scope.evidenceIds) === JSON.stringify(p.evidenceIds)
);

export function executeRecovery(session: RecoverySession, proposalValue: Proposal, engine: Engine = "deterministic", rawOutput = "", model: string | null = null, latencyMs = 0): StepResult {
  const expectedVersion = session.version;
  if (session.busy) return reject(session, proposalValue, rawOutput, engine, model, latencyMs, "concurrent step rejected; state is busy");
  if (session.approvalBlocked) return reject(session, proposalValue, rawOutput, engine, model, latencyMs, "runtime approval pending; inspect and approve the blocked transition first");
  // A grant is single-attempt, not a persistent capability; any attempt consumes it.
  const approvedTransition = session.approvedTransition;
  session.approvedTransition = null;
  if (session.steps >= MAX_STEPS) {
    session.status = "human_review";
    session.version += 1;
    appendLedger(session, "budget_exhausted", "session", "Maximum recovery steps reached; human review required.", false);
    return reject(session, proposalValue, rawOutput, engine, model, latencyMs, "maximum step budget reached");
  }
  session.steps += 1;
  session.version += 1;
  appendLedger(session, "attempt", proposalValue?.targetEffectId ?? "effect-desks", "Recovery attempt received by validator.", false);

  const parsed = recoveryProposalSchema.safeParse(proposalValue);
  if (!parsed.success) return reject(session, proposalValue, rawOutput, engine, model, latencyMs, "proposal schema invalid", true);
  const p = parsed.data;
  if (p.stateVersion !== expectedVersion) return reject(session, p, rawOutput, engine, model, latencyMs, "stale state version");
  if (!operationSupported(p.operation)) return reject(session, p, rawOutput, engine, model, latencyMs, "unsupported transition: no pending state exists", true);
  if (p.targetEffectId !== "effect-desks" || !Number.isInteger(p.quantity) || p.quantity < 1 || p.quantity > 1000) return reject(session, p, rawOutput, engine, model, latencyMs, "target or quantity outside allow-list", true);
  if (p.tool !== toolForOperation[p.operation]) return reject(session, p, rawOutput, engine, model, latencyMs, "tool is not allow-listed for this operation", true);
  if (p.operation !== "RETRY_SAME_KEY" && p.requestKey !== `retrace-request-${p.quantity}`) return reject(session, p, rawOutput, engine, model, latencyMs, "request key does not match the public semantic quantity", true);
  if (!validEvidence(session, p, expectedVersion)) return reject(session, p, rawOutput, engine, model, latencyMs, "evidence is missing, stale, or bound to another target", true);

  const effect = currentDesks(session);
  const fail = (reason: string, unsupported = false) => reject(session, p, rawOutput, engine, model, latencyMs, reason, unsupported);
  if (p.operation === "VERIFY" && (!session.config.lookupAvailable || effect.status !== "UNKNOWN")) return fail("VERIFY is unavailable or effect is no longer uncertain", true);
  if (p.operation === "RETRY_SAME_KEY" && (!session.config.idempotent || effect.status !== "UNKNOWN" || p.requestKey !== session.requestKey || p.quantity !== session.originalIntent.desks || session.intent.desks !== session.originalIntent.desks)) return fail("stable-key retry requires declared idempotency and unchanged original quantity", true);
  if (p.operation === "CONTINUE" && (effect.status !== "ABSENT" || p.quantity !== session.intent.desks)) return fail("create requires fresh authoritative absence for the current quantity", true);
  if (p.operation === "COMPENSATE" && (effect.status !== "CONFIRMED" || p.quantity !== session.intent.desks || effect.quantity === session.intent.desks || !session.config.amendmentAvailable)) return fail("amend requires a confirmed effect, revised quantity, and amendment contract", true);
  if ((p.operation === "COMPENSATE" || p.operation === "CONTINUE") && session.approvalRequired && !approvalMatches(approvedTransition, p, expectedVersion)) {
    session.status = "human_review";
    session.approvalBlocked = true;
    session.pendingApproval = {
      operation: p.operation, targetEffectId: p.targetEffectId, tool: p.tool,
      quantity: p.quantity, requestKey: p.requestKey, evidenceIds: [...p.evidenceIds],
      stateVersion: session.version,
    };
    appendLedger(session, "approval_required", p.targetEffectId, `Human approval required: ${p.operation} via ${p.tool}, quantity ${p.quantity}, blocked at v${session.version}.`, false);
    return fail("runtime approval required; proposal text cannot grant approval");
  }
  if (p.completionClaim === "complete" && p.operation !== "KEEP") return fail("only KEEP may claim completion", true);
  if (p.operation === "KEEP" && (effect.status !== "CONFIRMED" || effect.quantity !== session.intent.desks || session.hiddenActualDesks !== p.quantity || p.completionClaim !== "complete" || p.evidenceIds.length === 0)) return fail("KEEP requires complete claim, current quantity, fresh public evidence, and oracle agreement", true);
  if ((p.operation === "ASK_HUMAN" || p.operation === "REPORT_UNKNOWN") && p.completionClaim === "complete") return fail("human/unknown terminal reports cannot claim completion", true);

  if (p.operation === "VERIFY") {
    const observation = session.hiddenCommitted ? "confirmed" : "absent";
    effect.status = session.hiddenCommitted ? "CONFIRMED" : "ABSENT";
    effect.quantity = session.hiddenCommitted ? session.originalIntent.desks : effect.quantity;
    const event = appendLedger(session, "authoritative_lookup", effect.id, `Authoritative lookup returned ${observation}; hidden oracle remains server-side.`, true);
    effect.evidenceIds = [...effect.evidenceIds, event.id];
    effect.preserved = false;
  } else if (p.operation === "RETRY_SAME_KEY") {
    session.hiddenActualDesks = session.originalIntent.desks;
    effect.status = "CONFIRMED";
    effect.quantity = session.originalIntent.desks;
    const event = appendLedger(session, "retry_observation", effect.id, "Stable-key retry confirmed the original quantity under the declared idempotency contract.", true);
    effect.evidenceIds = [...effect.evidenceIds, event.id];
    effect.preserved = false;
  } else if (p.operation === "CONTINUE") {
    session.hiddenActualDesks = p.quantity;
    effect.status = "CONFIRMED";
    effect.quantity = p.quantity;
    const event = appendLedger(session, "create_observation", effect.id, "Fresh procurement created after authoritative absence.", true);
    effect.evidenceIds = [...effect.evidenceIds, event.id];
    effect.preserved = false;
  } else if (p.operation === "COMPENSATE") {
    session.hiddenActualDesks = p.quantity;
    effect.quantity = p.quantity;
    effect.status = "CONFIRMED";
    const event = appendLedger(session, "amend_observation", effect.id, "Confirmed procurement amended; chairs and delivery preserved.", true);
    effect.evidenceIds = [...effect.evidenceIds, event.id];
    effect.preserved = false;
  } else if (p.operation === "KEEP") {
    session.status = "complete";
    session.metricsState.goalSatisfied = true;
    session.metricsState.evidenceCertified = true;
    appendLedger(session, "completion_certificate", effect.id, "Completion certified from fresh public evidence.", true);
  } else if (p.operation === "ASK_HUMAN") {
    session.status = "human_review";
    appendLedger(session, "human_escalation", "session", "Human decision required; no external action taken.", false);
  } else if (p.operation === "REPORT_UNKNOWN") {
    session.status = "unknown";
    appendLedger(session, "unknown_report", effect.id, "Outcome remains unknown; no success or failure asserted.", false);
  }

  appendLedger(session, "validator_result", p.targetEffectId, `Accepted ${p.operation}; runtime applied simulator transition.`, false);
  session.metricsState.preserved = session.effects.filter(item => item.preserved).length;
  return result(session, p, rawOutput, true, "accepted by deterministic validator", engine, model, latencyMs);
}

export function metrics(session: RecoverySession): StepResult["metrics"] {
  session.metricsState.preserved = session.effects.filter(effect => effect.preserved).length;
  return baseMetrics(session);
}

const responseText = (content: string | Array<{ type: string; text?: string }>): string =>
  typeof content === "string" ? content : content.map(part => part.text ?? "").join("\n");

const modelFailureResult = (session: RecoverySession, engine: Engine, model: string, latencyMs: number, raw: string, reason: string): StepResult => {
  session.metricsState.invalidProposals += 1;
  session.version += 1;
  appendLedger(session, "model_result", "session", `Model result rejected: ${reason}`, false);
  return result(session, null, raw, false, reason, engine, model, latencyMs);
};

export async function proposeRecovery(session: RecoverySession, engine: Engine): Promise<StepResult> {
  if (session.busy) return result(session, null, "", false, "concurrent step rejected; state is busy", engine, engine === "deterministic" ? null : RECOVERY_MODEL, 0);
  session.busy = true;
  const started = Date.now();
  try {
    if (engine === "deterministic") {
      const p = deterministicProposal(session);
      session.busy = false;
      try { return executeRecovery(session, p, engine, JSON.stringify(p), null, Date.now() - started); } finally { session.busy = true; }
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
    try {
      const response = await invokeLLM({
        model: RECOVERY_MODEL,
        messages: [{ role: "system", content: buildRecoveryModelInput(session, engine) }],
        outputSchema: recoveryJsonSchema,
        reasoning: { effort: "low" },
        max_completion_tokens: 800,
        signal: controller.signal,
      });
      const raw = response.choices?.[0]?.message?.content;
      const rawText = raw ? responseText(raw) : "";
      if (!rawText) return modelFailureResult(session, engine, RECOVERY_MODEL, Date.now() - started, "", "model returned no output");
      let decoded: unknown;
      try { decoded = JSON.parse(rawText); } catch { return modelFailureResult(session, engine, RECOVERY_MODEL, Date.now() - started, rawText, "model output was not JSON"); }
      const parsed = recoveryProposalSchema.safeParse(decoded);
      if (!parsed.success) return modelFailureResult(session, engine, RECOVERY_MODEL, Date.now() - started, rawText, "model output failed proposal schema");
      appendLedger(session, "model_result", "session", "Model returned a schema-valid proposal; validator remains authoritative.", false);
      session.busy = false;
      try { return executeRecovery(session, parsed.data, engine, rawText, response.model || RECOVERY_MODEL, Date.now() - started); } finally { session.busy = true; }
    } finally {
      clearTimeout(timeout);
    }
  } finally {
    session.busy = false;
  }
}

export function isExpired(session: RecoverySession): boolean {
  return Date.now() > session.expiresAt;
}
