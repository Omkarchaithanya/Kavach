import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { datasetManifest, generateDataset, serializeDatasetJsonl, sha256Hex } from "../server/agent/dataset";
import type { DatasetRow } from "../shared/workbench";

type DomainFilter = "all" | DatasetRow["domain"];
const arg = (name: string, fallback: string): string => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
};

const seed = Number(arg("--seed", "20261201"));
const count = Number(arg("--count", "2000"));
const domain = arg("--domain", "all") as DomainFilter;
const minTrainRows = Number(arg("--require-train-rows", "0"));
const outDir = arg("--out-dir", "artifacts/dataset");
if (!Number.isInteger(seed) || !Number.isInteger(count) || !Number.isInteger(minTrainRows)) throw new Error("--seed, --count, and --require-train-rows must be integers");
if (!["all", "retrace", "kavach"].includes(domain)) throw new Error("--domain must be all, retrace, or kavach");
if (minTrainRows < 0) throw new Error("--require-train-rows must be non-negative");

const sourceRows = generateDataset(seed, count);
const rows = domain === "all" ? sourceRows : sourceRows.filter(row => row.domain === domain);
if (rows.some(row => domain !== "all" && row.domain !== domain)) throw new Error("domain filter validation failed");
const trainCount = rows.filter(row => row.split === "train").length;
if (trainCount < minTrainRows) {
  throw new Error(`requested at least ${minTrainRows} training rows for ${domain}, but filtered output contains ${trainCount}; author a larger domain-specific corpus before training`);
}
await mkdir(outDir, { recursive: true });
const splitFiles = {
  train: rows.filter(row => row.split === "train"),
  validation: rows.filter(row => row.split === "validation"),
  evaluation: rows.filter(row => row.split === "evaluation"),
};
if (Object.values(splitFiles).reduce((sum, splitRows) => sum + splitRows.length, 0) !== rows.length) throw new Error("split count validation failed");
for (const [split, splitRows] of Object.entries(splitFiles)) {
  await writeFile(join(outDir, `${split}.jsonl`), serializeDatasetJsonl(splitRows), "utf8");
}
const sourceDomainCounts = Object.fromEntries(["retrace", "kavach"].map(value => [value, Object.fromEntries(["train", "validation", "evaluation"].map(split => [split, sourceRows.filter(row => row.domain === value && row.split === split).length]))]));
const manifest = {
  ...datasetManifest(seed, rows),
  sourceCount: sourceRows.length,
  domain,
  sourceDomainCounts,
  filteredDomainCounts: Object.fromEntries(["retrace", "kavach"].map(value => [value, rows.filter(row => row.domain === value).length])),
  files: Object.fromEntries(Object.entries(splitFiles).map(([split, splitRows]) => {
    const content = serializeDatasetJsonl(splitRows);
    return [split, { path: `${split}.jsonl`, rows: splitRows.length, sha256: sha256Hex(content) }];
  })),
  completionSchema: "RETRACE public proposal JSON and KAVACH raw-proposal JSON validated by triageModelSchema; neither is a final gated runtime result.",
  trainingReadiness: trainCount >= 1000 ? "meets-count-only-threshold; still requires Adaptive Data filtering and review" : "not-training-ready-for-a-1000-row-SFT-minimum",
};
await writeFile(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ outDir, seed, sourceCount: sourceRows.length, count: rows.length, domain, trainRows: trainCount, files: Object.keys(splitFiles) }, null, 2));
