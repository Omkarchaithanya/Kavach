import express from "express";
import { createServer } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  RecoveryState,
  SimulatorConfig,
  StepResult,
} from "../shared/workbench";
import { invokeLLM } from "./_core/llm";
import { workbenchRouter } from "./agent/http";
import {
  approveRecovery,
  createRecovery,
  deterministicProposal,
  executeRecovery,
  publicState,
  reviseRecovery,
} from "./agent/recovery";
import { evaluate } from "./agent/dataset";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));
afterEach(() => vi.mocked(invokeLLM).mockReset());

const config = (committed = true): SimulatorConfig => ({
  committed,
  lookupAvailable: true,
  idempotent: true,
  amendmentAvailable: true,
  approvalRequired: true,
  originalDesks: 20,
  chairs: 12,
});
const blockedSession = () => {
  const session = createRecovery(config());
  reviseRecovery(session, 10);
  executeRecovery(session, deterministicProposal(session));
  executeRecovery(session, deterministicProposal(session));
  expect(session.approvalBlocked).toBe(true);
  return session;
};
const startServer = async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/workbench", workbenchRouter);
  const server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("test listener failed");
  const base = `http://127.0.0.1:${address.port}/api/workbench`;
  const post = (path: string, body: object, token?: string) =>
    fetch(base + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { "X-Session-Token": token } : {}),
      },
      body: JSON.stringify(body),
    });
  const close = () =>
    new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  return { post, close };
};

describe("single-transition human authorization", () => {
  it("rejects pre-approval and never mutates state on a rejected approval", () => {
    const session = createRecovery(config());
    const before = publicState(session);
    expect(() => approveRecovery(session, session.version)).toThrow(
      "no current runtime-blocked"
    );
    expect(publicState(session)).toEqual(before);
    expect(session.approvedTransition).toBeNull();
  });

  it("binds the grant to exact operation, target, quantity, tool, key and evidence", () => {
    const session = blockedSession();
    const pending = publicState(session).pendingApproval!;
    expect(pending).toMatchObject({
      operation: "COMPENSATE",
      targetEffectId: "effect-desks",
      tool: "amend_procurement",
      quantity: 10,
      requestKey: "retrace-request-10",
      stateVersion: session.version,
    });
    expect(pending.evidenceIds).toHaveLength(1);
    expect(() => approveRecovery(session, session.version - 1)).toThrow(
      "stale state version"
    );
    approveRecovery(session, session.version);
    expect(publicState(session).pendingApproval).toBeUndefined();
    expect(session.approvedTransition).toEqual({
      ...pending,
      stateVersion: session.version,
    });
    expect(
      executeRecovery(session, deterministicProposal(session)).accepted
    ).toBe(true);
    expect(session.approvedTransition).toBeNull();
    expect(() => approveRecovery(session, session.version)).toThrow(
      "no current runtime-blocked"
    );
  });

  it("invalidates a granted operation on a subsequent intent revision", () => {
    const session = blockedSession();
    const blockedVersion = session.version;
    approveRecovery(session, blockedVersion);
    reviseRecovery(session, 9);
    expect(session.approvedTransition).toBeNull();
    expect(() => approveRecovery(session, blockedVersion)).toThrow(
      "stale state version"
    );
    const result = executeRecovery(session, deterministicProposal(session));
    expect(result.accepted).toBe(false);
    expect(result.state.pendingApproval?.quantity).toBe(9);
    expect(
      result.state.effects.find(effect => effect.id === "effect-desks")
        ?.quantity
    ).toBe(20);
  });

  it("consumes a grant even on an invalid attempt instead of carrying permission forward", () => {
    const session = blockedSession();
    approveRecovery(session, session.version);
    const bad = { ...deterministicProposal(session), stateVersion: 999 };
    expect(executeRecovery(session, bad).accepted).toBe(false);
    expect(session.approvedTransition).toBeNull();
    const next = executeRecovery(session, deterministicProposal(session));
    expect(next.accepted).toBe(false);
    expect(next.validatorReason).toContain("runtime approval required");
  });

  it("never auto-approves the deterministic evaluation control", async () => {
    const summary = await evaluate("deterministic");
    expect(summary.episodes).toBe(8);
    expect(
      summary.rows.filter(
        row =>
          row.domain === "retrace" &&
          row.outcome.includes("runtime approval required")
      ).length
    ).toBe(2);
    expect(invokeLLM).not.toHaveBeenCalled();
  });
});

describe("approval HTTP authority", () => {
  it("rejects missing versions, pre-approval and stale approval after revision", async () => {
    const { post, close } = await startServer();
    try {
      const { state, token } = (await (
        await post("/recovery/start", config())
      ).json()) as { state: RecoveryState; token: string };
      const body = { sessionId: state.sessionId, stateVersion: state.version };
      expect(
        (await post("/recovery/approve", { sessionId: state.sessionId }, token))
          .status
      ).toBe(400);
      expect((await post("/recovery/approve", body, token)).status).toBe(409);
      await post(
        "/recovery/revise",
        { sessionId: state.sessionId, desks: 10, stateVersion: state.version },
        token
      );
      const stale = await post("/recovery/approve", body, token);
      expect(stale.status).toBe(409);
      expect((await stale.json()).error).toContain("stale state version");
    } finally {
      await close();
    }
  });

  it.each([true, false])(
    "approves exactly one blocked transition and preserves chairs (committed=%s)",
    async committed => {
      const { post, close } = await startServer();
      try {
        const { state, token } = (await (
          await post("/recovery/start", config(committed))
        ).json()) as { state: RecoveryState; token: string };
        const scope = { sessionId: state.sessionId };
        await post("/recovery/revise", { ...scope, desks: 10 }, token);
        await post(
          "/recovery/step",
          { ...scope, engine: "deterministic" },
          token
        );
        const blocked = (await (
          await post(
            "/recovery/step",
            { ...scope, engine: "deterministic" },
            token
          )
        ).json()) as StepResult;
        expect(blocked.state.pendingApproval?.operation).toBe(
          committed ? "COMPENSATE" : "CONTINUE"
        );
        expect(
          (
            await post(
              "/recovery/approve",
              { ...scope, stateVersion: blocked.state.version - 1 },
              token
            )
          ).status
        ).toBe(409);
        // A blocked session cannot spend credits on a hosted proposal.
        expect(
          (await post("/recovery/step", { ...scope, engine: "strong" }, token))
            .status
        ).toBe(409);
        expect(invokeLLM).not.toHaveBeenCalled();
        const checkpoint = blocked.state.approvalCheckpoint!;
        const approved = (await (
          await post(
            "/recovery/approve",
            {
              ...scope,
              stateVersion: blocked.state.version,
              checkpointId: checkpoint.checkpointId,
              scopeDigest: checkpoint.scopeDigest,
              resumeNonce: checkpoint.resumeNonce,
              decision: "approve",
            },
            token
          )
        ).json()) as RecoveryState;
        expect(approved.status).toBe("active");
        expect(
          (
            await post(
              "/recovery/approve",
              { ...scope, stateVersion: approved.version },
              token
            )
          ).status
        ).toBe(409);
        const applied = (await (
          await post(
            "/recovery/step",
            { ...scope, engine: "deterministic" },
            token
          )
        ).json()) as StepResult;
        expect(applied.accepted).toBe(true);
        expect(
          applied.state.effects.find(effect => effect.id === "effect-chairs")
            ?.quantity
        ).toBe(12);
        const completed = (await (
          await post(
            "/recovery/step",
            { ...scope, engine: "deterministic" },
            token
          )
        ).json()) as StepResult;
        expect(completed.state.status).toBe("complete");
        expect(completed.metrics.evidenceCertified).toBe(true);
      } finally {
        await close();
      }
    }
  );

  it("rejects approval during an in-flight hosted step without changing its state version", async () => {
    const { post, close } = await startServer();
    let releaseModel!: (value: Awaited<ReturnType<typeof invokeLLM>>) => void;
    let markEntered!: () => void;
    const entered = new Promise<void>(resolve => {
      markEntered = resolve;
    });
    const response = new Promise<Awaited<ReturnType<typeof invokeLLM>>>(
      resolve => {
        releaseModel = resolve;
      }
    );
    vi.mocked(invokeLLM).mockImplementationOnce(() => {
      markEntered();
      return response;
    });
    let step: Promise<Response> | undefined;
    try {
      const { state, token } = (await (
        await post("/recovery/start", config())
      ).json()) as { state: RecoveryState; token: string };
      step = post(
        "/recovery/step",
        { sessionId: state.sessionId, engine: "strong" },
        token
      );
      await entered;
      const approval = await post(
        "/recovery/approve",
        { sessionId: state.sessionId, stateVersion: state.version },
        token
      );
      expect(approval.status).toBe(409);
      expect((await approval.json()).error).toContain("busy");
      const proposal = {
        operation: "VERIFY",
        targetEffectId: "effect-desks",
        tool: "lookup_procurement",
        quantity: 20,
        requestKey: "retrace-request-20",
        evidenceIds: [],
        stateVersion: state.version,
        completionClaim: "unknown",
        reason: "Read authoritative outcome.",
      };
      releaseModel({
        id: "mock",
        created: 1,
        model: "test-hosted-mock",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: JSON.stringify(proposal) },
            finish_reason: "stop",
          },
        ],
      });
      const result = (await (await step).json()) as StepResult;
      expect(result.accepted).toBe(true);
      expect(
        result.state.ledger.some(event => event.kind === "runtime_approval")
      ).toBe(false);
      expect(result.proposal?.stateVersion).toBe(state.version);
    } finally {
      releaseModel({
        id: "mock-cleanup",
        created: 1,
        model: "test-hosted-mock",
        choices: [],
      });
      if (step) await step;
      await close();
    }
  });
});
