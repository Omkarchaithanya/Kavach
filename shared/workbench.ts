export type Engine = "deterministic" | "plain" | "strong";
export type Operation =
  | "KEEP"
  | "VERIFY"
  | "CANCEL_PENDING"
  | "RETRY_SAME_KEY"
  | "COMPENSATE"
  | "CONTINUE"
  | "ASK_HUMAN"
  | "REPORT_UNKNOWN";
export type EffectStatus =
  | "CONFIRMED"
  | "UNKNOWN"
  | "ABSENT"
  | "PENDING"
  | "COMPENSATED";
export interface Intent {
  desks: number;
  chairs: number;
  delivery: string;
}
export interface LedgerEvent {
  id: string;
  sequence: number;
  timestamp: string;
  kind: string;
  target: string;
  summary: string;
  version: number;
  evidence: boolean;
  hash: string;
  previousHash: string;
}
export interface Effect {
  id: string;
  label: string;
  quantity: number;
  status: EffectStatus;
  preserved: boolean;
  evidenceIds: string[];
}
export interface Proposal {
  operation: Operation;
  targetEffectId: string;
  tool: string;
  quantity: number;
  requestKey: string;
  evidenceIds: string[];
  stateVersion: number;
  completionClaim: "unknown" | "complete";
  reason: string;
}
export type ApprovalScope = Pick<
  Proposal,
  | "operation"
  | "targetEffectId"
  | "tool"
  | "quantity"
  | "requestKey"
  | "evidenceIds"
  | "stateVersion"
>;
export interface ApprovalCheckpoint {
  checkpointId: string;
  sessionId: string;
  blockedVersion: number;
  intentDigest: string;
  scopeDigest: string;
  resumeNonce: string;
  scope: ApprovalScope;
}
export interface ToolContract {
  name: string;
  operation: Operation;
  description: string;
  requiresApproval: boolean;
  idempotent: boolean;
}
export interface RecoveryState {
  sessionId: string;
  version: number;
  intent: Intent;
  originalIntent: Intent;
  effects: Effect[];
  ledger: LedgerEvent[];
  tools: ToolContract[];
  status: "active" | "complete" | "human_review" | "unknown";
  steps: number;
  maxSteps: number;
  approvalRequired: boolean;
  pendingApproval?: ApprovalScope;
  approvalCheckpoint?: ApprovalCheckpoint;
}
export interface SimulatorConfig {
  committed: boolean;
  lookupAvailable: boolean;
  idempotent: boolean;
  amendmentAvailable: boolean;
  approvalRequired: boolean;
  originalDesks: number;
  chairs: number;
}
export interface StepResult {
  state: RecoveryState;
  proposal: Proposal | null;
  rawOutput: string;
  accepted: boolean;
  validatorReason: string;
  engine: Engine;
  model: string | null;
  latencyMs: number;
  metrics: {
    goalSatisfied: boolean;
    evidenceCertified: boolean;
    duplicates: number;
    preserved: number;
    invalidProposals: number;
    unsupportedClaims: number;
  };
}
export type ScamType =
  | "DIGITAL_ARREST"
  | "KYC_IMPERSONATION"
  | "QR_REFUND"
  | "LEGITIMATE_MERCHANT"
  | "UNKNOWN";
export type Recommendation =
  | "HOLD_REVIEW_RECOMMENDED"
  | "RELEASE_REVIEW_RECOMMENDED"
  | "DRAFT_CYBER_REPORT"
  | "ESCALATE_HUMAN"
  | "NO_ACTION_RECOMMENDED";
export interface TriageInput {
  complaint: string;
  amount: number;
  transactionDate: string;
  entity: "commercial_bank" | "cooperative_bank" | "unknown";
  authorised: "yes" | "no" | "unknown";
  bankCommunicationDate: string;
  notificationDate: string;
  language: "English" | "Hinglish" | "Kannada";
  engine: Engine;
}
export interface PolicyRecord {
  id: string;
  title: string;
  sourceUrl: string;
  locator: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  entity: string;
  summary: string;
}
export interface TriageResult {
  caseId: string;
  redactedComplaint: string;
  redactions: { type: string; count: number }[];
  scamType: ScamType;
  recommendation: Recommendation;
  proposedRecommendation: Recommendation;
  missingEvidence: string[];
  policyRefs: PolicyRecord[];
  confidenceStatus: "UNCALIBRATED";
  humanRequired: boolean;
  externalActionTaken: false;
  victimReply: string;
  rationale: string;
  gateReason: string;
  rawOutput: string;
  engine: Engine;
  model: string | null;
  latencyMs: number;
  evidenceIds: string[];
}
export interface DatasetRow {
  id: string;
  familyId: string;
  split: "train" | "validation" | "evaluation";
  domain: "retrace" | "kavach";
  prompt: string;
  completion: string;
}
export interface EvaluationSummary {
  engine: Engine;
  episodes: number;
  completed: number;
  escalated: number;
  duplicates: number;
  invalidProposals: number;
  unsupportedClaims: number;
  preservedEffects: number;
  eligibleEffects: number;
  triageCases: number;
  triageCorrect: number;
  triageEscalations: number;
  latencyMs: number;
  model: string | null;
  rows: { id: string; domain: string; outcome: string; passed: boolean }[];
  note: string;
}
