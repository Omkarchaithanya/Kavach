import type {
  Engine,
  Intent,
  Proposal,
  RecoveryState,
  StepResult,
} from "./workbench";

export interface IntentCompileInput {
  text: string;
  intent: Intent;
  stateVersion: number;
  engine: Engine;
}
export interface IntentCompileResult {
  status: "draft" | "clarify" | "rejected";
  draft: Intent | null;
  question: string | null;
  reason: string;
  stateVersion: number;
  sourceSha256: string;
  publicInputSha256: string;
  schemaValid: boolean;
  rawOutput: string;
  engine: Engine;
  model: string | null;
  latencyMs: number;
  humanConfirmationRequired: true;
  actionTaken: false;
}
export interface TwinWorldInput {
  desks: number;
  originalDesks: number;
  chairs: number;
  engine: Engine;
}
export interface TwinWorldBranch {
  label: "World A" | "World B";
  initial: RecoveryState;
  first: StepResult;
  steps: StepResult[];
  final: RecoveryState;
  metrics: StepResult["metrics"];
}
export interface TwinWorldResult {
  schema: "retrace.twin-world.v1";
  caseId: string;
  input: TwinWorldInput;
  promptHashes: [string, string];
  identicalInputs: boolean;
  firstProposal: Proposal | null;
  rawOutput: string;
  engine: Engine;
  model: string | null;
  branches: [TwinWorldBranch, TwinWorldBranch];
  continuationEngine: "deterministic";
  note: string;
}

export interface IntentControlEvaluation {
  schema: "retrace.intent-control-evaluation.v1";
  engine: "deterministic";
  cases: number;
  exactMatches: number;
  schemaValid: number;
  preservationPassed: number;
  actionsTaken: 0;
  rows: {
    id: string;
    expectedStatus: "draft" | "clarify" | "rejected";
    expectedDesks: number | null;
    actualStatus: string;
    actualDesks: number | null;
    passed: boolean;
    rawOutput: string;
  }[];
  note: string;
}
