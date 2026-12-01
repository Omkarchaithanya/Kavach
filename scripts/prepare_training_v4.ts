import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  buildTrainingV4Bundle,
  v4Defaults,
} from "../server/agent/trainingBundle";

const arg = (name: string, fallback: string): string => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1]
    ? process.argv[index + 1]
    : fallback;
};
const numberArg = (name: string, fallback: number): number => {
  const value = Number(arg(name, String(fallback)));
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  return value;
};

const outDir = arg("--out-dir", "artifacts/training-v4");
const result = await buildTrainingV4Bundle({
  seed: numberArg("--seed", v4Defaults.seed),
  intentPerFamily: numberArg("--intent-per-family", v4Defaults.intentPerFamily),
  recoveryRows: numberArg("--recovery-rows", v4Defaults.recoveryRows),
  rootDir: process.cwd(),
});
await mkdir(outDir, { recursive: true });
const jsonl = (rows: readonly unknown[]): string =>
  rows.map(row => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");
await writeFile(
  path.join(outDir, "train.jsonl"),
  jsonl(result.trainRows),
  "utf8"
);
await writeFile(
  path.join(outDir, "rowmetadata.jsonl"),
  jsonl(result.rowMetadata),
  "utf8"
);
await writeFile(
  path.join(outDir, "intent-heldout.jsonl"),
  jsonl(result.intentHeldoutRows),
  "utf8"
);
await writeFile(
  path.join(outDir, "audit.json"),
  `${JSON.stringify(result.audit, null, 2)}\n`,
  "utf8"
);
await writeFile(
  path.join(outDir, "manifest.json"),
  `${JSON.stringify(result.manifest, null, 2)}\n`,
  "utf8"
);
console.log(
  JSON.stringify(
    {
      outDir,
      counts: result.manifest.counts,
      hashes: result.manifest.hashes,
      status: result.manifest.status,
    },
    null,
    2
  )
);
