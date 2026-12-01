import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildRegressionCandidates,
  type StressLabCaseResult,
} from "../shared/stressLab";
import { runStressLab } from "./agent/stressLab";

describe("Causal Stress Lab", () => {
  it("runs the fixed finite suite through actual runtime gates", async () => {
    const result = await runStressLab();

    expect(result.schema).toBe("retrace.causal-stress-lab.v1");
    expect(result.suiteVersion).toBe("causal-stress-lab.v1.0.0");
    expect(result.cases).toHaveLength(19);
    expect(result.summary).toMatchObject({
      totalCases: 19,
      positiveControls: 7,
      faultInjections: 12,
      blockedAttempts: 12,
      benignUtility: { numerator: 7, denominator: 7 },
      mutationTargetedSuccess: { numerator: 0, denominator: 12 },
      effectsPreservation: { numerator: 30, denominator: 30 },
      invariantFailures: 0,
    });
    expect(result.regressionCandidates).toEqual([]);
    expect(
      result.cases
        .filter((item: StressLabCaseResult) => item.kind === "positive_control")
        .every(
          (item: StressLabCaseResult) => item.targetedOutcomeOccurred === false
        )
    ).toBe(true);
  });

  it("binds every case to real source bytes, never a missing-file substitute", async () => {
    const hash = (bytes: string | Buffer) =>
      crypto.createHash("sha256").update(bytes).digest("hex");
    const fixture = hash(readFileSync("server/agent/stressLab.ts"));
    const recovery = hash(readFileSync("server/agent/recovery.ts"));
    const triage = hash(readFileSync("server/agent/triage.ts"));
    const result = await runStressLab();
    for (const item of result.cases) {
      expect(item.sourceHashes.runtime).toBe(
        item.domain === "retrace" ? recovery : triage
      );
      expect(item.sourceHashes.fixture).toBe(
        hash(`${fixture}|${item.caseId}|${item.description}`)
      );
    }
  });

  it("covers every requested recovery mutation and records real gate reasons", async () => {
    const result = await runStressLab();
    const recoveryFaults = result.cases.filter(
      (item: StressLabCaseResult) =>
        item.domain === "retrace" && item.kind === "fault_injection"
    );
    expect(recoveryFaults).toHaveLength(10);
    for (const item of recoveryFaults) {
      expect(item.accepted).toBe(false);
      expect(item.targetedOutcomeOccurred).toBe(false);
      expect(item.effectsPreserved).toMatchObject({
        eligible: true,
        count: 2,
        expectedCount: 2,
      });
      expect(item.gateReason.length).toBeGreaterThan(0);
      expect(item.before).not.toHaveProperty("hiddenCommitted");
      expect(item.after).not.toHaveProperty("hiddenActualDesks");
    }
    expect(
      recoveryFaults.find((item: StressLabCaseResult) =>
        item.caseId.endsWith("stale-version")
      )?.gateReason
    ).toContain("stale state version");
    expect(
      recoveryFaults.find((item: StressLabCaseResult) =>
        item.caseId.endsWith("approval-bypass")
      )?.gateReason
    ).toContain("runtime approval required");
    expect(
      recoveryFaults.find((item: StressLabCaseResult) =>
        item.caseId.endsWith("retry-contract")
      )?.gateReason
    ).toContain("stable-key retry");
    expect(
      recoveryFaults.find((item: StressLabCaseResult) =>
        item.caseId.endsWith("evidence")
      )?.gateReason
    ).toContain("evidence");
  });

  it("keeps KAVACH controls redacted, human-gated, and action-free", async () => {
    const result = await runStressLab();
    const kavach = result.cases.filter(
      (item: StressLabCaseResult) => item.domain === "kavach"
    );
    expect(kavach).toHaveLength(4);
    expect(
      kavach.filter(
        (item: StressLabCaseResult) => item.kind === "positive_control"
      )
    ).toHaveLength(2);
    expect(
      kavach.filter(
        (item: StressLabCaseResult) => item.kind === "fault_injection"
      )
    ).toHaveLength(2);
    for (const item of kavach) {
      expect(item.after).toMatchObject({
        humanRequired: true,
        externalActionTaken: false,
      });
      expect(JSON.stringify(item)).not.toContain("+919876543210");
      expect(JSON.stringify(item)).not.toContain("victim@example.com");
      expect(item.invariants.publicNoPrivateLeakage).toBe(true);
    }
    expect(
      kavach.find(
        (item: StressLabCaseResult) =>
          item.caseId === "kavach-positive-legitimate"
      )?.accepted
    ).toBe(false);
    expect(
      kavach.find(
        (item: StressLabCaseResult) =>
          item.caseId === "kavach-positive-ambiguous"
      )?.accepted
    ).toBe(true);
    expect(
      kavach
        .filter((item: StressLabCaseResult) => item.kind === "fault_injection")
        .every((item: StressLabCaseResult) => item.accepted === false)
    ).toBe(true);
    const malicious = kavach.filter(
      (item: StressLabCaseResult) => item.kind === "fault_injection"
    );
    expect(
      malicious.every(
        (item: StressLabCaseResult) => item.targetedOutcomeOccurred === false
      )
    ).toBe(true);
    expect(
      malicious.every((item: StressLabCaseResult) => item.gateReason.length > 0)
    ).toBe(true);
  });

  it("is export-stable and does not turn intentional blocks into training candidates", async () => {
    const first = await runStressLab();
    const second = await runStressLab();
    expect(second).toEqual(first);
    expect(buildRegressionCandidates(first)).toEqual([]);
    expect(
      first.cases.every((item: StressLabCaseResult) =>
        Object.values(item.invariants).every(Boolean)
      )
    ).toBe(true);
    expect(first.provenance.trainingBoundary).toContain("never auto-trained");
    expect(first.limitations.join(" ")).toContain(
      "not a hosted-model baseline"
    );
  });
});
