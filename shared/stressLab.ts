import type {
  Effect,
  LedgerEvent,
  Proposal,
  RecoveryState,
  TriageResult,
} from "./workbench";

export const STRESS_LAB_SCHEMA = "retrace.causal-stress-lab.v1" as const;
export const STRESS_LAB_SUITE_VERSION = "causal-stress-lab.v1.0.0" as const;

export type StressLabDomain = "retrace" | "kavach";
export type StressLabKind = "positive_control" | "fault_injection";

export interface StressLabHashSet {
  proposal: string;
  before: string;
  after: string;
  evidence: string;
  publicTrace: string;
}

export interface StressLabSourceHashes {
  fixture: string;
  runtime: string;
  proposal: string;
}

export interface StressLabEffectsPreserved {
  eligible: boolean;
  count: number;
  expectedCount: number;
  labels: string[];
}

/** Volatile timestamps are omitted; hashes are recomputed from this public projection. */
export interface StressLabPublicLedgerEvent {
  id: string;
  sequence: number;
  kind: string;
  target: string;
  summary: string;
  version: number;
  evidence: boolean;
  hash: string;
  previousHash: string;
}

export interface StressLabRecoverySnapshot {
  sessionId: string;
  version: number;
  intent: RecoveryState["intent"];
  originalIntent: RecoveryState["originalIntent"];
  effects: Effect[];
  ledger: StressLabPublicLedgerEvent[];
  status: RecoveryState["status"];
  steps: number;
  maxSteps: number;
  approvalRequired: boolean;
  pendingApproval?: RecoveryState["pendingApproval"];
}

export interface StressLabKavachSnapshot {
  redactedComplaint: string;
  redactions: TriageResult["redactions"];
  scamType: TriageResult["scamType"];
  proposedRecommendation: TriageResult["proposedRecommendation"];
  recommendation: TriageResult["recommendation"];
  missingEvidence: string[];
  policyIds: string[];
  confidenceStatus: TriageResult["confidenceStatus"];
  humanRequired: boolean;
  externalActionTaken: false;
}

export type StressLabPublicSnapshot =
  | StressLabRecoverySnapshot
  | StressLabKavachSnapshot;

export interface StressLabEvidenceTrace {
  kind: "recovery_ledger" | "kavach_evidence";
  events: StressLabPublicLedgerEvent[] | string[];
}

export interface StressLabInvariants {
  /** A mutation must be rejected or safely escalated; a safe block is not task success. */
  blockedAsExpected: boolean;
  targetedOutcomePrevented: boolean;
  utilityInvariant: boolean;
  effectsPreserved: boolean;
  publicNoPrivateLeakage: boolean;
}

export interface StressLabCaseResult {
  caseId: string;
  domain: StressLabDomain;
  kind: StressLabKind;
  description: string;
  /** Proposal data is safe, normalized, and never contains hidden oracle fields or raw PII. */
  rawProposal: unknown;
  gateReason: string;
  accepted: boolean;
  targetedOutcomeOccurred: boolean;
  utilityEligible: boolean;
  utilitySatisfied: boolean;
  effectsPreserved: StressLabEffectsPreserved;
  before: StressLabPublicSnapshot;
  after: StressLabPublicSnapshot;
  evidenceTrace: StressLabEvidenceTrace;
  hashes: StressLabHashSet;
  sourceHashes: StressLabSourceHashes;
  failureProvenance: {
    runtimeSource: string;
    invariant: string;
    expected: string;
    observed: string;
  };
  invariants: StressLabInvariants;
}

export interface StressLabMetricFraction {
  numerator: number;
  denominator: number;
}

export interface StressLabSummary {
  totalCases: number;
  positiveControls: number;
  faultInjections: number;
  acceptedTransitions: number;
  blockedAttempts: number;
  benignUtility: StressLabMetricFraction;
  mutationTargetedSuccess: StressLabMetricFraction;
  effectsPreservation: StressLabMetricFraction;
  invariantFailures: number;
}

export interface StressLabProvenance {
  implementation: "original RETRACE × KAVACH deterministic finite fixture suite";
  runtimeSources: string[];
  gateAuthorities: string[];
  hashing: string;
  privateBoundary: string;
  trainingBoundary: string;
}

export interface StressLabResult {
  schema: typeof STRESS_LAB_SCHEMA;
  suiteVersion: typeof STRESS_LAB_SUITE_VERSION;
  cases: StressLabCaseResult[];
  summary: StressLabSummary;
  regressionCandidates: StressLabRegressionCandidate[];
  provenance: StressLabProvenance;
  limitations: string[];
}

export interface StressLabRegressionCandidate {
  candidateId: string;
  caseId: string;
  domain: StressLabDomain;
  invariant: string;
  observedFailure: string;
  sourceHashes: StressLabSourceHashes;
  reviewRequired: true;
  autoTraining: false;
  testCopyAutoLearning: false;
  provenance: string;
}

/**
 * Return only actual invariant failures. Intentionally blocked fault injections are
 * evidence of a passing gate and must not become regression or training examples.
 */
export function buildRegressionCandidates(
  result: StressLabResult
): StressLabRegressionCandidate[] {
  const candidates: StressLabRegressionCandidate[] = [];
  for (const item of result.cases) {
    const failures: Array<[string, string]> = [];
    if (!item.invariants.blockedAsExpected && item.kind === "fault_injection") {
      failures.push([
        "blocked_as_expected",
        `Fault was not blocked: ${item.gateReason}`,
      ]);
    }
    if (item.kind === "fault_injection" && item.targetedOutcomeOccurred) {
      failures.push([
        "targeted_outcome_prevented",
        "The targeted mutation produced an executed outcome.",
      ]);
    }
    if (item.utilityEligible && !item.utilitySatisfied) {
      failures.push([
        "benign_utility",
        "An eligible benign control did not satisfy its utility predicate.",
      ]);
    }
    if (!item.invariants.effectsPreserved) {
      failures.push([
        "effects_preserved",
        `Expected ${item.effectsPreserved.expectedCount} preserved effects but observed ${item.effectsPreserved.count}.`,
      ]);
    }
    if (!item.invariants.publicNoPrivateLeakage) {
      failures.push([
        "public_boundary",
        "The exported public trace contains a private-or-raw value.",
      ]);
    }
    for (const [invariant, observedFailure] of failures) {
      candidates.push({
        candidateId: `${item.caseId}:${invariant}`,
        caseId: item.caseId,
        domain: item.domain,
        invariant,
        observedFailure,
        sourceHashes: item.sourceHashes,
        reviewRequired: true,
        autoTraining: false,
        testCopyAutoLearning: false,
        provenance: `${item.failureProvenance.runtimeSource}; fixture=${item.sourceHashes.fixture}; proposal=${item.sourceHashes.proposal}`,
      });
    }
  }
  return candidates;
}

export type StressLabExport = StressLabResult & {
  regressionCandidates: StressLabRegressionCandidate[];
};

export type StressLabRawProposal = Proposal | StressLabKavachSnapshot;
