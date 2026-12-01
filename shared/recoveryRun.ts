import type {
  ApprovalCheckpoint,
  ApprovalScope,
  Engine,
  RecoveryState,
  StepResult,
} from "./workbench";

/** The explicit boundary at which a bounded recovery run stopped. */
export type RecoveryRunStopReason =
  | "rejection"
  | "provider_failure"
  | "approval"
  | "handoff"
  | "complete"
  | "unknown"
  | "cap"
  | "stale_version"
  | "busy"
  | "expired"
  | "terminal";

/** Proof supplied by the public approval endpoint; all fields are checked exactly. */
export interface RecoveryDecision {
  stateVersion: number;
  checkpointId: string;
  scopeDigest: string;
  resumeNonce: string;
  decision: "approve" | "reject";
}

/** Public, JSON-serializable trace for one user-started bounded recovery run. */
export interface RecoveryRun {
  schema: "retrace.recovery.run.v1";
  sessionId: string;
  engine: Engine;
  expectedVersion: number;
  maxSteps: number;
  /** Hosted engines reserve and may attempt at most this many logical provider calls. */
  maxCalls: number;
  attemptedSteps: number;
  modelCalls: number;
  steps: StepResult[];
  /** Alias retained for consumers that call the trace a result list. */
  results: StepResult[];
  finalState: RecoveryState;
  stopReason: RecoveryRunStopReason;
  providerError?: string;
}

export type RecoveryRunResult = RecoveryRun;

export type RecoveryCheckpoint = ApprovalCheckpoint;
export type RecoveryCheckpointScope = ApprovalScope;
