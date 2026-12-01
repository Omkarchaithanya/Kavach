export interface ModelLifecycle {
  schema: "retrace.model-lifecycle.v1";
  observedAt: string;
  source: "adaption-connector-snapshot";
  account: { datasetCount: number; trainingRunCount: number };
  trainingSeed: {
    status: "preparing" | "validated" | "imported" | "blocked";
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
