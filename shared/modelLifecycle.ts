export interface ModelLifecycle {
  schema: "retrace.model-lifecycle.v1";
  observedAt: string;
  source: "adaption-connector-snapshot";
  account: { datasetCount: number; trainingRunCount: number };
  trainingSeed: {
    status: "preparing" | "validated" | "imported" | "blocked";
    providerStatus:
      | "pending"
      | "running"
      | "awaiting_input"
      | "succeeded"
      | "failed"
      | null;
    rowCount: number | null;
    datasetId: string | null;
    sha256: string | null;
  };
  adaptiveData: {
    status:
      | "not_started"
      | "awaiting_approval"
      | "running"
      | "succeeded"
      | "failed";
    runId: string | null;
    estimatedCredits: number | null;
    effectiveRows: number | null;
  };
  autoscientist: {
    status:
      | "not_started"
      | "awaiting_approval"
      | "running"
      | "succeeded"
      | "failed";
    runId: string | null;
    baseModel: string | null;
    bestWinRate: number | null;
  };
  visualize: { status: "not_used" | "recorded" };
  weights: { status: "not_available" | "downloaded" | "verified" };
  inference: {
    source: "rules_or_hosted_demo" | "trained_checkpoint";
    trainedModelActive: boolean;
    hostedModel: string;
  };
  nextAction: string;
}

/** An upload fact alone never implies provider readiness. Shared by both views. */
export function trainingSeedPresentation(
  seed: Pick<ModelLifecycle["trainingSeed"], "status" | "providerStatus">
): { label: string; tone: "good" | "warn" | "bad" } {
  if (seed.status === "blocked" || seed.providerStatus === "failed")
    return { label: "Upload blocked or failed", tone: "bad" };
  if (seed.status === "imported") {
    if (seed.providerStatus === "succeeded")
      return { label: "Uploaded · provider ready", tone: "good" };
    if (seed.providerStatus === "awaiting_input")
      return { label: "Uploaded · awaiting input", tone: "warn" };
    if (seed.providerStatus === "running")
      return { label: "Uploaded · processing", tone: "warn" };
    return { label: "Uploaded · readiness unconfirmed", tone: "warn" };
  }
  return {
    label: seed.status === "validated" ? "Locally validated" : "Preparing",
    tone: "warn",
  };
}
