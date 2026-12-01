import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { datasetManifest, generateDataset, hashDatasetJsonl, serializeDatasetJsonl, serializeRecoveryPublicState, triageFixtures, triageMissingEvidence } from "./agent/dataset";
import { triage } from "./agent/triage";
import { triageModelSchema } from "../prompts/kavach";
import type { RecoveryState } from "../shared/workbench";

describe("synthetic dataset artifacts", () => {
  it("is reproducible for the same seed and count", () => {
    expect(generateDataset(11, 96)).toEqual(generateDataset(11, 96));
    expect(generateDataset(11, 96)).not.toEqual(generateDataset(12, 96));
  });

  it("keeps each family in exactly one split before expansion", () => {
    const rows = generateDataset(5, 512);
    const splits = new Map<string, Set<string>>();
    for (const row of rows) {
      const set = splits.get(row.familyId) ?? new Set<string>();
      set.add(row.split);
      splits.set(row.familyId, set);
    }
    expect([...splits.values()].every(set => set.size === 1)).toBe(true);
    expect(new Set(rows.map(row => row.domain))).toEqual(new Set(["retrace", "kavach"]));
  });

  it("does not export private simulator configuration or hidden oracle values", () => {
    const rows = generateDataset(2, 80);
    const text = JSON.stringify(rows);
    expect(text).not.toContain('"committed"');
    expect(text).not.toContain('"lookupAvailable"');
    expect(text).not.toContain('"hiddenCommitted"');
    expect(text).not.toContain('"config"');
    expect(rows.every(row => row.id && row.familyId && row.split && row.domain && row.prompt && row.completion)).toBe(true);
  });

  it("serializes public evidence without simulator-only fields", () => {
    const state: RecoveryState = {
      sessionId: "test-session",
      version: 2,
      intent: { desks: 2, chairs: 4, delivery: "north-dock" },
      originalIntent: { desks: 4, chairs: 4, delivery: "north-dock" },
      effects: [{ id: "effect-1", label: "desks", quantity: 4, status: "UNKNOWN", preserved: true, evidenceIds: ["event-1"] }],
      ledger: [],
      tools: [],
      status: "unknown",
      steps: 1,
      maxSteps: 8,
      approvalRequired: true,
    };
    const serialized = serializeRecoveryPublicState(state);
    expect(serialized).toContain('"schema":"retrace.recovery.public.v1"');
    expect(serialized).toContain('"status":"unknown"');
    expect(serialized).not.toContain('"committed"');
  });

  it("enforces the 2,000-row upper bound and emits split hashes", () => {
    expect(() => generateDataset(1, 2001)).toThrow(/between 0 and 2,000/);
    const rows = generateDataset(1, 12);
    const manifest = datasetManifest(1, rows) as { rows: Record<string, { sha256: string }> };
    expect(Object.values(manifest.rows).every(entry => entry.sha256.length === 64)).toBe(true);
  });

  it("hashes the exact canonical JSONL bytes emitted for every split", () => {
    const rows = generateDataset(42, 200);
    const manifest = datasetManifest(42, rows) as { rows: Record<string, { sha256: string }> };
    for (const split of ["train", "validation", "evaluation"] as const) {
      const splitRows = rows.filter(row => row.split === split);
      const emitted = serializeDatasetJsonl(splitRows);
      const emittedBytesHash = createHash("sha256").update(Buffer.from(emitted, "utf8")).digest("hex");
      expect(emitted.endsWith("\n")).toBe(splitRows.length > 0);
      expect(hashDatasetJsonl(splitRows)).toBe(emittedBytesHash);
      expect(manifest.rows[split].sha256).toBe(emittedBytesHash);
    }
  });

  it("keeps KAVACH completions as raw proposals aligned with deterministic proposals", async () => {
    const rows = generateDataset(0, 20).filter(row => row.domain === "kavach");
    expect(rows).toHaveLength(triageFixtures.length);
    for (const [index, fixture] of triageFixtures.entries()) {
      const completion = triageModelSchema.parse(JSON.parse(rows[index].completion));
      expect(completion.missingEvidence).toEqual(triageMissingEvidence(fixture.input, completion.scamType));
      const runtime = await triage({ ...fixture.input, engine: "deterministic" });
      expect(completion.recommendation).toBe(runtime.proposedRecommendation);
    }
  });
});
