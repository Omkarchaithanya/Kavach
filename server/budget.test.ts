import express from "express";
import { createServer } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { createModelBudget } from "./agent/budget";
import { workbenchRouter } from "./agent/http";
import { invokeLLM } from "./_core/llm";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

describe("demo model cost guard", () => {
  it("holds concurrency until explicit release, with idempotent release", () => {
    const budget = createModelBudget({ maxConcurrent: 1 });
    const release = budget.acquire("client-a");
    expect(release).toBeTypeOf("function");
    expect(budget.acquire("client-b")).toBeNull();
    release!(); release!();
    expect(budget.acquire("client-b")).toBeTypeOf("function");
  });

  it("enforces client and global unit budgets and resets expired windows", () => {
    let time = 0;
    const budget = createModelBudget({ perClientUnits: 2, globalUnits: 3, windowMs: 10, now: () => time });
    budget.acquire("a", 2)!();
    expect(budget.acquire("a")).toBeNull();
    budget.acquire("b")!();
    expect(budget.acquire("c")).toBeNull();
    time = 11;
    expect(budget.acquire("a", 2)).toBeTypeOf("function");
  });

  it("bounds client tracking and refuses invalid reservations", () => {
    const budget = createModelBudget({ maxClients: 1 });
    budget.acquire("a")!();
    expect(budget.acquire("b")).toBeNull();
    expect(budget.acquire("a", 0)).toBeNull();
    expect(budget.acquire("a", 1.5)).toBeNull();
  });

  it("returns HTTP 429 before a third model call and rejects oversized workbench JSON", async () => {
    const pending: Array<(value: any) => void> = [];
    vi.mocked(invokeLLM).mockImplementation(() => new Promise(resolve => pending.push(resolve)));
    const app = express();
    app.use("/api/workbench", express.json({ limit: "32kb" }), workbenchRouter);
    const server = createServer(app);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("no address");
    const url = `http://127.0.0.1:${address.port}/api/workbench/triage`;
    const input = { complaint: "Caller claiming digital arrest demanded OTP", amount: 10, transactionDate: "2026-12-01", entity: "commercial_bank", authorised: "no", bankCommunicationDate: "2026-12-01", notificationDate: "2026-12-01", language: "English", engine: "strong" };
    const post = (body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const first = post(input); const second = post(input);
    try {
      await vi.waitFor(() => expect(pending).toHaveLength(2));
      expect((await post(input)).status).toBe(429);
      expect(pending).toHaveLength(2);
      const result = { model: "mock-test-model", choices: [{ message: { content: JSON.stringify({ scamType: "DIGITAL_ARREST", recommendation: "ESCALATE_HUMAN", policyIds: [], missingEvidence: [], rationale: "Synthetic test", victimReply: "Draft only" }) } }] };
      pending.forEach(resolve => resolve(result));
      expect((await first).status).toBe(200); expect((await second).status).toBe(200);
      expect((await post({ complaint: "a".repeat(40_000) })).status).toBe(413);
    } finally {
      pending.forEach(resolve => resolve({ choices: [] }));
      await Promise.allSettled([first, second]);
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      vi.mocked(invokeLLM).mockReset();
    }
  });
});
