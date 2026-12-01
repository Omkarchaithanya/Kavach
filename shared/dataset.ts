import type { DatasetRow } from "./workbench";

export type DatasetProfileDomain = DatasetRow["domain"];
export type DatasetSplit = DatasetRow["split"];

export interface DatasetProfileRowMetadata {
  task: string;
  stage: string;
  contractId: string;
  promptSha256: string;
  publicStateSha256?: string;
  pairId?: string;
  gate?: "approval_required" | "none";
  provenance: "synthetic";
}

export type DatasetProfileRow = DatasetRow & {
  metadata: DatasetProfileRowMetadata;
};

export interface DatasetProfileManifest {
  schema: "retrace.dataset-profile-manifest.v1";
  version: string;
  domain: DatasetProfileDomain;
  seed: number;
  rowCount: number;
  familyCount: number;
  counts: Record<DatasetSplit, number>;
  familySplitMap: Record<string, DatasetSplit>;
  hashes: {
    all: string;
    train: string;
    validation: string;
    evaluation: string;
  };
  taskCounts: Record<string, number>;
  stageCounts: Record<string, number>;
  exactDuplicatePrompts: number;
  nearDuplicateScreening: {
    method: string;
    flagged: number;
    note: string;
  };
  effectiveRowsAfterAdaptiveData: null;
  trainingReadiness: "generated-count-only" | "blocked";
  warnings: string[];
}

export interface DatasetProfileResult {
  rows: DatasetProfileRow[];
  manifest: DatasetProfileManifest;
}
