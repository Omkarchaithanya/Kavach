import { describe, expect, it } from "vitest";
import { generateProfile } from "./agent/datasetProfiles";
import {
  auditDatasetRows,
  canonicalStructuralPrompt,
  structuralPromptFingerprint,
  structuralSignature,
  type DatasetHygieneAudit,
} from "./agent/dataHygiene";
import type { DatasetProfileRow } from "../shared/dataset";

const row = (
  id: string,
  split: DatasetProfileRow["split"],
  prompt: string,
  completion = '{"ok":true}'
): DatasetProfileRow => ({
  id,
  familyId: `${id}-family`,
  split,
  domain: "retrace",
  prompt,
  completion,
  metadata: {
    task: "test",
    stage: "test",
    contractId: "test.v1",
    promptSha256: "0".repeat(64),
    provenance: "synthetic",
  },
});

const publicPrompt = (
  quantity: number,
  evidenceIds = ["evt-a"],
  ledgerIds = evidenceIds,
  effectId = "effect-a"
): string =>
  [
    "PROMPT_VERSION=retrace-recovery-v1-plain",
    `PUBLIC_STATE_JSON:${JSON.stringify({
      sessionId: "public-session",
      version: 2,
      intent: { desks: quantity, chairs: 10, delivery: "north-dock" },
      effects: [
        {
          id: effectId,
          label: "desks",
          quantity,
          status: "CONFIRMED",
          preserved: false,
          evidenceIds,
        },
      ],
      ledger: ledgerIds.map((id, index) => ({
        id,
        sequence: index + 1,
        timestamp: "",
        kind: "authoritative_lookup",
        target: effectId,
        summary: "Confirmed.",
        version: 2,
        evidence: true,
        previousHash: "",
        hash: "",
      })),
      tools: [
        {
          name: "lookup_procurement",
          operation: "VERIFY",
          description: "Read the authoritative outcome.",
          requiresApproval: false,
          idempotent: true,
        },
      ],
    })}`,
  ].join("\n");

const audit = (rows: DatasetProfileRow[]): DatasetHygieneAudit =>
  auditDatasetRows(rows);

describe("data hygiene audit", () => {
  it("does not mutate rows and produces stable hashes/results", () => {
    const rows = [
      row("train-1", "train", "same", '{"ok":true}'),
      row("validation-1", "validation", "heldout", '{"ok":true}'),
    ];
    const before = structuredClone(rows);
    const first = audit(rows);
    const second = audit(rows);
    expect(rows).toEqual(before);
    expect(second).toEqual(first);
    expect(first.sourceDigests.all.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(first.trainingCandidate.candidateDigest.sha256).toMatch(
      /^[a-f0-9]{64}$/
    );
  });

  it("reports exact duplicates and conflicting completions, excluding every conflicting train row", () => {
    const rows = [
      row("train-a", "train", "duplicate", '{"answer":"one"}'),
      row("train-b", "train", "duplicate", '{"answer":"one"}'),
      row("train-c", "train", "conflict", '{"answer":"one"}'),
      row("train-d", "train", "conflict", '{"answer":"two"}'),
      row("validation-a", "validation", "heldout", '{"answer":"one"}'),
      row("evaluation-a", "evaluation", "heldout-2", '{"answer":"one"}'),
    ];
    const result = audit(rows);
    expect(result.exactPrompt.duplicateGroupCount).toBe(2);
    expect(result.exactPrompt.duplicateRows).toBe(2);
    expect(result.conflictingCompletions.exactPromptGroupCount).toBe(1);
    expect(result.conflictingCompletions.rowIds).toEqual([
      "train-c",
      "train-d",
    ]);
    expect(result.trainingCandidate.retainedSourceRowIds).toEqual(["train-a"]);
    expect(result.trainingCandidate.uniqueRemovedCount).toBe(3);
    expect(result.trainingCandidate.reasonCounts.conflicting_completion).toBe(
      2
    );
    expect(
      result.trainingCandidate.reasonCounts.heldout_exact_prompt_overlap
    ).toBe(0);
    expect(result.trainingReadiness).toBe("not_training_ready");
    expect(result.effectiveRowsAfterAdaptiveData).toBeNull();
  });

  it("gives heldout overlap precedence over train duplicate retention", () => {
    const prompt = "same-across-split";
    const rows = [
      row("train-first", "train", prompt),
      row("train-second", "train", prompt),
      row("validation", "validation", prompt),
      row("evaluation", "evaluation", "different"),
    ];
    const result = audit(rows);
    expect(result.crossSplitExactPrompt.groupCount).toBe(1);
    expect(result.crossSplitExactPrompt.trainRowsInGroups).toBe(2);
    expect(result.trainingCandidate.rows).toHaveLength(0);
    expect(
      result.trainingCandidate.decisions.slice(0, 2).map(d => d.primaryReason)
    ).toEqual(["heldout_exact_prompt_overlap", "heldout_exact_prompt_overlap"]);
    expect(result.heldoutOverlapChecks.validation.unchangedSourceBytes).toBe(
      true
    );
  });

  it("canonicalizes only consistent session/event identifiers and preserves effect targets, numeric, and evidence meaning", () => {
    const promptA = publicPrompt(7, ["evt-a", "evt-b"]);
    const promptB = publicPrompt(
      7,
      ["evt-renamed-1", "evt-renamed-2"],
      ["evt-renamed-1", "evt-renamed-2"]
    );
    const promptDifferentQuantity = publicPrompt(8, [
      "evt-renamed-1",
      "evt-renamed-2",
    ]);
    const promptDifferentEvidenceOrder = publicPrompt(
      7,
      ["evt-renamed-2", "evt-renamed-1"],
      ["evt-renamed-1", "evt-renamed-2"]
    );
    const promptDifferentEffectTarget = publicPrompt(
      7,
      ["evt-renamed-1", "evt-renamed-2"],
      ["evt-renamed-1", "evt-renamed-2"],
      "effect-renamed"
    );
    expect(canonicalStructuralPrompt(promptA)).toBe(
      canonicalStructuralPrompt(promptB)
    );
    expect(structuralPromptFingerprint(promptA)).toBe(
      structuralPromptFingerprint(promptB)
    );
    expect(structuralPromptFingerprint(promptA)).not.toBe(
      structuralPromptFingerprint(promptDifferentQuantity)
    );
    expect(structuralPromptFingerprint(promptA)).not.toBe(
      structuralPromptFingerprint(promptDifferentEvidenceOrder)
    );
    expect(structuralPromptFingerprint(promptA)).not.toBe(
      structuralPromptFingerprint(promptDifferentEffectTarget)
    );
    const completionA = JSON.stringify({
      targetEffectId: "effect-a",
      quantity: 7,
      evidenceIds: ["evt-a", "evt-b"],
    });
    const completionB = JSON.stringify({
      targetEffectId: "effect-a",
      quantity: 7,
      evidenceIds: ["evt-renamed-1", "evt-renamed-2"],
    });
    expect(
      structuralSignature({ prompt: promptA, completion: completionA })
    ).toBe(structuralSignature({ prompt: promptB, completion: completionB }));
    expect(
      structuralSignature({ prompt: promptA, completion: completionA })
    ).not.toBe(
      structuralSignature({
        prompt: promptDifferentQuantity,
        completion: completionB,
      })
    );
  });

  it("matches the current frozen generator profiles without treating generated counts as readiness", () => {
    for (const domain of ["retrace", "kavach"] as const) {
      const generated = generateProfile(domain, 20261201, 2000);
      const result = audit(generated.rows);
      expect(result.sourceRows).toBe(2000);
      expect(result.trainingReadiness).toBe("not_training_ready");
      expect(result.exportStatus).toBe("review_required");
      expect(result.effectiveRowsAfterAdaptiveData).toBeNull();
      expect(result.sourceDigests.all.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(result.trainingCandidate.retainedSourceRowIds.length).toBe(
        result.trainingCandidate.rows.length
      );
    }
  }, 60_000);

  it("enforces a bounded row count", () => {
    expect(() => auditDatasetRows([], { maxRows: 0 })).toThrow(/maxRows/);
    const rows = [row("one", "train", "one")];
    expect(() => auditDatasetRows(rows, { maxRows: 0 })).toThrow(/maxRows/);
    expect(() => auditDatasetRows(rows, { maxRows: 0.5 })).toThrow(/maxRows/);
  });
});
