import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { generateProfile } from "../server/agent/datasetProfiles";
import type { DatasetProfileRow } from "../shared/dataset";

const arg = (name: string, fallback: string): string => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1]
    ? process.argv[index + 1]
    : fallback;
};

const domain = arg("--domain", "all");
const seed = Number(arg("--seed", "20261201"));
const count = Number(arg("--count", "2000"));
const outDir = arg("--out-dir", "artifacts/challenge-data");
if (!Number.isInteger(seed) || !Number.isFinite(seed))
  throw new Error("--seed must be an integer");
if (!Number.isInteger(count) || count < 0 || count > 2000)
  throw new Error("--count must be an integer between 0 and 2,000");
if (!["all", "retrace", "kavach"].includes(domain))
  throw new Error("--domain must be retrace, kavach, or all");

const sha256 = async (content: string): Promise<string> => {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(content, "utf8").digest("hex");
};
const jsonl = (rows: DatasetProfileRow[]): string =>
  rows.map(row => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");
const sftJsonl = (rows: DatasetProfileRow[]): string =>
  rows
    .map(row =>
      JSON.stringify({ prompt: row.prompt, completion: row.completion })
    )
    .join("\n") + (rows.length ? "\n" : "");

const domains =
  domain === "all"
    ? (["retrace", "kavach"] as const)
    : ([domain as "retrace" | "kavach"] as const);
for (const currentDomain of domains) {
  const result = generateProfile(currentDomain, seed, count);
  const domainDir = join(outDir, currentDomain);
  const sftDir = join(domainDir, "sft");
  await mkdir(sftDir, { recursive: true });
  const splitFiles: Record<
    string,
    { path: string; rows: number; sha256: string }
  > = {};
  for (const split of ["train", "validation", "evaluation"] as const) {
    const content = jsonl(result.rows.filter(row => row.split === split));
    const path = join(domainDir, `${split}.jsonl`);
    await writeFile(path, content, "utf8");
    splitFiles[split] = {
      path: `${currentDomain}/${split}.jsonl`,
      rows: result.rows.filter(row => row.split === split).length,
      sha256: await sha256(content),
    };
    const sftPartition = sftJsonl(
      result.rows.filter(row => row.split === split)
    );
    await writeFile(join(sftDir, `${split}.jsonl`), sftPartition, "utf8");
  }
  const sftContent = sftJsonl(result.rows);
  const sftPath = join(sftDir, "rows.jsonl");
  await writeFile(sftPath, sftContent, "utf8");
  const manifest = {
    ...result.manifest,
    files: splitFiles,
    sftExport: {
      path: `${currentDomain}/sft/rows.jsonl`,
      rows: result.rows.length,
      sha256: await sha256(sftContent),
      fields: ["prompt", "completion"],
      note: "Combined audit export, NEVER a training import. Use sft/train.jsonl only for Adaptive Data; keep sft/validation.jsonl and sft/evaluation.jsonl held out. Generated count is not effective count or training evidence.",
    },
  };
  await writeFile(
    join(domainDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );
  console.log(
    JSON.stringify(
      {
        domain: currentDomain,
        outDir: domainDir,
        rows: result.rows.length,
        counts: result.manifest.counts,
        trainingReadiness: result.manifest.trainingReadiness,
      },
      null,
      2
    )
  );
}
