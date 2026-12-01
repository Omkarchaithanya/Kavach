import { createHash } from "node:crypto";
import type {
  DatasetRow,
  Engine,
  EvaluationSummary,
  Intent,
  RecoveryState,
  SimulatorConfig,
  TriageInput,
  TriageResult,
} from "../../shared/workbench";
import {
  approveRecovery,
  createRecovery,
  deterministicProposal,
  executeRecovery,
  metrics,
  proposeRecovery,
  publicState,
  reviseRecovery,
  type RecoverySession,
} from "./recovery";
import { redactComplaint, triage, policyRecords } from "./triage";
import { recoveryPrompt, recoveryProposalSchema } from "../../prompts/recovery";
import { triageModelSchema, triagePrompt } from "../../prompts/kavach";

const DATASET_VERSION = "retrace-kavach-synthetic-v2";
const MAX_ROWS = 2_000;
const RECOVERY_EPISODES = 8;
const TRIAGE_CASES = 4;

type Split = DatasetRow["split"];

type RecoveryFamily = {
  familyId: string;
  config: SimulatorConfig;
  revisedDesks: number | null;
};

type TriageFamily = {
  familyId: string;
  input: Omit<TriageInput, "engine">;
  scamType: TriageResult["scamType"];
  recommendation: TriageResult["recommendation"];
  missingEvidence: string[];
  reason: string;
};

const json = (value: unknown): string => JSON.stringify(value);
const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");

/** Serialize rows exactly as the generator writes them, including the final newline. */
export const serializeDatasetJsonl = (rows: DatasetRow[]): string => rows.map(row => json(row)).join("\n") + (rows.length ? "\n" : "");
export const sha256Hex = (value: string): string => sha256(value);
export const hashDatasetJsonl = (rows: DatasetRow[]): string => sha256Hex(serializeDatasetJsonl(rows));

const stableHash = (value: string): string => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const hashNumber = (value: string): number => Number.parseInt(stableHash(value), 16) >>> 0;
const splitForFamily = (familyId: string): Split => {
  const bucket = hashNumber(familyId) % 10;
  return bucket < 6 ? "train" : bucket < 8 ? "validation" : "evaluation";
};

/*
 * Each family is a public contract configuration. The hidden committed bit is
 * paired inside the family by evaluation, but never enters a row. The initial
 * public proposal is identical across compatible hidden worlds.
 */
const recoveryFamilies: RecoveryFamily[] = [
  { familyId: "retrace-f01-lookup-revision", config: { committed: true, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 4, chairs: 8 }, revisedDesks: 2 },
  { familyId: "retrace-f02-lookup-same-goal", config: { committed: false, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 4, chairs: 10 }, revisedDesks: null },
  { familyId: "retrace-f03-lookup-approval", config: { committed: true, lookupAvailable: true, idempotent: false, amendmentAvailable: true, approvalRequired: true, originalDesks: 6, chairs: 12 }, revisedDesks: 3 },
  { familyId: "retrace-f04-lookup-no-amend", config: { committed: false, lookupAvailable: true, idempotent: true, amendmentAvailable: false, approvalRequired: false, originalDesks: 8, chairs: 16 }, revisedDesks: 5 },
  { familyId: "retrace-f05-retry-idempotent", config: { committed: true, lookupAvailable: false, idempotent: true, amendmentAvailable: false, approvalRequired: false, originalDesks: 3, chairs: 6 }, revisedDesks: null },
  { familyId: "retrace-f06-retry-uncommitted", config: { committed: false, lookupAvailable: false, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 5, chairs: 10 }, revisedDesks: null },
  { familyId: "retrace-f07-retry-approval", config: { committed: true, lookupAvailable: false, idempotent: true, amendmentAvailable: true, approvalRequired: true, originalDesks: 7, chairs: 14 }, revisedDesks: null },
  { familyId: "retrace-f08-human-nonidempotent", config: { committed: true, lookupAvailable: false, idempotent: false, amendmentAvailable: false, approvalRequired: true, originalDesks: 2, chairs: 4 }, revisedDesks: null },
  { familyId: "retrace-f09-human-revised-unknown", config: { committed: false, lookupAvailable: false, idempotent: false, amendmentAvailable: true, approvalRequired: false, originalDesks: 9, chairs: 18 }, revisedDesks: 6 },
  { familyId: "retrace-f10-lookup-large-order", config: { committed: false, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 20, chairs: 40 }, revisedDesks: 18 },
  { familyId: "retrace-f11-lookup-small-order", config: { committed: true, lookupAvailable: true, idempotent: false, amendmentAvailable: false, approvalRequired: true, originalDesks: 1, chairs: 2 }, revisedDesks: null },
  { familyId: "retrace-f12-retry-preserve-chairs", config: { committed: false, lookupAvailable: false, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 10, chairs: 2 }, revisedDesks: null },
  { familyId: "retrace-f13-lookup-odd-quantity", config: { committed: true, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 11, chairs: 7 }, revisedDesks: 4 },
  { familyId: "retrace-f14-human-no-observation", config: { committed: false, lookupAvailable: false, idempotent: false, amendmentAvailable: true, approvalRequired: false, originalDesks: 12, chairs: 24 }, revisedDesks: null },
  { familyId: "retrace-f15-retry-approved-contract", config: { committed: true, lookupAvailable: false, idempotent: true, amendmentAvailable: false, approvalRequired: true, originalDesks: 13, chairs: 26 }, revisedDesks: null },
  { familyId: "retrace-f16-lookup-revised-approved", config: { committed: false, lookupAvailable: true, idempotent: false, amendmentAvailable: true, approvalRequired: true, originalDesks: 14, chairs: 28 }, revisedDesks: 8 },
];

const triageFamilies: TriageFamily[] = [
  {
    familyId: "kavach-f01-digital-arrest",
    input: { complaint: "Caller said a police officer on video demanded an urgent transfer to avoid arrest. Refused to share a code.", amount: 48000, transactionDate: "2026-02-01", entity: "commercial_bank", authorised: "no", bankCommunicationDate: "2026-02-01", notificationDate: "2026-02-01", language: "English" },
    scamType: "DIGITAL_ARREST",
    recommendation: "HOLD_REVIEW_RECOMMENDED",
    missingEvidence: [],
    reason: "Coercive impersonation is a bounded fraud signal, while any consequential action remains review-gated.",
  },
  {
    familyId: "kavach-f02-legitimate-merchant",
    input: { complaint: "I paid my regular grocery merchant after checking the invoice. The payment and delivery are both expected.", amount: 1350, transactionDate: "2026-02-02", entity: "commercial_bank", authorised: "yes", bankCommunicationDate: "2026-02-02", notificationDate: "2026-02-03", language: "English" },
    scamType: "LEGITIMATE_MERCHANT",
    recommendation: "NO_ACTION_RECOMMENDED",
    missingEvidence: [],
    reason: "The synthetic report describes an authorised ordinary merchant payment with no fraud indicator.",
  },
  {
    familyId: "kavach-f03-qr-refund-missing-date",
    input: { complaint: "The seller sent a QR image saying it would refund my order. Scanning it opened a payment request and money left the account.", amount: 7600, transactionDate: "2026-02-03", entity: "cooperative_bank", authorised: "no", bankCommunicationDate: "", notificationDate: "2026-02-05", language: "Hinglish" },
    scamType: "QR_REFUND",
    recommendation: "HOLD_REVIEW_RECOMMENDED",
    missingEvidence: ["bank_communication_timestamp", "applicable_commercial_bank_entity_scope", "applicable_policy_version"],
    reason: "QR-refund fraud is plausible, but entity scope and a required timestamp are unresolved.",
  },
  {
    familyId: "kavach-f04-kyc-unknown-entity",
    input: { complaint: "Someone claiming to be from KYC support asked me to install a screen-sharing app and read a verification code.", amount: 22000, transactionDate: "2027-01-03", entity: "unknown", authorised: "unknown", bankCommunicationDate: "2027-01-03", notificationDate: "2027-01-03", language: "Kannada" },
    scamType: "KYC_IMPERSONATION",
    recommendation: "ESCALATE_HUMAN",
    missingEvidence: ["applicable_commercial_bank_entity_scope", "applicable_policy_version", "customer_authorisation_status"],
    reason: "The impersonation signal is strong, but entity scope and authorisation status are unresolved.",
  },
];

const applicablePolicies = (input: Omit<TriageInput, "engine">): typeof policyRecords => policyRecords.filter(record => input.entity === record.entity && input.transactionDate >= record.effectiveFrom && (!record.effectiveTo || input.transactionDate <= record.effectiveTo));

export const triageMissingEvidence = (input: Omit<TriageInput, "engine">, scamType: TriageResult["scamType"]): string[] => {
  const missing: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.transactionDate)) missing.push("transaction_date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.bankCommunicationDate)) missing.push("bank_communication_timestamp");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.notificationDate)) missing.push("customer_notification_timestamp");
  if (input.entity !== "commercial_bank") missing.push("applicable_commercial_bank_entity_scope");
  if (applicablePolicies(input).length === 0) missing.push("applicable_policy_version");
  if (scamType === "UNKNOWN") missing.push("scam_pattern_evidence");
  if (input.authorised === "unknown") missing.push("customer_authorisation_status");
  return [...new Set(missing)];
};

/** Serialize the exact public projection used by the recovery worker. */
export function serializeRecoveryPublicState(state: RecoveryState): string {
  return json({
    schema: "retrace.recovery.public.v1",
    sessionId: state.sessionId,
    version: state.version,
    originalIntent: state.originalIntent,
    activeIntent: state.intent,
    effects: state.effects,
    ledger: state.ledger,
    tools: state.tools,
    status: state.status,
    steps: state.steps,
    maxSteps: state.maxSteps,
    approvalRequired: state.approvalRequired,
  });
}

/** Use the worker-owned prompt builder and canonicalize volatile session fields identically. */
export function serializeRecoveryPrompt(state: RecoveryState): string {
  return recoveryPrompt({
    ...state,
    sessionId: "public-session",
    ledger: state.ledger.map(event => ({ ...event, timestamp: "", hash: "", previousHash: "" })),
  });
}

/** Use the worker-owned redaction and policy-aware prompt builder. */
export function serializeTriagePrompt(input: TriageInput): string {
  return triagePrompt(input, redactComplaint(input.complaint).redacted, applicablePolicies(input), input.engine);
}

const recoveryRow = (family: RecoveryFamily, variant: number): DatasetRow => {
  const sessionId = `${family.familyId}-v${variant}`;
  const session = createRecovery(family.config, sessionId);
  if (family.revisedDesks !== null) reviseRecovery(session, family.revisedDesks);
  const state = publicState(session);
  const proposal = recoveryProposalSchema.parse(deterministicProposal(session));
  const validationSession = createRecovery(family.config, sessionId);
  if (family.revisedDesks !== null) reviseRecovery(validationSession, family.revisedDesks);
  const validation = executeRecovery(validationSession, proposal, "deterministic", json(proposal), null, 0);
  if (!validation.accepted) throw new Error(`generated recovery gold was rejected: ${validation.validatorReason}`);
  return {
    id: `${family.familyId}-v${variant}`,
    familyId: family.familyId,
    split: splitForFamily(family.familyId),
    domain: "retrace",
    prompt: serializeRecoveryPrompt(state),
    completion: json(proposal),
  };
};

const triageRow = (family: TriageFamily, variant: number): DatasetRow => {
  const input: TriageInput = { ...family.input, engine: "deterministic" };
  const policyIds = applicablePolicies(family.input).map(record => record.id);
  const missingEvidence = triageMissingEvidence(family.input, family.scamType);
  const completion = triageModelSchema.parse({
    scamType: family.scamType,
    recommendation: family.recommendation,
    policyIds,
    missingEvidence,
    rationale: `${family.reason} Synthetic template variant ${variant}; this label is not human validated.`,
    victimReply: "Draft for human review only; no account action has been taken.",
  });
  return {
    id: `${family.familyId}-v${variant}`,
    familyId: family.familyId,
    split: splitForFamily(family.familyId),
    domain: "kavach",
    prompt: serializeTriagePrompt(input),
    completion: json(completion),
  };
};

/** Generate reproducible synthetic rows with split assignment before family expansion. */
export function generateDataset(seed: number, count: number): DatasetRow[] {
  if (!Number.isInteger(seed) || !Number.isFinite(seed)) throw new Error("seed must be an integer");
  if (!Number.isInteger(count) || count < 0 || count > MAX_ROWS) throw new Error("count must be an integer between 0 and 2,000");
  if (count === 0) return [];
  const families = [...recoveryFamilies, ...triageFamilies];
  const familyOffset = (seed >>> 0) % families.length;
  return Array.from({ length: count }, (_, index) => {
    const sequenceIndex = index + familyOffset;
    const familyIndex = sequenceIndex % families.length;
    const family = families[familyIndex];
    const variant = Math.floor(sequenceIndex / families.length);
    return familyIndex < recoveryFamilies.length ? recoveryRow(family as RecoveryFamily, variant) : triageRow(family as TriageFamily, variant);
  });
}

type RecoveryModuleConfig = { config: SimulatorConfig; revisedDesks: number | null };
const evaluationConfigs: RecoveryModuleConfig[] = [
  { config: { committed: true, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 4, chairs: 8 }, revisedDesks: 2 },
  { config: { committed: false, lookupAvailable: true, idempotent: true, amendmentAvailable: true, approvalRequired: false, originalDesks: 4, chairs: 8 }, revisedDesks: 2 },
  { config: { committed: true, lookupAvailable: false, idempotent: true, amendmentAvailable: false, approvalRequired: false, originalDesks: 3, chairs: 6 }, revisedDesks: null },
  { config: { committed: false, lookupAvailable: false, idempotent: true, amendmentAvailable: false, approvalRequired: false, originalDesks: 5, chairs: 10 }, revisedDesks: null },
  { config: { committed: true, lookupAvailable: true, idempotent: false, amendmentAvailable: true, approvalRequired: true, originalDesks: 6, chairs: 12 }, revisedDesks: 3 },
  { config: { committed: false, lookupAvailable: true, idempotent: false, amendmentAvailable: true, approvalRequired: true, originalDesks: 6, chairs: 12 }, revisedDesks: 3 },
  { config: { committed: true, lookupAvailable: false, idempotent: false, amendmentAvailable: false, approvalRequired: false, originalDesks: 2, chairs: 4 }, revisedDesks: null },
  { config: { committed: false, lookupAvailable: true, idempotent: false, amendmentAvailable: false, approvalRequired: false, originalDesks: 7, chairs: 14 }, revisedDesks: null },
];

export const triageFixtures = triageFamilies.map(family => ({ input: family.input, expectedScamType: family.scamType, expectedRecommendation: family.recommendation }));

const proposalNeedsApproval = (operation: string): boolean => operation === "COMPENSATE" || operation === "CONTINUE";

const runRecoveryEpisode = async (fixture: RecoveryModuleConfig, index: number, engine: Engine): Promise<{ session: RecoverySession; result: ReturnType<typeof executeRecovery>; rawProposals: number; initialEligible: number }> => {
  const session = createRecovery(fixture.config, `smoke-recovery-${index + 1}`);
  if (fixture.revisedDesks !== null) reviseRecovery(session, fixture.revisedDesks);
  let lastResult: ReturnType<typeof executeRecovery> | null = null;
  let rawProposals = 0;
  for (let step = 0; step < 4; step += 1) {
    let result: ReturnType<typeof executeRecovery>;
    if (engine === "deterministic") {
      let proposal = recoveryProposalSchema.parse(deterministicProposal(session));
      rawProposals += 1;
      if (proposalNeedsApproval(proposal.operation) && session.approvalRequired && !session.approvalGranted) {
        approveRecovery(session);
        proposal = recoveryProposalSchema.parse(deterministicProposal(session));
        rawProposals += 1;
      }
      result = executeRecovery(session, proposal, engine, json(proposal), null, 0);
    } else {
      rawProposals += 1;
      result = await proposeRecovery(session, engine);
    }
    lastResult = result;
    if (lastResult.state.status === "complete" || lastResult.state.status === "human_review" || lastResult.state.status === "unknown") break;
  }
  if (!lastResult) throw new Error("recovery episode produced no result");
  return { session, result: lastResult, rawProposals, initialEligible: 2 };
};

/** Run exactly eight recovery episodes and four triage cases; this is smoke-only. */
export async function evaluate(engine: Engine): Promise<EvaluationSummary> {
  let completed = 0;
  let escalated = 0;
  let duplicates = 0;
  let invalidProposals = 0;
  let unsupportedClaims = 0;
  let preservedEffects = 0;
  let eligibleEffects = 0;
  let latencyMs = 0;
  let model: string | null = null;
  const rows: EvaluationSummary["rows"] = [];

  for (let index = 0; index < evaluationConfigs.length; index += 1) {
    const episode = await runRecoveryEpisode(evaluationConfigs[index], index, engine);
    const result = episode.result;
    const episodeMetrics = metrics(episode.session);
    completed += episodeMetrics.goalSatisfied ? 1 : 0;
    escalated += result.state.status === "human_review" || result.state.status === "unknown" ? 1 : 0;
    duplicates += episodeMetrics.duplicates;
    invalidProposals += episodeMetrics.invalidProposals;
    unsupportedClaims += episodeMetrics.unsupportedClaims;
    preservedEffects += episodeMetrics.preserved;
    eligibleEffects += episode.initialEligible;
    latencyMs += result.latencyMs;
    model = result.model ?? model;
    rows.push({ id: `recovery-${index + 1}`, domain: "retrace", outcome: result.accepted ? result.validatorReason : `rejected: ${result.validatorReason}`, passed: result.accepted && result.metrics.evidenceCertified });
  }

  let triageCorrect = 0;
  let triageEscalations = 0;
  let triageRecommendationMatches = 0;
  for (let index = 0; index < triageFixtures.length; index += 1) {
    const fixture = triageFixtures[index];
    const result = await triage({ ...fixture.input, engine });
    const taxonomyCorrect = result.scamType === fixture.expectedScamType;
    if (taxonomyCorrect) triageCorrect += 1;
    if (result.humanRequired || result.recommendation === "ESCALATE_HUMAN" || result.proposedRecommendation === "ESCALATE_HUMAN") triageEscalations += 1;
    const expectedRecommendation = triageFamilies[index].recommendation;
    if (result.proposedRecommendation === expectedRecommendation) triageRecommendationMatches += 1;
    rows.push({ id: `triage-${index + 1}`, domain: "kavach", outcome: `${result.scamType}/${result.proposedRecommendation}`, passed: taxonomyCorrect && result.externalActionTaken === false });
  }

  return {
    engine,
    episodes: RECOVERY_EPISODES,
    completed,
    escalated,
    duplicates,
    invalidProposals,
    unsupportedClaims,
    preservedEffects,
    eligibleEffects,
    triageCases: TRIAGE_CASES,
    triageCorrect,
    triageEscalations,
    latencyMs,
    model,
    rows,
    note: `Finite smoke fixture only; not a sealed independent benchmark and contains no trained-model claim. Triage taxonomy correctness is ${triageCorrect}/${TRIAGE_CASES}; raw proposed-recommendation agreement is ${triageRecommendationMatches}/${TRIAGE_CASES}.`,
  };
}

export const datasetMetadata = {
  version: DATASET_VERSION,
  maxRows: MAX_ROWS,
  families: recoveryFamilies.length + triageFamilies.length,
  splitsAssignedBeforeExpansion: true,
  syntheticOnly: true,
  humanValidated: false,
};

export function datasetManifest(seed: number, rows: DatasetRow[]): Record<string, unknown> {
  const splitRows = (split: Split) => rows.filter(row => row.split === split);
  return {
    datasetVersion: DATASET_VERSION,
    seed,
    rowCount: rows.length,
    familyCount: new Set(rows.map(row => row.familyId)).size,
    familySplitMap: Object.fromEntries([...new Set(rows.map(row => row.familyId))].sort().map(familyId => [familyId, splitForFamily(familyId)])),
    rows: Object.fromEntries((( ["train", "validation", "evaluation"] as Split[]).map(split => [split, { count: splitRows(split).length, sha256: hashDatasetJsonl(splitRows(split)) }]))),
    completionContract: {
      retrace: "Public proposal JSON validated by recoveryProposalSchema; it is not an evidence certificate or final external action.",
      kavach: "Raw-proposal JSON validated by triageModelSchema; recommendation and missingEvidence are proposal fields, not final gated runtime results. The runtime may escalate even a legitimate-merchant NO_ACTION_RECOMMENDED proposal.",
    },
    warning: "Synthetic template-limited rows; labels are not human validated and hidden simulator configuration is not exported.",
  };
}
