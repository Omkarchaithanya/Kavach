import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { ModelLifecycle } from "../../shared/modelLifecycle";

const operationStatus = z.enum([
  "not_started",
  "awaiting_approval",
  "running",
  "succeeded",
  "failed",
]);
const runId = z.string().min(1).max(255).nullable();
export const modelLifecycleSchema = z
  .object({
    schema: z.literal("retrace.model-lifecycle.v1"),
    observedAt: z.string().datetime({ offset: true }),
    source: z.literal("adaption-connector-snapshot"),
    account: z
      .object({
        datasetCount: z.number().int().nonnegative(),
        trainingRunCount: z.number().int().nonnegative(),
      })
      .strict(),
    trainingSeed: z
      .object({
        status: z.enum(["preparing", "validated", "imported", "blocked"]),
        providerStatus: z
          .enum(["pending", "running", "awaiting_input", "succeeded", "failed"])
          .nullable(),
        rowCount: z.number().int().nonnegative().nullable(),
        datasetId: z.string().uuid().nullable(),
        sha256: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .nullable(),
      })
      .strict(),
    adaptiveData: z
      .object({
        status: operationStatus,
        runId,
        estimatedCredits: z.number().nonnegative().finite().nullable(),
        effectiveRows: z.number().int().nonnegative().nullable(),
      })
      .strict(),
    autoscientist: z
      .object({
        status: operationStatus,
        runId,
        baseModel: z.string().min(1).max(255).nullable(),
        bestWinRate: z.number().finite().min(0).max(1).nullable(),
      })
      .strict(),
    visualize: z.object({ status: z.enum(["not_used", "recorded"]) }).strict(),
    weights: z
      .object({ status: z.enum(["not_available", "downloaded", "verified"]) })
      .strict(),
    inference: z
      .object({
        source: z.enum(["rules_or_hosted_demo", "trained_checkpoint"]),
        trainedModelActive: z.boolean(),
        hostedModel: z.string().min(1).max(255),
      })
      .strict(),
    nextAction: z.string().min(1).max(1000),
  })
  .strict()
  .superRefine((receipt, context) => {
    const reject = (message: string) =>
      context.addIssue({ code: "custom", message });
    if (
      receipt.trainingSeed.status === "imported" &&
      (!receipt.trainingSeed.datasetId ||
        !receipt.trainingSeed.rowCount ||
        !receipt.trainingSeed.sha256 ||
        receipt.account.datasetCount < 1)
    ) {
      reject(
        "Imported seed requires dataset identity, row count, source hash and account evidence."
      );
    }
    for (const operation of [receipt.adaptiveData, receipt.autoscientist]) {
      if (
        ["running", "succeeded", "failed"].includes(operation.status) &&
        !operation.runId
      ) {
        reject(
          "An observed processing/training operation requires its real run identity."
        );
      }
    }
    if (
      receipt.adaptiveData.status === "succeeded" &&
      receipt.adaptiveData.effectiveRows === null
    ) {
      reject(
        "Successful Adaptive Data requires an observed effective row count."
      );
    }
    if (
      receipt.autoscientist.status === "succeeded" &&
      (receipt.account.trainingRunCount < 1 || !receipt.autoscientist.baseModel)
    ) {
      reject(
        "Successful training requires account run evidence and a base model."
      );
    }
    if (
      receipt.autoscientist.status !== "succeeded" &&
      receipt.weights.status !== "not_available"
    ) {
      reject("Weights cannot be available before a successful training run.");
    }
    if (
      receipt.inference.trainedModelActive !==
      (receipt.inference.source === "trained_checkpoint")
    ) {
      reject("Inference source must agree with trained-checkpoint activation.");
    }
    if (
      receipt.inference.trainedModelActive &&
      (receipt.autoscientist.status !== "succeeded" ||
        receipt.weights.status !== "verified")
    ) {
      reject(
        "Active custom inference requires successful training and verified weights."
      );
    }
  });

/** Fixed local receipt only. Never accepts a caller-supplied path or launches operations. */
export async function modelLifecycleEvidence(): Promise<ModelLifecycle> {
  const bytes = await fs.readFile(
    path.join(process.cwd(), "artifacts", "adaption", "model-lifecycle.json"),
    "utf8"
  );
  if (Buffer.byteLength(bytes) > 32_768)
    throw new Error("Lifecycle receipt is oversized");
  return modelLifecycleSchema.parse(JSON.parse(bytes));
}
