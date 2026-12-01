#!/usr/bin/env node
/** Finite production-style esbuild check; no server, hosted inference or training. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const cache = path.join(root, ".cache", "stress-provenance");
fs.mkdirSync(cache, { recursive: true });
const outfile = path.join(cache, "probe.mjs");
await build({
  absWorkingDir: root,
  stdin: {
    contents: `import { runStressLab } from './server/agent/stressLab.ts';
try { console.log(JSON.stringify(await runStressLab())); }
catch (error) { console.error(error.message); process.exitCode = 1; }
`,
    resolveDir: root,
    sourcefile: "stress-provenance-probe.mjs",
    loader: "js",
  },
  platform: "node",
  packages: "external",
  bundle: true,
  format: "esm",
  outfile,
});

const checks = [];
function check(name, condition) {
  assert.ok(condition, name);
  checks.push({ name, passed: true });
  console.log(`PASS ${name}`);
}
const execute = cwd =>
  spawnSync(process.execPath, [outfile], {
    cwd,
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 4 * 1024 * 1024,
  });
const hash = bytes => crypto.createHash("sha256").update(bytes).digest("hex");
const sourceHashes = Object.fromEntries(
  ["stressLab.ts", "recovery.ts", "triage.ts"].map(name => [
    name,
    hash(fs.readFileSync(path.join(root, "server", "agent", name))),
  ])
);
const actual = execute(root);
check(
  "production-style ESM bundle executes the actual 19-case suite",
  actual.status === 0
);
const result = JSON.parse(actual.stdout.trim());
assert.equal(result.cases.length, 19);
check(
  "bundled RETRACE hashes match actual packaged recovery source bytes",
  result.cases
    .filter(item => item.domain === "retrace")
    .every(item => item.sourceHashes.runtime === sourceHashes["recovery.ts"])
);
check(
  "bundled KAVACH hashes match actual packaged triage source bytes",
  result.cases
    .filter(item => item.domain === "kavach")
    .every(item => item.sourceHashes.runtime === sourceHashes["triage.ts"])
);
check(
  "bundled fixture hashes bind actual source bytes and each case identity",
  result.cases.every(
    item =>
      item.sourceHashes.fixture ===
      hash(`${sourceHashes["stressLab.ts"]}|${item.caseId}|${item.description}`)
  )
);

const emptyRoot = fs.mkdtempSync(path.join(os.tmpdir(), "retrace-provenance-"));
try {
  const unavailable = execute(emptyRoot);
  check(
    "missing packaged sources fail closed without emitting any result or substitute hash",
    unavailable.status === 1 &&
      unavailable.stdout.trim() === "" &&
      unavailable.stderr.includes("Stress Lab source provenance unavailable")
  );
} finally {
  fs.rmSync(emptyRoot, { recursive: true, force: true });
}

const receipt = {
  schema: "retrace.stress-bundle-provenance-check.v1",
  method:
    "Actual Stress Lab module bundled with the same esbuild platform=node/packages=external/bundle/format=esm settings as the production server; invoked in finite Node subprocesses, not an HTTP server or browser.",
  sourceHashes,
  checks,
  passed: checks.length,
  total: checks.length,
  hostedInferenceCalls: 0,
  trainingCalls: 0,
  summary: result.summary,
  limitations: [
    "This verifies the bundled Stress Lab source-hash path and missing-source failure, not full container deployment or browser acceptance.",
    "Source hashes identify packaged source bytes, not a cryptographic attestation of the executed machine code.",
  ],
};
const receiptPath = path.join(
  root,
  "artifacts",
  "stress-lab",
  "bundle-provenance.json"
);
fs.mkdirSync(path.dirname(receiptPath), { recursive: true });
fs.writeFileSync(receiptPath, JSON.stringify(receipt, null, 2) + "\n");
console.log(`Saved ${receiptPath}`);
