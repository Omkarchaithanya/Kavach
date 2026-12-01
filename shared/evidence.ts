import type { RecoveryState, StepResult, TriageResult } from "./workbench";

/** Public, redacted evidence envelope, not a bridge between procurement and banking actions. */
export interface EvidencePacket {
  schema: "retrace-kavach.evidence.v1";
  domain: "retrace" | "kavach";
  caseId: string;
  evidenceIds: string[];
  observations: unknown;
  proposal: unknown;
  runtimeGate: unknown;
  outcome: unknown;
  externalActionTaken: false;
  warnings: string[];
}
export function recoveryEvidencePacket(
  state: RecoveryState,
  last?: StepResult
): EvidencePacket {
  return {
    schema: "retrace-kavach.evidence.v1",
    domain: "retrace",
    caseId: state.sessionId,
    evidenceIds: state.ledger
      .filter(event => event.evidence)
      .map(event => event.id),
    observations: state,
    proposal: last?.proposal ?? null,
    runtimeGate: last
      ? {
          accepted: last.accepted,
          reason: last.validatorReason,
          proposalVersion: last.proposal?.stateVersion ?? null,
          resultVersion: last.state.version,
        }
      : null,
    outcome: last?.metrics ?? null,
    externalActionTaken: false,
    warnings: [
      "Simulated tools only; private oracle fields are excluded.",
      "A historical proposal is not a new authorization or current completion certificate.",
      "Audit export is not production-grade durable evidence storage.",
    ],
  };
}
export function triageEvidencePacket(result: TriageResult): EvidencePacket {
  return {
    schema: "retrace-kavach.evidence.v1",
    domain: "kavach",
    caseId: result.caseId,
    evidenceIds: result.evidenceIds,
    observations: {
      redactedComplaint: result.redactedComplaint,
      redactions: result.redactions,
      policyRefs: result.policyRefs,
    },
    proposal: {
      recommendation: result.proposedRecommendation,
      rawOutput: result.rawOutput,
      engine: result.engine,
      model: result.model,
    },
    runtimeGate: {
      finalRecommendation: result.recommendation,
      missingEvidence: result.missingEvidence,
      reason: result.gateReason,
      humanRequired: result.humanRequired,
    },
    outcome: {
      confidenceStatus: result.confidenceStatus,
      victimReply: result.victimReply,
      externalActionTaken: result.externalActionTaken,
    },
    externalActionTaken: false,
    warnings: [
      "Synthetic evidence; never a real financial action or legal-liability decision.",
      "Pattern-based redaction is not a complete privacy guarantee.",
      "Model confidence is uncalibrated; human review is mandatory.",
    ],
  };
}
