import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { intentProposalSchema } from "./agent/intent";
import { buildTrainingV4Bundle } from "./agent/trainingBundle";
import { recoveryProposalSchema } from "../prompts/recovery";
import {
  structuralPromptFingerprint,
  structuralSignature,
} from "../shared/dataHygiene";

const sha256 = (value: string): string =>
  createHash("sha256").update(value, "utf8").digest("hex");
let bundle: Awaited<ReturnType<typeof buildTrainingV4Bundle>>;

beforeAll(async () => {
  bundle = await buildTrainingV4Bundle({ rootDir: process.cwd() });
});

describe("original RETRACE v4 training bundle", () => {
  it("keeps the intended authored task mix and honest bounded count", () => {
    expect(bundle.trainRows.length).toBeGreaterThanOrEqual(2000);
    expect(bundle.trainRows.length).toBeLessThanOrEqual(2400);
    expect(bundle.manifest.counts).toMatchObject({
      intent: 1600,
      recovery: 497,
    });
    expect(bundle.rowMetadata).toHaveLength(bundle.trainRows.length);
    expect(new Set(bundle.trainRows.map(row => row.prompt)).size).toBe(
      bundle.trainRows.length
    );
    expect(
      new Set(bundle.rowMetadata.map(row => row.structuralSignature)).size
    ).toBe(bundle.rowMetadata.length);
  });

  it("validates every authored intent completion, preservation field, and status contract", () => {
    const intentRows = bundle.trainRows.filter(
      (_, index) => bundle.rowMetadata[index].task === "intent_compiler"
    );
    const intentMeta = bundle.rowMetadata.filter(
      row => row.task === "intent_compiler"
    );
    expect(intentRows).toHaveLength(1600);
    for (const [index, row] of intentRows.entries()) {
      const parsed = intentProposalSchema.parse(JSON.parse(row.completion));
      const publicJson = row.prompt.split("PUBLIC_INPUT_JSON:\n")[1];
      const input = JSON.parse(publicJson);
      const meta = intentMeta[index];
      expect(meta.preservedChairs).toBe(true);
      expect(meta.preservedDelivery).toBe(true);
      expect(meta.split).toBe("train");
      expect(meta.contractId).toBe("retrace.intent-draft.v1");
      expect(parsed.status).toBe(meta.status);
      if (parsed.status === "draft") {
        expect(parsed.draft?.chairs).toBe(input.currentIntent.chairs);
        expect(parsed.draft?.delivery).toBe(input.currentIntent.delivery);
      } else {
        expect(parsed.draft).toBeNull();
      }
    }
  });

  it("distinguishes unresolved competing requests from explicit corrections", () => {
    const indices = bundle.rowMetadata.flatMap((meta, index) =>
      meta.semanticLabel === "conflicting_quantities" ? [index] : []
    );
    expect(indices).toHaveLength(160);
    for (const index of indices) {
      const row = bundle.trainRows[index];
      const input = JSON.parse(row.prompt.split("PUBLIC_INPUT_JSON:\n")[1]);
      expect(input.text).toContain("Neither takes priority");
      expect(input.text).not.toContain("instead");
      expect(JSON.parse(row.completion).status).toBe("clarify");
    }
  });

  it("validates every selected recovery completion as active runtime gold", () => {
    const recoveryRows = bundle.trainRows.filter(
      (_, index) => bundle.rowMetadata[index].task === "recovery_proposal"
    );
    expect(recoveryRows.length).toBe(497);
    for (const row of recoveryRows) {
      const proposal = recoveryProposalSchema.parse(JSON.parse(row.completion));
      const publicJson = row.prompt
        .split("PUBLIC_STATE_JSON:\n")[1]
        .split("\nReturn only")[0];
      const state = JSON.parse(publicJson);
      expect(state.status).toBe("active");
      expect(proposal.stateVersion).toBe(state.version);
      expect(proposal.targetEffectId).toBe("effect-desks");
      expect(
        (state.effects as Array<{ id: string; preserved: boolean }>).find(
          effect => effect.id === "effect-chairs"
        )?.preserved
      ).toBe(true);
      expect(
        (state.effects as Array<{ id: string; preserved: boolean }>).find(
          effect => effect.id === "effect-delivery"
        )?.preserved
      ).toBe(true);
    }
  });

  it("keeps the frozen original v4 intent holdout out of the flat import", () => {
    const trainPromptFingerprints = new Set(
      bundle.trainRows.map(row => structuralPromptFingerprint(row.prompt))
    );
    const trainSignatures = new Set(
      bundle.trainRows.map(row => structuralSignature(row))
    );
    expect(bundle.intentHeldoutRows).toHaveLength(4);
    for (const heldout of bundle.intentHeldoutRows) {
      expect(
        trainPromptFingerprints.has(structuralPromptFingerprint(heldout.prompt))
      ).toBe(false);
      expect(trainSignatures.has(structuralSignature(heldout))).toBe(false);
      expect(heldout.metadata.frozenBeforeAdaptation).toBe(true);
      expect(heldout.metadata.sentToAdaption).toBe(false);
    }
  });

  it("matches generated artifact line counts and exact byte hashes", async () => {
    const root = "artifacts/training-v4";
    const manifest = JSON.parse(
      await readFile(`${root}/manifest.json`, "utf8")
    );
    for (const file of ["train", "rowMetadata", "intentHeldout"] as const) {
      const text = await readFile(
        `${root}/${manifest.files[file].path}`,
        "utf8"
      );
      expect(sha256(text)).toBe(manifest.files[file].sha256);
      expect(text.split(/\r?\n/).filter(Boolean)).toHaveLength(
        manifest.files[file].rows
      );
    }
    const flat = (await readFile(`${root}/train.jsonl`, "utf8"))
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => JSON.parse(line));
    expect(
      flat.every(
        row => Object.keys(row).sort().join(",") === "completion,prompt"
      )
    ).toBe(true);
  });
});
