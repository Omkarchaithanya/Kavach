import { afterEach, describe, expect, it, vi } from "vitest";
import { hygieneEvidence } from "./agent/hygieneEvidence";
import { invokeLLM } from "./_core/llm";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("frozen review-only evidence", () => {
  it.each(["retrace", "kavach"] as const)(
    "serves %s counts without training content",
    async domain => {
      const evidence = await hygieneEvidence(domain);
      expect(evidence.frozenSeed).toBe(20261201);
      expect(evidence.manifest.candidateRows).toBe(
        domain === "retrace" ? 961 : 1200
      );
      expect(evidence.audit.trainingCandidate.uniqueRemovedCount).toBe(
        domain === "retrace" ? 239 : 0
      );
      expect(evidence.audit.trainingCandidate).not.toHaveProperty("rows");
      expect(evidence.audit.trainingCandidate).not.toHaveProperty(
        "candidateJsonl"
      );
      expect(evidence.audit.trainingCandidate).not.toHaveProperty("decisions");
      expect(evidence.manifest.effectiveRowsAfterAdaptiveData).toBeNull();
      expect(evidence.manifest.trainingReadiness).toBe("not_training_ready");
      expect(
        evidence.audit.heldoutOverlapChecks.evaluation
          .candidateRowsWithExactPromptOverlap
      ).toBe(0);
    }
  );
});

describe("strict bounded provider attempts", () => {
  it("does not internally retry a transient failure when maxRetries is zero", async () => {
    vi.stubEnv("MANUS_API_URL", "https://api.example");
    vi.stubEnv("MANUS_API_KEY", "test-key");
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("temporary", { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    await expect(
      invokeLLM({
        messages: [{ role: "system", content: "fixture" }],
        maxRetries: 0,
      })
    ).rejects.toThrow("503");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).not.toHaveProperty(
      "maxRetries"
    );
  });
  it("rejects an invalid retry override before network access", async () => {
    vi.stubEnv("MANUS_API_URL", "https://api.example");
    vi.stubEnv("MANUS_API_KEY", "test-key");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(invokeLLM({ messages: [], maxRetries: 5 })).rejects.toThrow(
      "maxRetries"
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
