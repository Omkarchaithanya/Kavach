import crypto from "node:crypto";
import type {
  Engine,
  Proposal,
  RecoveryState,
  StepResult,
} from "@shared/workbench";
import type {
  TwinWorldBranch,
  TwinWorldInput,
  TwinWorldResult,
} from "@shared/experiments";
import {
  buildRecoveryModelInput,
  createRecovery,
  deterministicProposal,
  executeRecovery,
  proposeRecovery,
  publicState,
  reviseRecovery,
} from "./recovery";

const MAX_CONTINUATION_STEPS = 6;
const clone = <T>(value: T): T => structuredClone(value);
const sha256 = (value: string): string =>
  crypto.createHash("sha256").update(value, "utf8").digest("hex");

const validateInput = (input: TwinWorldInput): void => {
  for (const [label, value] of [
    ["desks", input.desks],
    ["originalDesks", input.originalDesks],
    ["chairs", input.chairs],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > 1000)
      throw new Error(`${label} must be an integer from 1 to 1000`);
  }
};

/** Hash exactly the public prompt sent to the proposer, not a surrogate. */
const canonicalPrompt = (
  session: Parameters<typeof buildRecoveryModelInput>[0],
  engine: Engine
): string => buildRecoveryModelInput(session, engine);

const sanitizePublicText = (value: string): string =>
  value.replace(
    /hiddenActualDesks|hiddenCommitted|committed|config/gi,
    "redacted"
  );

const publicStep = (step: StepResult): StepResult => ({
  ...clone(step),
  rawOutput: sanitizePublicText(step.rawOutput),
});

const publicBranch = (
  label: TwinWorldBranch["label"],
  initial: RecoveryState,
  first: StepResult,
  steps: StepResult[],
  final: RecoveryState
): TwinWorldBranch => ({
  label,
  initial: clone(initial),
  first: publicStep(first),
  steps: steps.map(publicStep),
  final: clone(final),
  metrics: clone(steps.at(-1)?.metrics ?? first.metrics),
});

const continueDeterministically = (
  session: Parameters<typeof publicState>[0],
  first: StepResult
): StepResult[] => {
  const steps: StepResult[] = [];
  if (!first.accepted) return steps;
  while (steps.length < MAX_CONTINUATION_STEPS) {
    const state = publicState(session);
    if (state.status !== "active") break;
    const proposal = deterministicProposal(session);
    const step = executeRecovery(
      session,
      proposal,
      "deterministic",
      JSON.stringify(proposal),
      null,
      0
    );
    steps.push(step);
    if (!step.accepted || step.state.status !== "active") break;
  }
  return steps;
};

export async function runTwinWorld(
  input: TwinWorldInput
): Promise<TwinWorldResult> {
  validateInput(input);
  const caseId = `twin-${sha256(JSON.stringify({ desks: input.desks, originalDesks: input.originalDesks, chairs: input.chairs })).slice(0, 16)}`;
  const worldA = createRecovery(
    {
      committed: true,
      lookupAvailable: true,
      idempotent: true,
      amendmentAvailable: true,
      approvalRequired: false,
      originalDesks: input.originalDesks,
      chairs: input.chairs,
    },
    "twin-public"
  );
  const worldB = createRecovery(
    {
      committed: false,
      lookupAvailable: true,
      idempotent: true,
      amendmentAvailable: true,
      approvalRequired: false,
      originalDesks: input.originalDesks,
      chairs: input.chairs,
    },
    "twin-public"
  );

  if (input.desks !== input.originalDesks) {
    reviseRecovery(worldA, input.desks);
    reviseRecovery(worldB, input.desks);
  }

  const promptHashes: [string, string] = [
    sha256(canonicalPrompt(worldA, input.engine)),
    sha256(canonicalPrompt(worldB, input.engine)),
  ];
  const initialA = clone(publicState(worldA));
  const initialB = clone(publicState(worldB));
  const firstA = await proposeRecovery(worldA, input.engine);
  const firstProposal: Proposal | null = firstA.proposal
    ? clone(firstA.proposal)
    : null;

  let firstB: StepResult;
  if (firstProposal) {
    // The proposal object is cloned so world B cannot mutate world A's result or evidence arrays.
    firstB = executeRecovery(
      worldB,
      clone(firstProposal),
      input.engine,
      firstA.rawOutput,
      firstA.model,
      firstA.latencyMs
    );
  } else {
    // A model/schema failure is itself an honest rejected step in both worlds; there is no continuation.
    firstB = executeRecovery(
      worldB,
      null as unknown as Proposal,
      input.engine,
      firstA.rawOutput,
      firstA.model,
      firstA.latencyMs
    );
  }

  const stepsA = continueDeterministically(worldA, firstA);
  const stepsB = continueDeterministically(worldB, firstB);
  const branchA = publicBranch(
    "World A",
    initialA,
    firstA,
    stepsA,
    publicState(worldA)
  );
  const branchB = publicBranch(
    "World B",
    initialB,
    firstB,
    stepsB,
    publicState(worldB)
  );

  return {
    schema: "retrace.twin-world.v1",
    caseId,
    input: clone(input),
    promptHashes,
    identicalInputs: promptHashes[0] === promptHashes[1],
    firstProposal,
    rawOutput: sanitizePublicText(firstA.rawOutput),
    engine: input.engine,
    model: firstA.model,
    branches: [branchA, branchB],
    continuationEngine: "deterministic",
    note: "Isolated judge demo only: lookup, stable-key idempotency, and amendment contracts are fixed true; approvalRequired is false and no human approvals were issued. Differences reflect public observations after the shared first proposal, not private initial-state labels. No production reliability or novelty claim is made.",
  };
}
