import { describe, expect, it } from "vitest";
import { triageModelSchema } from "../prompts/kavach";
import { recoveryProposalSchema } from "../prompts/recovery";
import { applicablePolicies, dateOnly, triageComplaint } from "./agent/triage";
import { generateProfile } from "./agent/datasetProfiles";
import type { TriageInput } from "../shared/workbench";

describe("semantic domain profiles", () => {
  it("reproduces complete row bytes and hashes without volatile ledger timestamps", () => {
    for (const domain of ["retrace", "kavach"] as const) {
      const before = generateProfile(domain, 314, 220);
      const after = generateProfile(domain, 314, 220);
      expect(after).toEqual(before);
    }
  });

  it("generates the fixed 20-family, 12/4/4 split target for each domain", () => {
    for (const domain of ["retrace", "kavach"] as const) {
      const result = generateProfile(domain, 20261201);
      expect(result.rows).toHaveLength(2000);
      expect(result.manifest.familyCount).toBe(20);
      expect(result.manifest.counts).toEqual({
        train: 1200,
        validation: 400,
        evaluation: 400,
      });
      expect(
        Object.values(result.manifest.familySplitMap).filter(
          split => split === "train"
        )
      ).toHaveLength(12);
      expect(
        Object.values(result.manifest.familySplitMap).filter(
          split => split === "validation"
        )
      ).toHaveLength(4);
      expect(
        Object.values(result.manifest.familySplitMap).filter(
          split => split === "evaluation"
        )
      ).toHaveLength(4);
      expect(result.manifest.hashes.all).toMatch(/^[a-f0-9]{64}$/);
      expect(result.manifest.hashes.validation).toMatch(/^[a-f0-9]{64}$/);
      expect(result.manifest.hashes.evaluation).toMatch(/^[a-f0-9]{64}$/);
      expect(
        result.rows.every(row => row.metadata.provenance === "synthetic")
      ).toBe(true);
      expect(
        result.rows.every(row => row.metadata.promptSha256.length === 64)
      ).toBe(true);
    }
  }, 30_000);

  it("keeps paired variants in one family split and excludes hidden simulator state", () => {
    const result = generateProfile("retrace", 7, 2000);
    const splitByFamily = new Map<string, Set<string>>();
    for (const row of result.rows) {
      const splits = splitByFamily.get(row.familyId) ?? new Set<string>();
      splits.add(row.split);
      splitByFamily.set(row.familyId, splits);
    }
    expect([...splitByFamily.values()].every(splits => splits.size === 1)).toBe(
      true
    );
    expect(result.rows.some(row => row.metadata.pairId)).toBe(true);
    expect(
      result.rows.some(row => row.metadata.stage === "post_observation")
    ).toBe(true);
    expect(
      result.rows.some(
        row =>
          row.metadata.stage === "approval_gate" &&
          row.metadata.gate === "approval_required"
      )
    ).toBe(true);
    const serialized = JSON.stringify(result.rows);
    expect(serialized).not.toContain('"committed"');
    expect(serialized).not.toContain('"lookupAvailable"');
    expect(serialized).not.toContain('"hiddenCommitted"');
  }, 30_000);

  it("uses real date validation and canonical policy applicability", () => {
    expect(dateOnly("2026-02-28")).toBe(true);
    expect(dateOnly("2026-02-31")).toBe(false);
    expect(dateOnly("2026-2-01")).toBe(false);
    const invalid = {
      complaint:
        "A police officer demanded an urgent transfer to avoid arrest.",
      amount: 100,
      transactionDate: "2026-02-31",
      entity: "commercial_bank" as const,
      authorised: "no" as const,
      bankCommunicationDate: "2026-02-01",
      notificationDate: "2026-02-01",
      language: "English" as const,
    };
    expect(applicablePolicies(invalid)).toEqual([]);
  });

  it("compares KAVACH gold fields to actual deterministic runtime triage", async () => {
    const result = generateProfile("kavach", 19, 2000);
    const selected = result.rows.filter(
      (row, index) =>
        index % 31 === 0 ||
        row.familyId === "kavach-f10-invalid-transaction-date" ||
        row.familyId === "kavach-f19-omitted-categories"
    );
    expect(selected.length).toBeGreaterThan(60);
    for (const row of selected) {
      const inputLine = row.prompt
        .split("\n")
        .find(line => line.startsWith("{"));
      expect(inputLine).toBeTruthy();
      const input = {
        ...(JSON.parse(inputLine!) as Omit<TriageInput, "engine">),
        engine: "deterministic" as const,
      };
      const runtime = await triageComplaint(input);
      const gold = triageModelSchema.parse(JSON.parse(row.completion));
      expect(gold.scamType).toBe(runtime.scamType);
      expect(gold.recommendation).toBe(runtime.proposedRecommendation);
      expect(gold.policyIds).toEqual(
        runtime.policyRefs.map((policy: { id: string }) => policy.id)
      );
      expect(gold.missingEvidence).toEqual(runtime.missingEvidence);
      expect(runtime.externalActionTaken).toBe(false);
      expect(runtime.confidenceStatus).toBe("UNCALIBRATED");
      expect(runtime.recommendation).toBeDefined();
    }
  }, 30_000);

  it("keeps RETRACE recovery gold schema-valid and compiler output proposal-only", () => {
    const result = generateProfile("retrace", 23, 240);
    expect(result.manifest.version).toBe(
      "retrace-kavach-semantic-profiles-v2-active-stages"
    );
    const recoveryRows = result.rows.filter(
      row => row.metadata.task === "recovery_proposal"
    );
    const intentRows = result.rows.filter(
      row => row.metadata.task === "intent_compiler"
    );
    expect(recoveryRows.length).toBeGreaterThan(0);
    expect(intentRows.length).toBeGreaterThan(0);
    for (const row of recoveryRows) {
      expect(
        recoveryProposalSchema.safeParse(JSON.parse(row.completion)).success
      ).toBe(true);
      const publicJson = row.prompt
        .split("PUBLIC_STATE_JSON:\n")[1]
        .split("\n")[0];
      const state = JSON.parse(publicJson);
      expect(state.status).toBe("active");
      expect(state).not.toHaveProperty("approvalCheckpoint");
    }
    for (const row of intentRows) {
      const completion = JSON.parse(row.completion) as {
        status: string;
        draft: unknown;
        question: string | null;
      };
      expect(["draft", "clarify"]).toContain(completion.status);
      expect(Object.keys(completion).sort()).toEqual([
        "draft",
        "question",
        "reason",
        "status",
      ]);
      expect(completion).not.toHaveProperty("approvalGranted");
      expect(completion).not.toHaveProperty("actionTaken");
    }
  });
});
