import express from "express";
import { createServer } from "node:http";
import { describe, expect, it, vi } from "vitest";
import {
  modelLifecycleEvidence,
  modelLifecycleSchema,
} from "./agent/modelLifecycle";
import { workbenchRouter } from "./agent/http";
import { invokeLLM } from "./_core/llm";
import { trainingSeedPresentation } from "../shared/modelLifecycle";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

describe("observed model lifecycle", () => {
  it("loads actual fixed receipt without inferring processed rows or model gain", async () => {
    const receipt = await modelLifecycleEvidence();
    expect(receipt.source).toBe("adaption-connector-snapshot");
    expect(receipt.inference.trainedModelActive).toBe(false);
    expect(receipt.inference.source).toBe("rules_or_hosted_demo");
    expect(receipt.autoscientist.bestWinRate).toBeNull();
    expect(receipt.weights.status).toBe("not_available");
  });

  it("never presents an awaiting-input or unknown-ready upload as green", async () => {
    const receipt = await modelLifecycleEvidence();
    const awaiting = {
      ...receipt.trainingSeed,
      status: "imported" as const,
      providerStatus: "awaiting_input" as const,
    };
    expect(trainingSeedPresentation(awaiting)).toEqual({
      label: "Uploaded · awaiting input",
      tone: "warn",
    });
    expect(
      trainingSeedPresentation({ ...awaiting, providerStatus: null }).tone
    ).toBe("warn");
    expect(
      trainingSeedPresentation({ ...awaiting, providerStatus: "running" }).tone
    ).toBe("warn");
    expect(
      trainingSeedPresentation({ ...awaiting, providerStatus: "succeeded" })
        .tone
    ).toBe("good");
  });

  it("requires observed effective rows before successful Adaptive Data", async () => {
    const receipt = await modelLifecycleEvidence();
    const completed = {
      ...receipt,
      adaptiveData: {
        ...receipt.adaptiveData,
        status: "succeeded",
        runId: "observed-test-run",
        effectiveRows: null,
      },
    };
    expect(modelLifecycleSchema.safeParse(completed).success).toBe(false);
    expect(
      modelLifecycleSchema.safeParse({
        ...completed,
        adaptiveData: { ...completed.adaptiveData, effectiveRows: 0 },
      }).success
    ).toBe(true);
  });

  it("rejects an untrained engine being relabeled as an active trained checkpoint", async () => {
    const receipt = await modelLifecycleEvidence();
    expect(
      modelLifecycleSchema.safeParse({
        ...receipt,
        inference: {
          ...receipt.inference,
          source: "trained_checkpoint",
          trainedModelActive: true,
        },
      }).success
    ).toBe(false);
    expect(
      modelLifecycleSchema.safeParse({
        ...receipt,
        inference: { ...receipt.inference, trainedModelActive: true },
      }).success
    ).toBe(false);
  });

  it("requires actual import and training identities, not successful-looking labels", async () => {
    const receipt = await modelLifecycleEvidence();
    expect(
      modelLifecycleSchema.safeParse({
        ...receipt,
        trainingSeed: {
          ...receipt.trainingSeed,
          status: "imported",
          datasetId: null,
        },
      }).success
    ).toBe(false);
    expect(
      modelLifecycleSchema.safeParse({
        ...receipt,
        autoscientist: {
          ...receipt.autoscientist,
          status: "succeeded",
          runId: null,
        },
      }).success
    ).toBe(false);
    expect(
      modelLifecycleSchema.safeParse({
        ...receipt,
        weights: { status: "downloaded" },
      }).success
    ).toBe(false);
    expect(
      modelLifecycleSchema.safeParse({
        ...receipt,
        source: "live-training-stream",
      }).success
    ).toBe(false);
    expect(
      modelLifecycleSchema.safeParse({ ...receipt, apiKey: "never-public" })
        .success
    ).toBe(false);
  });

  it("serves a strict no-store snapshot without calling an inference or training service", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/workbench", workbenchRouter);
    const server = createServer(app);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("no listener");
    const base = `http://127.0.0.1:${address.port}/api/workbench/model-lifecycle`;
    try {
      const response = await fetch(base);
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(
        modelLifecycleSchema.safeParse(await response.json()).success
      ).toBe(true);
      expect((await fetch(base + "?model=pretend-trained")).status).toBe(400);
      expect(
        (
          await fetch(base, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}",
          })
        ).status
      ).toBe(404);
      expect(invokeLLM).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>(resolve => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    }
  });
});
