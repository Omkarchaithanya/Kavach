import { createHash } from "node:crypto";
import type { DatasetProfileRow } from "./dataset";
import type { DatasetSplit } from "./dataset";

export const DATA_HYGIENE_SCHEMA = "retrace.data-hygiene-audit.v1" as const;
export const DEFAULT_MAX_ROWS = 10_000;
export const REVIEW_REQUIRED = "review_required" as const;
export const TRAINING_NOT_READY = "not_training_ready" as const;

export type AuditSplit = DatasetSplit;
export type FingerprintKind =
  | "exactPrompt"
  | "structuralPrompt"
  | "structuralSignature";

export interface RowFingerprint {
  rowId: string;
  split: AuditSplit;
  exactPrompt: string;
  structuralPrompt: string;
  structuralSignature: string;
}

export interface AuditGroup {
  fingerprint: string;
  rowIds: string[];
  rowSplits: AuditSplit[];
  splits: AuditSplit[];
  completionFingerprints: string[];
  completionHashes: string[];
  conflictingCompletions: boolean;
}

export interface DuplicateSummary {
  groups: AuditGroup[];
  duplicateGroupCount: number;
  rowsInGroups: number;
  duplicateRows: number;
}

export interface CrossSplitSummary {
  groups: AuditGroup[];
  groupCount: number;
  rowsInGroups: number;
  trainRowsInGroups: number;
}

export type CandidateExclusionReason =
  | "heldout_exact_prompt_overlap"
  | "heldout_structural_prompt_overlap"
  | "heldout_structural_signature_overlap"
  | "conflicting_completion"
  | "duplicate_structural_signature_within_train";

export interface CandidateDecision {
  sourceRowId: string;
  retained: boolean;
  reasons: CandidateExclusionReason[];
  primaryReason: CandidateExclusionReason | null;
}

export interface TrainingCandidateRow {
  prompt: string;
  completion: string;
}

export interface SourceDigest {
  sha256: string;
  bytes: number;
  rows: number;
}

export interface CandidateResult {
  rows: TrainingCandidateRow[];
  retainedSourceRowIds: string[];
  decisions: CandidateDecision[];
  candidateJsonl: string;
  candidateDigest: SourceDigest;
  reasonCounts: Record<CandidateExclusionReason, number>;
  uniqueRemovedCount: number;
  uniqueRemovedByPrimaryReason: Record<CandidateExclusionReason, number>;
}

export interface HeldoutOverlapCheck {
  split: "validation" | "evaluation";
  sourceRows: number;
  sourceDigest: SourceDigest;
  candidateRowsWithExactPromptOverlap: number;
  candidateRowsWithStructuralPromptOverlap: number;
  candidateRowsWithStructuralSignatureOverlap: number;
  exactPromptGroupCount: number;
  structuralPromptGroupCount: number;
  unchangedSourceBytes: true;
}

export interface DatasetHygieneAudit {
  schema: typeof DATA_HYGIENE_SCHEMA;
  maxRows: number;
  sourceRows: number;
  sourceCounts: Record<AuditSplit, number>;
  sourceDigests: Record<AuditSplit | "all", SourceDigest>;
  exactPrompt: DuplicateSummary;
  structuralPrompt: DuplicateSummary;
  crossSplitExactPrompt: CrossSplitSummary;
  crossSplitStructuralPrompt: CrossSplitSummary;
  conflictingCompletions: {
    exactPromptGroups: AuditGroup[];
    structuralPromptGroups: AuditGroup[];
    exactPromptGroupCount: number;
    structuralPromptGroupCount: number;
    rowIds: string[];
  };
  trainingCandidate: CandidateResult;
  heldoutOverlapChecks: Record<
    "validation" | "evaluation",
    HeldoutOverlapCheck
  >;
  exportStatus: typeof REVIEW_REQUIRED;
  trainingReadiness: typeof TRAINING_NOT_READY;
  effectiveRowsAfterAdaptiveData: null;
  humanSemanticLabelReview: "pending";
  warnings: string[];
}

interface CanonicalContext {
  sessions: Map<string, string>;
  events: Map<string, string>;
}

const SPLITS: AuditSplit[] = ["train", "validation", "evaluation"];
const CANDIDATE_REASON_ORDER: CandidateExclusionReason[] = [
  "heldout_exact_prompt_overlap",
  "heldout_structural_prompt_overlap",
  "heldout_structural_signature_overlap",
  "conflicting_completion",
  "duplicate_structural_signature_within_train",
];

const emptyReasonCounts = (): Record<CandidateExclusionReason, number> => ({
  heldout_exact_prompt_overlap: 0,
  heldout_structural_prompt_overlap: 0,
  heldout_structural_signature_overlap: 0,
  conflicting_completion: 0,
  duplicate_structural_signature_within_train: 0,
});

export const sha256 = (value: string): string =>
  createHash("sha256").update(value, "utf8").digest("hex");

export const jsonlForRows = (rows: readonly DatasetProfileRow[]): string =>
  rows.map(row => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");

export const jsonlForCandidate = (
  rows: readonly TrainingCandidateRow[]
): string =>
  rows.map(row => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");

export const digestText = (text: string, rows: number): SourceDigest => ({
  sha256: sha256(text),
  bytes: Buffer.byteLength(text, "utf8"),
  rows,
});

export const digestRows = (rows: readonly DatasetProfileRow[]): SourceDigest =>
  digestText(jsonlForRows(rows), rows.length);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSessionId = (value: string): boolean => value === "public-session";
const isEventId = (value: string): boolean =>
  /^evt-[A-Za-z0-9][A-Za-z0-9-]*$/.test(value);

const canonicalId = (
  value: string,
  kind: "session" | "event",
  context: CanonicalContext
): string => {
  const map = context[kind === "session" ? "sessions" : "events"];
  const existing = map.get(value);
  if (existing) return existing;
  const prefix = kind === "session" ? "session" : "event";
  const next = `${prefix}-${map.size + 1}`;
  map.set(value, next);
  return next;
};

const canonicalString = (
  value: string,
  key: string | null,
  context: CanonicalContext
): string => {
  if (key === "sessionId" && isSessionId(value))
    return canonicalId(value, "session", context);
  if (key === "evidenceIds" && isEventId(value))
    return canonicalId(value, "event", context);
  if (key === "id") {
    if (isSessionId(value)) return canonicalId(value, "session", context);
    if (isEventId(value)) return canonicalId(value, "event", context);
  }
  return value;
};

const primeContext = (
  value: Record<string, unknown>,
  context: CanonicalContext
): void => {
  const sessionId = value.sessionId;
  if (typeof sessionId === "string" && isSessionId(sessionId))
    canonicalId(sessionId, "session", context);
  const ledger = value.ledger;
  if (Array.isArray(ledger)) {
    for (const event of ledger) {
      if (
        isRecord(event) &&
        typeof event.id === "string" &&
        isEventId(event.id)
      )
        canonicalId(event.id, "event", context);
    }
  }
};

const canonicalValue = (
  value: unknown,
  key: string | null,
  context: CanonicalContext
): unknown => {
  if (typeof value === "string") return canonicalString(value, key, context);
  if (Array.isArray(value)) {
    return value.map(item => canonicalValue(item, key, context));
  }
  if (isRecord(value)) {
    primeContext(value, context);
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(childKey => [
          childKey,
          canonicalValue(value[childKey], childKey, context),
        ])
    );
  }
  return value;
};

const parseJsonFragment = (
  line: string,
  context: CanonicalContext
): string | null => {
  const starts = [line.indexOf("{"), line.indexOf("[")].filter(
    index => index >= 0
  );
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const prefix = line.slice(0, start);
  try {
    const parsed: unknown = JSON.parse(line.slice(start));
    return prefix + JSON.stringify(canonicalValue(parsed, null, context));
  } catch {
    return null;
  }
};

/**
 * Canonicalize only structured public JSON and session/event identifiers.
 * Human text, quantities, tool descriptions, targets, evidence order, versions,
 * request keys, policy IDs, and all non-identifier strings remain unchanged.
 */
export const canonicalStructuralPrompt = (
  prompt: string,
  context: CanonicalContext = {
    sessions: new Map(),
    events: new Map(),
  }
): string =>
  prompt
    .split("\n")
    .map(line => parseJsonFragment(line, context) ?? line)
    .join("\n");

export const canonicalStructuralCompletion = (
  completion: string,
  context: CanonicalContext = {
    sessions: new Map(),
    events: new Map(),
  }
): string => {
  try {
    return JSON.stringify(
      canonicalValue(JSON.parse(completion), null, context)
    );
  } catch {
    return completion;
  }
};

export const canonicalStructuralPair = (
  row: Pick<DatasetProfileRow, "prompt" | "completion">
): { prompt: string; completion: string } => {
  const context: CanonicalContext = {
    sessions: new Map(),
    events: new Map(),
  };
  return {
    prompt: canonicalStructuralPrompt(row.prompt, context),
    completion: canonicalStructuralCompletion(row.completion, context),
  };
};

export const exactPromptFingerprint = (prompt: string): string =>
  sha256(prompt);
export const structuralPromptFingerprint = (prompt: string): string =>
  sha256(canonicalStructuralPrompt(prompt));
export const structuralSignature = (
  row: Pick<DatasetProfileRow, "prompt" | "completion">
): string => {
  const pair = canonicalStructuralPair(row);
  return sha256(`${pair.prompt}\n${pair.completion}`);
};

const fingerprintRows = (
  rows: readonly DatasetProfileRow[]
): RowFingerprint[] =>
  rows.map(row => ({
    rowId: row.id,
    split: row.split,
    exactPrompt: exactPromptFingerprint(row.prompt),
    structuralPrompt: structuralPromptFingerprint(row.prompt),
    structuralSignature: structuralSignature(row),
  }));

const groupBy = (
  rows: readonly DatasetProfileRow[],
  fingerprints: readonly RowFingerprint[],
  kind: FingerprintKind
): AuditGroup[] => {
  const fingerprintById = new Map(
    fingerprints.map(fingerprint => [fingerprint.rowId, fingerprint])
  );
  const byFingerprint = new Map<
    string,
    { row: DatasetProfileRow; fp: RowFingerprint }[]
  >();
  for (const row of rows) {
    const fp = fingerprintById.get(row.id);
    if (!fp) throw new Error(`Missing fingerprint for row ${row.id}`);
    const fingerprint = fp[kind];
    const group = byFingerprint.get(fingerprint) ?? [];
    group.push({ row, fp });
    byFingerprint.set(fingerprint, group);
  }
  return [...byFingerprint.entries()]
    .filter(([, group]) => group.length > 1)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([fingerprint, group]) => {
      const completionFingerprints = [
        ...new Set(
          group.map(({ row }) =>
            sha256(canonicalStructuralCompletion(row.completion))
          )
        ),
      ].sort();
      return {
        fingerprint,
        rowIds: group.map(({ row }) => row.id),
        rowSplits: group.map(({ row }) => row.split),
        splits: [...new Set(group.map(({ row }) => row.split))].sort(),
        completionFingerprints,
        completionHashes: [
          ...new Set(group.map(({ row }) => sha256(row.completion))),
        ].sort(),
        conflictingCompletions: completionFingerprints.length > 1,
      };
    });
};

const summary = (groups: AuditGroup[]): DuplicateSummary => ({
  groups,
  duplicateGroupCount: groups.length,
  rowsInGroups: groups.reduce((total, group) => total + group.rowIds.length, 0),
  duplicateRows: groups.reduce(
    (total, group) => total + group.rowIds.length - 1,
    0
  ),
});

const crossSplit = (groups: AuditGroup[]): CrossSplitSummary => {
  const groupsAcrossSplits = groups.filter(group => group.splits.length > 1);
  return {
    groups: groupsAcrossSplits,
    groupCount: groupsAcrossSplits.length,
    rowsInGroups: groupsAcrossSplits.reduce(
      (total, group) => total + group.rowIds.length,
      0
    ),
    trainRowsInGroups: groupsAcrossSplits.reduce(
      (total, group) =>
        total + group.rowSplits.filter(split => split === "train").length,
      0
    ),
  };
};

const candidateResult = (
  rows: readonly DatasetProfileRow[],
  fingerprints: readonly RowFingerprint[],
  conflictingStructuralPromptRows: ReadonlySet<string>,
  heldout: readonly DatasetProfileRow[],
  sourceDigest?: SourceDigest
): CandidateResult => {
  const trainRows = rows.filter(row => row.split === "train");
  const trainFingerprints = fingerprints.filter(fp => fp.split === "train");
  const fpById = new Map(trainFingerprints.map(fp => [fp.rowId, fp]));
  const heldoutFingerprints = fingerprintRows(heldout);
  const exactHeldout = new Set(heldoutFingerprints.map(fp => fp.exactPrompt));
  const structuralHeldout = new Set(
    heldoutFingerprints.map(fp => fp.structuralPrompt)
  );
  const signatureHeldout = new Set(
    heldoutFingerprints.map(fp => fp.structuralSignature)
  );
  const seenTrainSignatures = new Set<string>();
  const decisions: CandidateDecision[] = [];
  const rowsOut: TrainingCandidateRow[] = [];
  const retainedSourceRowIds: string[] = [];
  const reasonCounts = emptyReasonCounts();
  const uniqueRemovedByPrimaryReason = emptyReasonCounts();

  for (const row of trainRows) {
    const fp = fpById.get(row.id);
    if (!fp) throw new Error(`Missing train fingerprint for row ${row.id}`);
    const reasons: CandidateExclusionReason[] = [];
    if (exactHeldout.has(fp.exactPrompt))
      reasons.push("heldout_exact_prompt_overlap");
    if (structuralHeldout.has(fp.structuralPrompt))
      reasons.push("heldout_structural_prompt_overlap");
    if (signatureHeldout.has(fp.structuralSignature))
      reasons.push("heldout_structural_signature_overlap");
    if (conflictingStructuralPromptRows.has(row.id))
      reasons.push("conflicting_completion");
    if (seenTrainSignatures.has(fp.structuralSignature))
      reasons.push("duplicate_structural_signature_within_train");
    seenTrainSignatures.add(fp.structuralSignature);
    reasons.sort(
      (left, right) =>
        CANDIDATE_REASON_ORDER.indexOf(left) -
        CANDIDATE_REASON_ORDER.indexOf(right)
    );
    const retained = reasons.length === 0;
    const primaryReason = retained ? null : reasons[0];
    decisions.push({ sourceRowId: row.id, retained, reasons, primaryReason });
    if (retained) {
      rowsOut.push({ prompt: row.prompt, completion: row.completion });
      retainedSourceRowIds.push(row.id);
    } else {
      for (const reason of reasons) reasonCounts[reason] += 1;
      if (primaryReason) uniqueRemovedByPrimaryReason[primaryReason] += 1;
    }
  }
  const candidateJsonl = jsonlForCandidate(rowsOut);
  return {
    rows: rowsOut,
    retainedSourceRowIds,
    decisions,
    candidateJsonl,
    candidateDigest: sourceDigest ?? digestText(candidateJsonl, rowsOut.length),
    reasonCounts,
    uniqueRemovedCount: decisions.filter(decision => !decision.retained).length,
    uniqueRemovedByPrimaryReason,
  };
};

const sourceDigestsFor = (
  rows: readonly DatasetProfileRow[]
): Record<AuditSplit | "all", SourceDigest> => {
  const bySplit = Object.fromEntries(
    SPLITS.map(split => [split, rows.filter(row => row.split === split)])
  ) as Record<AuditSplit, DatasetProfileRow[]>;
  const splitDigests = Object.fromEntries(
    SPLITS.map(split => [split, digestRows(bySplit[split])])
  ) as Record<AuditSplit, SourceDigest>;
  return { ...splitDigests, all: digestRows(rows) };
};

const structuralConflictRows = (groups: AuditGroup[]): Set<string> =>
  new Set(
    groups
      .filter(group => group.conflictingCompletions)
      .flatMap(group => group.rowIds)
  );

const overlapCount = (
  candidateSourceRows: readonly DatasetProfileRow[],
  heldoutRows: readonly DatasetProfileRow[],
  kind: FingerprintKind
): number => {
  const heldoutFingerprints = new Set(
    fingerprintRows(heldoutRows).map(fp => fp[kind])
  );
  return fingerprintRows(candidateSourceRows).filter(fp =>
    heldoutFingerprints.has(fp[kind])
  ).length;
};

export interface AuditOptions {
  maxRows?: number;
}

/** Audit rows without mutating the input array or any row object. */
export const auditDatasetRows = (
  rows: readonly DatasetProfileRow[],
  options: AuditOptions = {}
): DatasetHygieneAudit => {
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  if (!Number.isInteger(maxRows) || maxRows <= 0)
    throw new Error("maxRows must be a positive integer");
  if (rows.length > maxRows)
    throw new Error(`row count ${rows.length} exceeds maxRows ${maxRows}`);
  const fingerprints = fingerprintRows(rows);
  const exactPrompt = summary(groupBy(rows, fingerprints, "exactPrompt"));
  const structuralPrompt = summary(
    groupBy(rows, fingerprints, "structuralPrompt")
  );
  const crossSplitExactPrompt = crossSplit(exactPrompt.groups);
  const crossSplitStructuralPrompt = crossSplit(structuralPrompt.groups);
  const conflictingExact = exactPrompt.groups.filter(
    group => group.conflictingCompletions
  );
  const conflictingStructural = structuralPrompt.groups.filter(
    group => group.conflictingCompletions
  );
  const heldoutRows = rows.filter(row => row.split !== "train");
  const candidate = candidateResult(
    rows,
    fingerprints,
    structuralConflictRows(conflictingStructural),
    heldoutRows
  );
  const sourceDigests = sourceDigestsFor(rows);
  const retainedTrainRows = rows.filter(row =>
    candidate.retainedSourceRowIds.includes(row.id)
  );
  const heldoutOverlapChecks = Object.fromEntries(
    (["validation", "evaluation"] as const).map(split => {
      const heldoutSplitRows = rows.filter(row => row.split === split);
      const splitGroupsExact = groupBy(
        heldoutSplitRows,
        fingerprintRows(heldoutSplitRows),
        "exactPrompt"
      );
      const splitGroupsStructural = groupBy(
        heldoutSplitRows,
        fingerprintRows(heldoutSplitRows),
        "structuralPrompt"
      );
      return [
        split,
        {
          split,
          sourceRows: heldoutSplitRows.length,
          sourceDigest: sourceDigests[split],
          candidateRowsWithExactPromptOverlap: overlapCount(
            retainedTrainRows,
            heldoutSplitRows,
            "exactPrompt"
          ),
          candidateRowsWithStructuralPromptOverlap: overlapCount(
            retainedTrainRows,
            heldoutSplitRows,
            "structuralPrompt"
          ),
          candidateRowsWithStructuralSignatureOverlap: overlapCount(
            retainedTrainRows,
            heldoutSplitRows,
            "structuralSignature"
          ),
          exactPromptGroupCount: splitGroupsExact.length,
          structuralPromptGroupCount: splitGroupsStructural.length,
          unchangedSourceBytes: true as const,
        },
      ];
    })
  ) as Record<"validation" | "evaluation", HeldoutOverlapCheck>;
  const sourceCounts = Object.fromEntries(
    SPLITS.map(split => [split, rows.filter(row => row.split === split).length])
  ) as Record<AuditSplit, number>;
  return {
    schema: DATA_HYGIENE_SCHEMA,
    maxRows,
    sourceRows: rows.length,
    sourceCounts,
    sourceDigests,
    exactPrompt,
    structuralPrompt,
    crossSplitExactPrompt,
    crossSplitStructuralPrompt,
    conflictingCompletions: {
      exactPromptGroups: conflictingExact,
      structuralPromptGroups: conflictingStructural,
      exactPromptGroupCount: conflictingExact.length,
      structuralPromptGroupCount: conflictingStructural.length,
      rowIds: [
        ...new Set(
          [...conflictingExact, ...conflictingStructural].flatMap(
            group => group.rowIds
          )
        ),
      ],
    },
    trainingCandidate: candidate,
    heldoutOverlapChecks,
    exportStatus: REVIEW_REQUIRED,
    trainingReadiness: TRAINING_NOT_READY,
    effectiveRowsAfterAdaptiveData: null,
    humanSemanticLabelReview: "pending",
    warnings: [
      "This is a deterministic hygiene audit, not semantic label validation.",
      "All exports remain review_required and not_training_ready pending human semantic review and Adaptive Data processing evidence.",
      "Validation/evaluation duplicates are reported unresolved; heldout bytes are never rewritten by this audit.",
      "Structural equivalence canonicalizes only public JSON session/event identifiers with consistent references; quantities, tools, effect targets, evidence order, versions, request keys, policy IDs, and human text remain significant.",
    ],
  };
};

export const candidateJsonlDigest = (candidate: CandidateResult): string =>
  candidate.candidateDigest.sha256;
