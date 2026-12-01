import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  auditDatasetRows,
  digestText,
  type DatasetHygieneAudit,
} from "../server/agent/dataHygiene";
import type { DatasetProfileRow } from "../shared/dataset";
import type { DatasetSplit } from "../shared/dataset";

type Domain = "retrace" | "kavach";
const DOMAINS: Domain[] = ["retrace", "kavach"];
const SPLITS: DatasetSplit[] = ["train", "validation", "evaluation"];

const arg = (name: string, fallback: string): string => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1]
    ? process.argv[index + 1]
    : fallback;
};

const domainArg = arg("--domain", "all");
const inputDir = arg("--input-dir", "artifacts/challenge-data");
const outputDir = arg("--out-dir", "artifacts/data-hygiene");
const maxRows = Number(arg("--max-rows", "10000"));

if (domainArg !== "all" && !DOMAINS.includes(domainArg as Domain))
  throw new Error("--domain must be retrace, kavach, or all");
if (!Number.isInteger(maxRows) || maxRows <= 0)
  throw new Error("--max-rows must be a positive integer");

const parseJsonl = (text: string, path: string): DatasetProfileRow[] => {
  const rows: DatasetProfileRow[] = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      throw new Error(
        `${path}:${index + 1} is not valid JSON: ${String(error)}`
      );
    }
    if (!parsed || typeof parsed !== "object")
      throw new Error(`${path}:${index + 1} must be a JSON object`);
    rows.push(parsed as DatasetProfileRow);
  }
  return rows;
};

const sourceFileDigest = (text: string, rows: number) => digestText(text, rows);

const auditDomain = async (
  domain: Domain
): Promise<Record<string, unknown>> => {
  const sourceTexts = new Map<DatasetSplit, string>();
  const sourceRows = new Map<DatasetSplit, DatasetProfileRow[]>();
  for (const split of SPLITS) {
    const path = join(inputDir, domain, `${split}.jsonl`);
    const text = await readFile(path, "utf8");
    const rows = parseJsonl(text, path);
    for (const row of rows) {
      if (row.domain !== domain)
        throw new Error(
          `${path} contains row ${row.id} with domain ${row.domain}`
        );
      if (row.split !== split)
        throw new Error(
          `${path} contains row ${row.id} with split ${row.split}`
        );
    }
    sourceTexts.set(split, text);
    sourceRows.set(split, rows);
  }
  const rows = SPLITS.flatMap(split => sourceRows.get(split) ?? []);
  const audit = auditDatasetRows(rows, { maxRows });
  const sourceDigests = {
    train: sourceFileDigest(
      sourceTexts.get("train")!,
      sourceRows.get("train")!.length
    ),
    validation: sourceFileDigest(
      sourceTexts.get("validation")!,
      sourceRows.get("validation")!.length
    ),
    evaluation: sourceFileDigest(
      sourceTexts.get("evaluation")!,
      sourceRows.get("evaluation")!.length
    ),
    all: sourceFileDigest(
      SPLITS.map(split => sourceTexts.get(split)!).join(""),
      rows.length
    ),
  };
  const report: DatasetHygieneAudit & {
    domain: Domain;
    sourceFiles: Record<DatasetSplit, string>;
    candidateFile: string;
  } = {
    ...audit,
    domain,
    sourceDigests,
    heldoutOverlapChecks: {
      validation: {
        ...audit.heldoutOverlapChecks.validation,
        sourceDigest: sourceDigests.validation,
      },
      evaluation: {
        ...audit.heldoutOverlapChecks.evaluation,
        sourceDigest: sourceDigests.evaluation,
      },
    },
    sourceFiles: Object.fromEntries(
      SPLITS.map(split => [split, `${domain}/${split}.jsonl`])
    ) as Record<DatasetSplit, string>,
    candidateFile: `${domain}/train.candidate.jsonl`,
  };
  const domainDir = join(outputDir, domain);
  await mkdir(domainDir, { recursive: true });
  await writeFile(
    join(domainDir, "train.candidate.jsonl"),
    audit.trainingCandidate.candidateJsonl,
    "utf8"
  );
  await writeFile(
    join(domainDir, "audit.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8"
  );
  const manifest = {
    schema: "retrace.data-hygiene-export-manifest.v1",
    domain,
    auditFile: `${domain}/audit.json`,
    candidateFile: `${domain}/train.candidate.jsonl`,
    candidateRows: audit.trainingCandidate.rows.length,
    candidateSha256: audit.trainingCandidate.candidateDigest.sha256,
    sourceDigests,
    exportStatus: audit.exportStatus,
    trainingReadiness: audit.trainingReadiness,
    effectiveRowsAfterAdaptiveData: null,
    humanSemanticLabelReview: "pending",
    note: "Review-only candidate derived from ORIGINAL TRAIN rows; validation/evaluation source bytes are frozen and untouched.",
  };
  await writeFile(
    join(domainDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );
  return {
    domain,
    sourceRows: audit.sourceRows,
    sourceCounts: audit.sourceCounts,
    exactPromptDuplicateRows: audit.exactPrompt.duplicateRows,
    structuralPromptDuplicateRows: audit.structuralPrompt.duplicateRows,
    crossSplitExactPromptGroups: audit.crossSplitExactPrompt.groupCount,
    crossSplitExactPromptTrainRows:
      audit.crossSplitExactPrompt.trainRowsInGroups,
    candidateRows: audit.trainingCandidate.rows.length,
    uniqueRemovedRows: audit.trainingCandidate.uniqueRemovedCount,
    candidateSha256: audit.trainingCandidate.candidateDigest.sha256,
    trainingReadiness: audit.trainingReadiness,
  };
};

const domains = domainArg === "all" ? DOMAINS : [domainArg as Domain];
const summaries: Record<string, unknown>[] = [];
for (const domain of domains) summaries.push(await auditDomain(domain));
await mkdir(outputDir, { recursive: true });
await writeFile(
  join(outputDir, "summary.json"),
  `${JSON.stringify(
    {
      schema: "retrace.data-hygiene-summary.v1",
      outputDir,
      domains: summaries,
      exportStatus: "review_required",
      trainingReadiness: "not_training_ready",
      effectiveRowsAfterAdaptiveData: null,
      humanSemanticLabelReview: "pending",
    },
    null,
    2
  )}\n`,
  "utf8"
);
for (const summary of summaries) console.log(JSON.stringify(summary));
