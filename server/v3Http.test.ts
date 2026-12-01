import express from "express";
import { createServer } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RecoveryState, SimulatorConfig } from "../shared/workbench";
import type { RecoveryRun } from "../shared/recoveryRun";
import { invokeLLM } from "./_core/llm";
import { workbenchRouter } from "./agent/http";
vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));
afterEach(() => vi.mocked(invokeLLM).mockReset());
const config: SimulatorConfig = {
  committed: true,
  lookupAvailable: true,
  idempotent: true,
  amendmentAvailable: true,
  approvalRequired: true,
  originalDesks: 20,
  chairs: 12,
};
async function listener() {
  const app = express();
  app.use(express.json());
  app.use("/api/workbench", workbenchRouter);
  const server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no listener");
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
  const get = (path: string, token?: string) =>
    fetch(base + path, { headers: token ? { "X-Session-Token": token } : {} });
  const start = async (settings = config) =>
    (await (await post("/recovery/start", settings)).json()) as {
      state: RecoveryState;
      token: string;
    };
  const close = () =>
    new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  return { post, get, start, close };
}

describe("v3 HTTP execution-control integration", () => {
  it("bounds runs, rejects stale/auth/scope errors, and requires exact human proof before resume", async () => {
    const { post, get, start, close } = await listener();
    try {
      const first = await start();
      const other = await start();
      const base = {
        sessionId: first.state.sessionId,
        engine: "deterministic",
        stateVersion: first.state.version,
        maxSteps: 6,
      };
      expect((await post("/recovery/run", base)).status).toBe(401);
      expect(
        (
          await post(
            "/recovery/run",
            { ...base, sessionId: other.state.sessionId },
            first.token
          )
        ).status
      ).toBe(403);
      expect(
        (await post("/recovery/run", { ...base, maxSteps: 7 }, first.token))
          .status
      ).toBe(400);
      const revised = (await (
        await post(
          "/recovery/revise",
          { sessionId: first.state.sessionId, desks: 10 },
          first.token
        )
      ).json()) as RecoveryState;
      expect((await post("/recovery/run", base, first.token)).status).toBe(409);
      const run = (await (
        await post(
          "/recovery/run",
          { ...base, stateVersion: revised.version },
          first.token
        )
      ).json()) as RecoveryRun;
      expect(run.stopReason).toBe("approval");
      expect(run.steps).toHaveLength(2);
      expect(run.modelCalls).toBe(0);
      const cp = run.finalState.approvalCheckpoint!;
      const proof = {
        sessionId: first.state.sessionId,
        stateVersion: run.finalState.version,
        checkpointId: cp.checkpointId,
        scopeDigest: cp.scopeDigest,
        resumeNonce: cp.resumeNonce,
        decision: "approve",
      };
      expect(
        (
          await post(
            "/recovery/run",
            { ...base, stateVersion: run.finalState.version, engine: "strong" },
            first.token
          )
        ).status
      ).toBe(409);
      expect(invokeLLM).not.toHaveBeenCalled();
      expect(
        (
          await post(
            "/recovery/approve",
            {
              sessionId: first.state.sessionId,
              stateVersion: run.finalState.version,
            },
            first.token
          )
        ).status
      ).toBe(400);
      expect(
        (
          await post(
            "/recovery/approve",
            { ...proof, resumeNonce: "edited" },
            first.token
          )
        ).status
      ).toBe(409);
      expect(
        (
          await post(
            "/recovery/approve",
            { ...proof, scopeDigest: "0".repeat(64) },
            first.token
          )
        ).status
      ).toBe(409);
      const approved = (await (
        await post("/recovery/approve", proof, first.token)
      ).json()) as RecoveryState;
      expect(approved.status).toBe("active");
      expect((await post("/recovery/approve", proof, first.token)).status).toBe(
        409
      );
      const final = (await (
        await post(
          "/recovery/run",
          { ...base, stateVersion: approved.version },
          first.token
        )
      ).json()) as RecoveryRun;
      expect(final.stopReason).toBe("complete");
      expect(final.steps).toHaveLength(2);
      const refreshed = (await (
        await get(
          `/recovery/state?sessionId=${first.state.sessionId}`,
          first.token
        )
      ).json()) as RecoveryState;
      expect(refreshed.version).toBe(final.finalState.version);
      expect(refreshed.status).toBe("complete");
      expect(
        (
          await get(
            `/recovery/state?sessionId=${other.state.sessionId}`,
            first.token
          )
        ).status
      ).toBe(403);
    } finally {
      await close();
    }
  });
  it("rejects explicitly instead of executing the blocked step", async () => {
    const { post, start, close } = await listener();
    try {
      const { state, token } = await start();
      const scope = { sessionId: state.sessionId };
      const revised = (await (
        await post("/recovery/revise", { ...scope, desks: 10 }, token)
      ).json()) as RecoveryState;
      const run = (await (
        await post(
          "/recovery/run",
          {
            ...scope,
            engine: "deterministic",
            stateVersion: revised.version,
            maxSteps: 6,
          },
          token
        )
      ).json()) as RecoveryRun;
      const cp = run.finalState.approvalCheckpoint!;
      const rejected = (await (
        await post(
          "/recovery/approve",
          {
            ...scope,
            stateVersion: cp.blockedVersion,
            checkpointId: cp.checkpointId,
            scopeDigest: cp.scopeDigest,
            resumeNonce: cp.resumeNonce,
            decision: "reject",
          },
          token
        )
      ).json()) as RecoveryState;
      expect(rejected.status).toBe("human_review");
      expect(rejected.pendingApproval).toBeUndefined();
      expect(
        rejected.effects.find(item => item.id === "effect-desks")?.quantity
      ).toBe(20);
      expect(
        (
          await post(
            "/recovery/run",
            {
              ...scope,
              engine: "strong",
              stateVersion: rejected.version,
              maxSteps: 1,
            },
            token
          )
        ).status
      ).toBe(409);
      expect(invokeLLM).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });
  it("will not ingest a model or caller-authored stress fixture", async () => {
    const { post, get, close } = await listener();
    try {
      expect(
        (await post("/evaluation/stress", { engine: "strong" })).status
      ).toBe(400);
      expect((await post("/evaluation/stress", { cases: [] })).status).toBe(
        400
      );
      expect((await get("/dataset/hygiene?domain=other")).status).toBe(400);
      const response = await post("/evaluation/stress", {});
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.summary.positiveControls).toBeGreaterThan(0);
      expect(data.summary.faultInjections).toBeGreaterThan(0);
      expect(
        data.regressionCandidates.every(
          (candidate: { autoTraining: boolean }) =>
            candidate.autoTraining === false
        )
      ).toBe(true);
      expect(invokeLLM).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });
});
