import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { evaluate } from "../server/agent/dataset";
import type { Engine } from "../shared/workbench";

const arg = (name: string, fallback: string): string => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
};
const engine = arg("--engine", "deterministic") as Engine;
if (!["deterministic", "plain", "strong"].includes(engine)) throw new Error("--engine must be deterministic, plain, or strong");
const outDir = arg("--out-dir", "artifacts/evaluation");
const summary = await evaluate(engine);
await mkdir(outDir, { recursive: true });
const results = summary.rows.map(row => JSON.stringify(row)).join("\n") + "\n";
await writeFile(join(outDir, "results.jsonl"), results, "utf8");
await writeFile(join(outDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");
const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");
const manifest = {
  evaluator: "retrace-kavach-smoke-v1",
  engine,
  summary: "summary.json",
  results: { path: "results.jsonl", sha256: sha256(results), rows: summary.rows.length },
  note: summary.note,
  independentBenchmark: false,
  trainedModelClaim: false,
};
await writeFile(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ outDir, engine, rows: summary.rows.length, note: summary.note }, null, 2));
