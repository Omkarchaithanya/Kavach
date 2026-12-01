import { afterEach, describe, expect, it, vi } from "vitest";
import { invokeLLM } from "./_core/llm";
import type {
  Effect,
  Proposal,
  SimulatorConfig,
  StepResult,
} from "../shared/workbench";
import {
  approveRecovery,
  buildRecoveryModelInput,
  createRecovery,
  decideRecovery,
  deterministicProposal,
  executeRecovery,
  proposeRecovery,
  publicState,
  reviseRecovery,
  runRecovery,
} from "./agent/recovery";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));
afterEach(() => vi.mocked(invokeLLM).mockReset());

type TestConfigOverrides = Partial<SimulatorConfig>;
const config = (overrides: TestConfigOverrides = {}): SimulatorConfig => ({
  committed: true,
  lookupAvailable: true,
  idempotent: true,
  amendmentAvailable: true,
  approvalRequired: false,
  originalDesks: 20,
  chairs: 12,
  ...overrides,
});

const blocked = () => {
  const session = createRecovery(config({ approvalRequired: true }));
  reviseRecovery(session, 10);
  expect(
    executeRecovery(session, deterministicProposal(session)).accepted
  ).toBe(true);
  const result = executeRecovery(session, deterministicProposal(session));
  expect(result.accepted).toBe(false);
  const checkpoint = publicState(session).approvalCheckpoint;
  if (!checkpoint) throw new Error("expected approval checkpoint");
  return { session, checkpoint };
};

const hostedProposal = (stateVersion: number): Proposal => ({
  operation: "VERIFY",
  targetEffectId: "effect-desks",
  tool: "lookup_procurement",
  quantity: 20,
  requestKey: "retrace-request-20",
  evidenceIds: [],
  stateVersion,
  completionClaim: "unknown",
  reason: "Read authoritative outcome.",
});

describe("bounded recovery runs", () => {
  it("enforces a 1..6 cap and returns every actual StepResult", async () => {
    const session = createRecovery(config());
    const run = await runRecovery(session, "deterministic", session.version, 1);
    expect(run.schema).toBe("retrace.recovery.run.v1");
    expect(run.maxSteps).toBe(1);
    expect(run.maxCalls).toBe(0);
    expect(run.attemptedSteps).toBe(1);
    expect(run.modelCalls).toBe(0);
    expect(run.steps).toHaveLength(1);
    expect(run.results).toEqual(run.steps);
    expect(run.stopReason).toBe("cap");
    expect(run.finalState.version).toBe(run.steps.at(-1)?.state.version);
    await expect(
      runRecovery(createRecovery(config()), "deterministic", 1, 0)
    ).rejects.toThrow("maxSteps");
    await expect(
      runRecovery(createRecovery(config()), "deterministic", 1, 7)
    ).rejects.toThrow("maxSteps");
  });

  it("stops at the first validator rejection without spending another proposal", async () => {
    vi.mocked(invokeLLM).mockResolvedValueOnce({
      id: "mock",
      created: 1,
      model: "test-hosted-mock",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: "{}" },
          finish_reason: "stop",
        },
      ],
    });
    const session = createRecovery(config());
    const before = publicState(session);
    const run = await runRecovery(session, "strong", session.version, 6);
    expect(run.stopReason).toBe("rejection");
    expect(run.steps).toHaveLength(1);
    expect(run.steps[0].accepted).toBe(false);
    expect(run.finalState.ledger.length).toBeGreaterThan(before.ledger.length);
  });

  it("completes a positive revised-quantity trajectory without auto-approval", async () => {
    const session = createRecovery(config());
    reviseRecovery(session, 10);
    const run = await runRecovery(session, "deterministic", session.version, 6);
    expect(run.stopReason).toBe("complete");
    expect(
      run.steps.map((step: StepResult) => step.proposal?.operation)
    ).toEqual(["VERIFY", "COMPENSATE", "KEEP"]);
    expect(run.finalState.status).toBe("complete");
    expect(
      run.finalState.effects.find(
        (effect: Effect) => effect.id === "effect-chairs"
      )?.preserved
    ).toBe(true);
  });

  it("stops at an approval checkpoint and exposes maxCalls without granting approval", async () => {
    vi.mocked(invokeLLM).mockResolvedValueOnce({
      id: "mock",
      created: 1,
      model: "test-hosted-mock",
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: JSON.stringify(hostedProposal(1)),
          },
          finish_reason: "stop",
        },
      ],
    });
    const session = createRecovery(config({ approvalRequired: true }));
    const run = await runRecovery(session, "strong", session.version, 1);
    expect(run.stopReason).toBe("cap");
    expect(run.modelCalls).toBe(1);
    expect(run.maxCalls).toBe(1);
    expect(session.approvalBlocked).toBe(false);
    expect(run.finalState.status).toBe("active");
  });

  it("stops at approval with deterministic proposals and never auto-approves", async () => {
    const session = createRecovery(config({ approvalRequired: true }));
    reviseRecovery(session, 10);
    const run = await runRecovery(session, "deterministic", session.version, 6);
    expect(run.stopReason).toBe("approval");
    expect(run.steps).toHaveLength(2);
    expect(run.steps[1].validatorReason).toContain("runtime approval required");
    expect(run.finalState.pendingApproval?.operation).toBe("COMPENSATE");
    expect(run.finalState.approvalCheckpoint?.scope).toEqual(
      run.finalState.pendingApproval
    );
  });

  it("rejects a stale run version before any action", async () => {
    const session = createRecovery(config());
    const before = publicState(session);
    const run = await runRecovery(
      session,
      "deterministic",
      session.version + 1,
      6
    );
    expect(run.stopReason).toBe("stale_version");
    expect(run.steps).toHaveLength(0);
    expect(publicState(session)).toEqual(before);
  });
});

describe("proof-bound approval checkpoints", () => {
  it("requires the exact current decision proof and consumes the nonce once", () => {
    const { session, checkpoint } = blocked();
    expect(checkpoint.sessionId).toBe(session.sessionId);
    expect(checkpoint.blockedVersion).toBe(session.version);
    expect(checkpoint.intentDigest).toHaveLength(64);
    expect(checkpoint.scopeDigest).toHaveLength(64);
    decideRecovery(session, {
      stateVersion: checkpoint.blockedVersion,
      checkpointId: checkpoint.checkpointId,
      scopeDigest: checkpoint.scopeDigest,
      resumeNonce: checkpoint.resumeNonce,
      decision: "approve",
    });
    expect(session.status).toBe("active");
    expect(publicState(session).approvalCheckpoint).toBeUndefined();
    expect(() =>
      decideRecovery(session, {
        stateVersion: checkpoint.blockedVersion,
        checkpointId: checkpoint.checkpointId,
        scopeDigest: checkpoint.scopeDigest,
        resumeNonce: checkpoint.resumeNonce,
        decision: "approve",
      })
    ).toThrow("no current approval checkpoint");
    expect(
      executeRecovery(session, deterministicProposal(session)).accepted
    ).toBe(true);
  });

  it("rejects edited, stale, cross-session, and wrong-scope proofs without action", () => {
    const { session, checkpoint } = blocked();
    const before = publicState(session);
    expect(() =>
      decideRecovery(session, {
        stateVersion: checkpoint.blockedVersion,
        checkpointId: checkpoint.checkpointId,
        scopeDigest: "wrong",
        resumeNonce: checkpoint.resumeNonce,
        decision: "approve",
      })
    ).toThrow("scope digest");
    expect(() =>
      decideRecovery(session, {
        stateVersion: checkpoint.blockedVersion,
        checkpointId: checkpoint.checkpointId,
        scopeDigest: checkpoint.scopeDigest,
        resumeNonce: "wrong",
        decision: "approve",
      })
    ).toThrow("resume nonce");
    expect(() =>
      decideRecovery(session, {
        stateVersion: checkpoint.blockedVersion - 1,
        checkpointId: checkpoint.checkpointId,
        scopeDigest: checkpoint.scopeDigest,
        resumeNonce: checkpoint.resumeNonce,
        decision: "approve",
      })
    ).toThrow("stale state version");
    expect(publicState(session).effects).toEqual(before.effects);
    decideRecovery(session, {
      stateVersion: checkpoint.blockedVersion,
      checkpointId: checkpoint.checkpointId,
      scopeDigest: checkpoint.scopeDigest,
      resumeNonce: checkpoint.resumeNonce,
      decision: "approve",
    });
    reviseRecovery(session, 9);
    expect(session.approvalCheckpoint).toBeNull();
    expect(session.approvedTransition).toBeNull();
    expect(() =>
      decideRecovery(session, { ...checkpoint, decision: "approve" })
    ).toThrow("no current approval checkpoint");
  });

  it("turns an exact reject decision into terminal human handoff with no simulator action", () => {
    const { session, checkpoint } = blocked();
    const beforeEffects = publicState(session).effects;
    decideRecovery(session, {
      stateVersion: checkpoint.blockedVersion,
      checkpointId: checkpoint.checkpointId,
      scopeDigest: checkpoint.scopeDigest,
      resumeNonce: checkpoint.resumeNonce,
      decision: "reject",
    });
    expect(session.status).toBe("human_review");
    expect(session.approvalBlocked).toBe(false);
    expect(publicState(session).effects).toEqual(beforeEffects);
    expect(() =>
      executeRecovery(session, deterministicProposal(session))
    ).not.toThrow();
    expect(
      executeRecovery(session, deterministicProposal(session)).accepted
    ).toBe(false);
  });

  it("keeps random checkpoint data out of model input", () => {
    const { session, checkpoint } = blocked();
    const input = buildRecoveryModelInput(session);
    expect(input).not.toContain(checkpoint.checkpointId);
    expect(input).not.toContain(checkpoint.resumeNonce);
    expect(input).not.toContain("approvalCheckpoint");
  });

  it("keeps the trusted internal compatibility wrapper working", () => {
    const { session } = blocked();
    approveRecovery(session, session.version);
    expect(session.status).toBe("active");
    expect(session.approvedTransition).not.toBeNull();
  });
});

describe("async ownership and provider boundaries", () => {
  it("rejects concurrent proposals without mutating a live run", async () => {
    let release!: (value: Awaited<ReturnType<typeof invokeLLM>>) => void;
    let entered!: () => void;
    const enteredPromise = new Promise<void>(resolve => {
      entered = resolve;
    });
    const response = new Promise<Awaited<ReturnType<typeof invokeLLM>>>(
      resolve => {
        release = resolve;
      }
    );
    vi.mocked(invokeLLM).mockImplementationOnce(() => {
      entered();
      return response;
    });
    const session = createRecovery(config());
    const runPromise = runRecovery(session, "strong", session.version, 1);
    await enteredPromise;
    const before = publicState(session);
    const rejectedProposal = await proposeRecovery(session, "strong");
    const rejectedStep = executeRecovery(
      session,
      deterministicProposal(session)
    );
    expect(rejectedProposal.validatorReason).toContain("busy");
    expect(rejectedStep.validatorReason).toContain("busy");
    expect(publicState(session)).toEqual(before);
    release({
      id: "mock",
      created: 1,
      model: "test-hosted-mock",
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: JSON.stringify(hostedProposal(session.version)),
          },
          finish_reason: "stop",
        },
      ],
    });
    const run = await runPromise;
    expect(run.steps[0].accepted).toBe(true);
    expect(session.busy).toBe(false);
    expect(session.busyOwner).toBeNull();
  });

  it("returns a typed provider failure and cleans up ownership", async () => {
    vi.mocked(invokeLLM).mockRejectedValueOnce(
      new Error("provider unavailable")
    );
    const session = createRecovery(config());
    const run = await runRecovery(session, "plain", session.version, 3);
    expect(run.stopReason).toBe("provider_failure");
    expect(run.providerError).toContain("provider unavailable");
    expect(run.modelCalls).toBe(1);
    expect(run.steps).toHaveLength(1);
    expect(run.steps[0].accepted).toBe(false);
    expect(run.steps[0].latencyMs).toBeGreaterThanOrEqual(0);
    expect(run.steps[0].latencyMs).toBeLessThan(10_000);
    expect(session.busy).toBe(false);
    expect(session.busyOwner).toBeNull();
  });
});
