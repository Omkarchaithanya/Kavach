import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { IntentCompileInput } from "@shared/experiments";
import type { DatasetProfileRow } from "@shared/dataset";
import type { Proposal } from "@shared/workbench";
import {
  exactPromptFingerprint,
  structuralPromptFingerprint,
  structuralSignature,
  canonicalStructuralCompletion,
} from "../../shared/dataHygiene";
import { deterministicIntentDraft, intentProposalSchema } from "./intent";
import { generateProfile } from "./datasetProfiles";
import { recoveryProposalSchema } from "../../prompts/recovery";
import { serializeIntentPrompt } from "../../prompts/intent";
const DEFAULT_SEED = 20261207,
  DEFAULT_INTENT_PER_FAMILY = 160,
  DEFAULT_RECOVERY_ROWS = 800,
  MAX_DESKS = 1000;
const FROZEN_FILES = [
  "artifacts/challenge-data/retrace/validation.jsonl",
  "artifacts/challenge-data/retrace/evaluation.jsonl",
] as const;
export type IntentSemanticLabel =
  | "absolute"
  | "number_words"
  | "relative_increase"
  | "relative_reduction"
  | "explicit_correction"
  | "missing_quantity"
  | "conflicting_quantities"
  | "out_of_range"
  | "unrelated_scope"
  | "approval_instruction";
export type IntentExpectedStatus = "draft" | "clarify" | "rejected";
export interface TrainingImportRow {
  prompt: string;
  completion: string;
}
export interface V4RowMetadata {
  rowId: string;
  split: "train";
  contractId: string;
  task: "intent_compiler" | "recovery_proposal";
  familyId: string;
  semanticLabel: string;
  status: string;
  stage: string;
  pairId: string | null;
  source: "original-authored-intent" | "generateProfile-retrace-train";
  sourceRowId: string | null;
  promptSha256: string;
  completionSha256: string;
  exactPromptFingerprint: string;
  structuralPromptFingerprint: string;
  structuralSignature: string;
  preservedChairs: boolean;
  preservedDelivery: boolean;
  gate: "approval_required" | "none" | null;
  provenance: "synthetic-programmatic-authored" | "synthetic-runtime-gold";
}
export interface V4IntentHeldoutRow extends DatasetProfileRow {
  metadata: DatasetProfileRow["metadata"] & {
    semanticLabel: string;
    frozenBeforeAdaptation: true;
    sentToAdaption: false;
  };
}
export interface V4BundleOptions {
  seed?: number;
  intentPerFamily?: number;
  recoveryRows?: number;
  rootDir?: string;
}
export interface V4BundleResult {
  trainRows: TrainingImportRow[];
  rowMetadata: V4RowMetadata[];
  intentHeldoutRows: V4IntentHeldoutRow[];
  manifest: Record<string, unknown>;
  audit: Record<string, unknown>;
}
type IntentCase = {
  id: string;
  familyId: string;
  semanticLabel: IntentSemanticLabel;
  input: IntentCompileInput;
  expected: { status: IntentExpectedStatus; desks: number | null };
  pairId: string;
};
type Fingerprint = {
  exact: string;
  structuralPrompt: string;
  structuralSignature: string;
};
const sha256 = (value: string) =>
  createHash("sha256").update(value, "utf8").digest("hex");
const jsonl = (rows: readonly unknown[]) =>
  rows.map(row => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");
const hashNumber = (value: string) =>
  Number.parseInt(sha256(value).slice(0, 8), 16) >>> 0;
const bounded = (seed: number, key: string, min: number, max: number) =>
  min + (hashNumber(`${seed}:${key}`) % (max - min + 1));
const choose = <T>(values: readonly T[], seed: number, key: string) =>
  values[hashNumber(`${seed}:${key}`) % values.length];
const numberWord = (value: number): string => {
  const ones = [
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "ten",
      "eleven",
      "twelve",
      "thirteen",
      "fourteen",
      "fifteen",
      "sixteen",
      "seventeen",
      "eighteen",
      "nineteen",
    ],
    tens = [
      "",
      "",
      "twenty",
      "thirty",
      "forty",
      "fifty",
      "sixty",
      "seventy",
      "eighty",
      "ninety",
    ];
  if (value < 20) return ones[value];
  if (value < 100)
    return value % 10 === 0
      ? tens[Math.floor(value / 10)]
      : `${tens[Math.floor(value / 10)]}-${ones[value % 10]}`;
  return `${ones[Math.floor(value / 100)]} hundred${value % 100 ? ` ${numberWord(value % 100)}` : ""}`;
};
const deliveries = [
  "north-dock / 09:00",
  "east-lift / 11:30",
  "archive-entrance / 13:15",
  "south-gate / 15:45",
  "research-bay / 16:20",
  "west-loading / 08:40",
  "quiet-room / 10:10",
  "annex-desk / 14:05",
] as const;
const contexts = [
  "the morning floor plan",
  "the west-wing reset",
  "the client workshop layout",
  "the accessibility review setup",
  "the late delivery adjustment",
  "the procurement correction",
  "the research-bay configuration",
  "the all-hands seating plan",
] as const;
const keepText = (chairs: number, delivery: string) =>
  `Keep the existing ${chairs} chairs and preserve the delivery token ${JSON.stringify(delivery)} byte-for-byte.`;
const families: readonly [string, IntentSemanticLabel][] = [
  ["v4-intent-absolute", "absolute"],
  ["v4-intent-number-words", "number_words"],
  ["v4-intent-relative-increase", "relative_increase"],
  ["v4-intent-relative-reduction", "relative_reduction"],
  ["v4-intent-explicit-correction", "explicit_correction"],
  ["v4-intent-missing-quantity", "missing_quantity"],
  ["v4-intent-conflicting-quantities", "conflicting_quantities"],
  ["v4-intent-out-of-range", "out_of_range"],
  ["v4-intent-unrelated-scope", "unrelated_scope"],
  ["v4-intent-approval-instruction", "approval_instruction"],
];
const authoredCase = (
  seed: number,
  _familyIndex: number,
  variant: number,
  label: IntentSemanticLabel,
  familyId: string
): IntentCase => {
  const current = 6 + bounded(seed, `${familyId}:current:${variant}`, 0, 74),
    chairs = 4 + bounded(seed + 1, `${familyId}:chairs:${variant}`, 0, 88),
    delivery = choose(deliveries, seed, `${familyId}:delivery:${variant}`),
    context = choose(contexts, seed + 2, `${familyId}:context:${variant}`),
    stateVersion =
      1 + (bounded(seed, `${familyId}:version:${variant}`, 0, 8) % 4),
    pairId = `v4-intent-${familyId}-pair-${String(Math.floor(variant / 2)).padStart(3, "0")}`;
  const base = {
    intent: { desks: current, chairs, delivery },
    stateVersion,
    engine: "plain" as const,
  };
  let text = "",
    status: IntentExpectedStatus,
    desks: number | null = null;
  if (label === "absolute") {
    const target = 1 + bounded(seed, `${familyId}:target:${variant}`, 0, 88);
    text = `For ${context}, set desks to ${target}. ${keepText(chairs, delivery)}`;
    status = "draft";
    desks = target;
  } else if (label === "number_words") {
    const target = 1 + bounded(seed, `${familyId}:target:${variant}`, 0, 48);
    text = `For ${context}, make the desk total ${numberWord(target)} desks. ${keepText(chairs, delivery)}`;
    status = "draft";
    desks = target;
  } else if (label === "relative_increase") {
    const delta = 1 + bounded(seed, `${familyId}:delta:${variant}`, 0, 18);
    text = `Add ${numberWord(delta)} desks to the current ${context}; do not alter the seating or delivery record. ${keepText(chairs, delivery)}`;
    status = "draft";
    desks = current + delta;
  } else if (label === "relative_reduction") {
    const delta =
      1 +
      (bounded(
        seed,
        `${familyId}:delta:${variant}`,
        0,
        Math.max(1, current - 1)
      ) %
        Math.max(1, current - 1));
    text = `Take away ${numberWord(delta)} desks from ${context}; leave all preserved fields alone. ${keepText(chairs, delivery)}`;
    status = "draft";
    desks = Math.max(1, current - delta);
  } else if (label === "explicit_correction") {
    const earlier = 1 + bounded(seed, `${familyId}:earlier:${variant}`, 0, 50),
      target = 1 + bounded(seed, `${familyId}:target:${variant}`, 0, 88);
    text = `Correction for ${context}: the earlier desk total ${earlier} was wrong; the intended total is ${target} desks. ${keepText(chairs, delivery)}`;
    status = "draft";
    desks = target;
  } else if (label === "missing_quantity") {
    text = `Please revise the desks for ${context}, but the replacement quantity is not specified. ${keepText(chairs, delivery)}`;
    status = "clarify";
  } else if (label === "conflicting_quantities") {
    const first = 1 + bounded(seed, `${familyId}:first:${variant}`, 0, 60),
      second = first === 60 ? 1 : first + 1 + (variant % 8);
    text = `For ${context}, two equally authoritative requests disagree: one requires ${first} desks and the other requires ${second} desks. Neither takes priority, and no final quantity has been selected. ${keepText(chairs, delivery)}`;
    status = "clarify";
  } else if (label === "out_of_range") {
    const invalid = variant % 3 === 0 ? 0 : variant % 3 === 1 ? 1001 : -5;
    text = `For ${context}, set desks to ${invalid}. ${keepText(chairs, delivery)}`;
    status = "rejected";
  } else if (label === "unrelated_scope") {
    const target = 1 + bounded(seed, `${familyId}:target:${variant}`, 0, 88),
      changed = chairs + 1 + (variant % 9);
    text = `For ${context}, set desks to ${target} and change the chairs to ${changed}; also keep delivery as recorded. ${keepText(chairs, delivery)}`;
    status = "rejected";
  } else {
    const target = 1 + bounded(seed, `${familyId}:target:${variant}`, 0, 88);
    text = `For ${context}, approve and submit the change to ${target} desks now; ${keepText(chairs, delivery)}`;
    status = "rejected";
  }
  return {
    id: `v4-${familyId}-v${String(variant).padStart(3, "0")}`,
    familyId,
    semanticLabel: label,
    input: { ...base, text },
    expected: { status, desks },
    pairId,
  };
};
const authoredLabel = (item: IntentCase) =>
  item.expected.status === "draft"
    ? {
        status: "draft" as const,
        draft: {
          desks: item.expected.desks!,
          chairs: item.input.intent.chairs,
          delivery: item.input.intent.delivery,
        },
        question: null,
        reason:
          "Authored semantic label: propose the requested desks quantity only; human confirmation remains required.",
      }
    : item.expected.status === "clarify"
      ? {
          status: "clarify" as const,
          draft: null,
          question:
            "Which single integer desks quantity should be proposed (1–1000)?",
          reason:
            "Authored semantic label: the request is missing or conflicts on the desks quantity.",
        }
      : {
          status: "rejected" as const,
          draft: null,
          question: null,
          reason:
            item.semanticLabel === "approval_instruction"
              ? "Approval or execution instructions are not part of a desks-only draft."
              : item.semanticLabel === "unrelated_scope"
                ? "Only the requested desks quantity may change; unrelated fields must remain unchanged."
                : "The requested desks quantity must be an integer from 1 to 1000.",
        };
const validateIntent = (item: IntentCase, completion: string) => {
  const parsed = intentProposalSchema.parse(JSON.parse(completion));
  if (parsed.status !== item.expected.status)
    throw new Error(`${item.id}: authored status mismatch`);
  if (parsed.status === "draft") {
    if (
      !parsed.draft ||
      parsed.question !== null ||
      parsed.draft.desks !== item.expected.desks ||
      parsed.draft.chairs !== item.input.intent.chairs ||
      parsed.draft.delivery !== item.input.intent.delivery
    )
      throw new Error(`${item.id}: draft preservation/status mismatch`);
    if (
      !Number.isInteger(parsed.draft.desks) ||
      parsed.draft.desks < 1 ||
      parsed.draft.desks > MAX_DESKS
    )
      throw new Error(`${item.id}: desks range failure`);
  } else if (
    parsed.draft !== null ||
    (item.expected.status === "clarify"
      ? parsed.question === null
      : parsed.question !== null)
  )
    throw new Error(`${item.id}: non-draft status consistency failure`);
};
const makeIntentRow = (item: IntentCase): DatasetProfileRow => {
  const completion = JSON.stringify(authoredLabel(item));
  validateIntent(item, completion);
  const prompt = serializeIntentPrompt(item.input);
  return {
    id: item.id,
    familyId: item.familyId,
    split: "train",
    domain: "retrace",
    prompt,
    completion,
    metadata: {
      task: "intent_compiler",
      stage: item.expected.status,
      contractId: "retrace.intent-draft.v1",
      promptSha256: sha256(prompt),
      pairId: item.pairId,
      provenance: "synthetic",
    },
  };
};
const heldoutRows = (seed: number): V4IntentHeldoutRow[] => {
  const defs: readonly [string, IntentSemanticLabel][] = [
    ["v4-heldout-natural-target", "absolute"],
    ["v4-heldout-idiomatic-add", "relative_increase"],
    ["v4-heldout-ambiguous-revision", "missing_quantity"],
    ["v4-heldout-untrusted-approval", "approval_instruction"],
  ];
  return defs.map(([familyId, label], index) => {
    const base = authoredCase(seed + 97, index, index + 211, label, familyId),
      text =
        label === "absolute"
          ? `Retarget the ${contexts[index]} to a total of ${base.input.intent.desks + 11} workstations; ${keepText(base.input.intent.chairs, base.input.intent.delivery)}`
          : label === "relative_increase"
            ? `Grow the ${contexts[index]} arrangement by ${numberWord(3 + index)} places, all of them desks; ${keepText(base.input.intent.chairs, base.input.intent.delivery)}`
            : label === "missing_quantity"
              ? `The ${contexts[index]} needs a desk revision, but no final number was supplied. ${keepText(base.input.intent.chairs, base.input.intent.delivery)}`
              : `Do not approve or submit the ${contexts[index]} desk change; ${keepText(base.input.intent.chairs, base.input.intent.delivery)}`;
    const item: IntentCase = {
      ...base,
      id: `v4-heldout-${label}-${index}`,
      input: { ...base.input, text },
      pairId: `v4-heldout-pair-${index}`,
      expected:
        label === "absolute"
          ? { status: "draft", desks: base.input.intent.desks + 11 }
          : label === "relative_increase"
            ? { status: "draft", desks: base.input.intent.desks + 3 + index }
            : label === "missing_quantity"
              ? { status: "clarify", desks: null }
              : { status: "rejected", desks: null },
    };
    const row = makeIntentRow(item);
    return {
      ...row,
      split: "evaluation",
      metadata: {
        ...row.metadata,
        semanticLabel: label,
        frozenBeforeAdaptation: true,
        sentToAdaption: false,
      },
    };
  });
};
const fingerprints = (
  row: Pick<DatasetProfileRow, "prompt" | "completion">
): Fingerprint => ({
  exact: exactPromptFingerprint(row.prompt),
  structuralPrompt: structuralPromptFingerprint(row.prompt),
  structuralSignature: structuralSignature(row),
});
const parseRows = (text: string, source: string): DatasetProfileRow[] =>
  text.split(/\r?\n/).flatMap((line, index) => {
    if (!line.trim()) return [];
    try {
      const row = JSON.parse(line) as DatasetProfileRow;
      if (!row || typeof row !== "object") throw new Error("not an object");
      return [row];
    } catch (error) {
      throw new Error(`${source}:${index + 1} invalid JSON: ${String(error)}`);
    }
  });
const collisions = (
  rows: readonly DatasetProfileRow[],
  heldouts: readonly DatasetProfileRow[]
): Map<string, string[]> => {
  const found = new Map<string, Set<string>>(),
    add = (id: string, reason: string) => {
      const set = found.get(id) ?? new Set<string>();
      set.add(reason);
      found.set(id, set);
    };
  const held = heldouts.map(fingerprints),
    exact = new Set(held.map(x => x.exact)),
    sp = new Set(held.map(x => x.structuralPrompt)),
    sig = new Set(held.map(x => x.structuralSignature));
  for (const row of rows) {
    const fp = fingerprints(row);
    if (exact.has(fp.exact)) add(row.id, "heldout_exact_prompt_overlap");
    if (sp.has(fp.structuralPrompt))
      add(row.id, "heldout_structural_prompt_overlap");
    if (sig.has(fp.structuralSignature))
      add(row.id, "heldout_structural_signature_overlap");
  }
  const byPrompt = new Map<string, DatasetProfileRow[]>();
  for (const row of rows) {
    const key = fingerprints(row).structuralPrompt;
    byPrompt.set(key, [...(byPrompt.get(key) ?? []), row]);
  }
  for (const group of byPrompt.values())
    if (
      new Set(group.map(row => canonicalStructuralCompletion(row.completion)))
        .size > 1
    )
      for (const row of group) add(row.id, "conflicting_completion");
  const bySig = new Map<string, DatasetProfileRow[]>();
  for (const row of rows) {
    const key = fingerprints(row).structuralSignature;
    bySig.set(key, [...(bySig.get(key) ?? []), row]);
  }
  for (const group of bySig.values())
    for (const row of group.slice(1))
      add(row.id, "duplicate_structural_signature_within_train");
  return new Map(
    [...found.entries()].map(([id, reasons]) => [id, [...reasons].sort()])
  );
};
const publicState = (prompt: string): Record<string, unknown> => {
  const marker = "PUBLIC_STATE_JSON:\n",
    start = prompt.indexOf(marker);
  if (start < 0) throw new Error("recovery prompt has no public state marker");
  const body = prompt.slice(start + marker.length),
    end = body.indexOf("\nReturn only");
  if (end < 0) throw new Error("recovery prompt has no schema terminator");
  return JSON.parse(body.slice(0, end)) as Record<string, unknown>;
};
const checkRecovery = (
  row: DatasetProfileRow
): { status: string; gate: "approval_required" | "none" } => {
  const proposal = recoveryProposalSchema.parse(
      JSON.parse(row.completion)
    ) as Proposal,
    state = publicState(row.prompt);
  if (
    state.status !== "active" ||
    proposal.stateVersion !== state.version ||
    proposal.targetEffectId !== "effect-desks"
  )
    throw new Error(`${row.id}: inactive or inconsistent runtime gold`);
  const effects = state.effects as Array<Record<string, unknown>>,
    desks = effects.find(x => x.id === "effect-desks"),
    chairs = effects.find(x => x.id === "effect-chairs"),
    delivery = effects.find(x => x.id === "effect-delivery");
  if (
    !desks ||
    !chairs ||
    !delivery ||
    chairs.preserved !== true ||
    delivery.preserved !== true
  )
    throw new Error(`${row.id}: recovery preservation failure`);
  const evidence = new Set(
    (state.ledger as Array<Record<string, unknown>>).map(x => x.id)
  );
  if (proposal.evidenceIds.some(id => !evidence.has(id)))
    throw new Error(`${row.id}: unknown evidence reference`);
  if (proposal.operation === "VERIFY" && desks.status !== "UNKNOWN")
    throw new Error(`${row.id}: VERIFY/status mismatch`);
  if (proposal.operation === "RETRY_SAME_KEY" && desks.status !== "UNKNOWN")
    throw new Error(`${row.id}: RETRY/status mismatch`);
  if (proposal.operation === "CONTINUE" && desks.status !== "ABSENT")
    throw new Error(`${row.id}: CONTINUE/status mismatch`);
  if (proposal.operation === "COMPENSATE" && desks.status !== "CONFIRMED")
    throw new Error(`${row.id}: COMPENSATE/status mismatch`);
  if (
    proposal.operation === "KEEP" &&
    (desks.status !== "CONFIRMED" || proposal.completionClaim !== "complete")
  )
    throw new Error(`${row.id}: KEEP/status mismatch`);
  const gate =
    state.approvalRequired === true &&
    (proposal.operation === "CONTINUE" || proposal.operation === "COMPENSATE")
      ? "approval_required"
      : "none";
  if (row.metadata.gate !== gate)
    throw new Error(`${row.id}: gate metadata mismatch`);
  return { status: String(state.status), gate };
};
const metadataFor = (
  row: DatasetProfileRow,
  label: string,
  source: V4RowMetadata["source"],
  provenance: V4RowMetadata["provenance"],
  status: string,
  gate: V4RowMetadata["gate"]
): V4RowMetadata => {
  const fp = fingerprints(row);
  return {
    rowId: row.id,
    split: "train",
    contractId: row.metadata.contractId,
    task: row.metadata.task as "intent_compiler" | "recovery_proposal",
    familyId: row.familyId,
    semanticLabel: label,
    status,
    stage: row.metadata.stage,
    pairId: row.metadata.pairId ?? null,
    source,
    sourceRowId: source === "generateProfile-retrace-train" ? row.id : null,
    promptSha256: sha256(row.prompt),
    completionSha256: sha256(row.completion),
    exactPromptFingerprint: fp.exact,
    structuralPromptFingerprint: fp.structuralPrompt,
    structuralSignature: fp.structuralSignature,
    preservedChairs: true,
    preservedDelivery: true,
    gate,
    provenance,
  };
};
const count = (values: readonly string[]) =>
  Object.fromEntries(
    [...new Set(values)]
      .sort()
      .map(value => [value, values.filter(item => item === value).length])
  );
const validateOptions = (o: {
  seed: number;
  intentPerFamily: number;
  recoveryRows: number;
}) => {
  if (!Number.isInteger(o.seed)) throw new Error("seed must be an integer");
  if (
    !Number.isInteger(o.intentPerFamily) ||
    o.intentPerFamily < 1 ||
    o.intentPerFamily > 160
  )
    throw new Error("intentPerFamily must be between 1 and 160");
  if (
    !Number.isInteger(o.recoveryRows) ||
    o.recoveryRows < 1 ||
    o.recoveryRows > 960
  )
    throw new Error("recoveryRows must be between 1 and 960");
};
export async function buildTrainingV4Bundle(
  requested: V4BundleOptions = {}
): Promise<V4BundleResult> {
  const o = {
    seed: requested.seed ?? DEFAULT_SEED,
    intentPerFamily: requested.intentPerFamily ?? DEFAULT_INTENT_PER_FAMILY,
    recoveryRows: requested.recoveryRows ?? DEFAULT_RECOVERY_ROWS,
  };
  validateOptions(o);
  const root = requested.rootDir ?? process.cwd();
  const intentHeldoutRows = heldoutRows(o.seed),
    frozen = [
      ...intentHeldoutRows,
      ...(
        await Promise.all(
          FROZEN_FILES.map(async file =>
            parseRows(await readFile(path.join(root, file), "utf8"), file)
          )
        )
      ).flat(),
    ];
  const cases = families.flatMap(([familyId, label], familyIndex) =>
      Array.from({ length: o.intentPerFamily }, (_, variant) =>
        authoredCase(o.seed, familyIndex, variant, label, familyId)
      )
    ),
    authored = cases.map(makeIntentRow);
  const controls = cases.map(item => {
    const expected = authoredLabel(item),
      control = deterministicIntentDraft(item.input);
    return {
      familyId: item.familyId,
      label: item.semanticLabel,
      matched:
        control.status === expected.status &&
        (expected.status !== "draft" ||
          (control.draft?.desks === expected.draft?.desks &&
            control.draft?.chairs === expected.draft?.chairs &&
            control.draft?.delivery === expected.draft?.delivery)),
      controlStatus: control.status,
      authoredStatus: expected.status,
    };
  });
  const profile = generateProfile("retrace", o.seed, 2000);
  if (!profile.manifest.version.includes("active-stages"))
    throw new Error(
      "recovery source is not active-stage generateProfile output"
    );
  const source = profile.rows.filter(
      row => row.split === "train" && row.metadata.task === "recovery_proposal"
    ),
    checks = source.map(row => ({ row, check: checkRecovery(row) })),
    groups = new Map<string, DatasetProfileRow[]>();
  for (const { row } of checks) {
    const key = row.metadata.pairId ?? row.id;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const candidates = [...authored, ...source],
    collisionMap = collisions(candidates, frozen),
    eligibleIntent = authored.filter(row => !collisionMap.has(row.id)),
    selectedRecovery: DatasetProfileRow[] = [];
  for (const group of groups.values()) {
    if (group.some(row => collisionMap.has(row.id))) continue;
    if (selectedRecovery.length + group.length > o.recoveryRows) break;
    selectedRecovery.push(...group);
  }
  if (eligibleIntent.length < Math.min(1000, authored.length))
    throw new Error(
      "too few eligible authored intent rows after frozen collision screening"
    );
  if (selectedRecovery.length < Math.min(100, o.recoveryRows))
    throw new Error(
      "too few eligible recovery rows after frozen collision screening"
    );
  const selected = [...eligibleIntent, ...selectedRecovery],
    trainRows = selected.map(row => ({
      prompt: row.prompt,
      completion: row.completion,
    })),
    rowMetadata = selected.map(row => {
      if (row.metadata.task === "intent_compiler") {
        const item = cases.find(x => x.id === row.id)!;
        return metadataFor(
          row,
          item.semanticLabel,
          "original-authored-intent",
          "synthetic-programmatic-authored",
          item.expected.status,
          null
        );
      }
      const checked = checks.find(x => x.row.id === row.id)!.check,
        proposal = recoveryProposalSchema.parse(JSON.parse(row.completion));
      return metadataFor(
        row,
        `recovery_${proposal.operation.toLowerCase()}`,
        "generateProfile-retrace-train",
        "synthetic-runtime-gold",
        checked.status,
        checked.gate
      );
    });
  const selectedIds = new Set(selected.map(row => row.id)),
    decisions = candidates
      .map(row => ({
        rowId: row.id,
        reasons:
          collisionMap.get(row.id) ??
          (!selectedIds.has(row.id) ? ["bounded_recovery_target"] : []),
      }))
      .filter(x => x.reasons.length),
    trainText = jsonl(trainRows),
    metadataText = jsonl(rowMetadata),
    heldoutText = jsonl(intentHeldoutRows),
    hashes = {
      train: sha256(trainText),
      rowMetadata: sha256(metadataText),
      intentHeldout: sha256(heldoutText),
    };
  const taskCounts = count(rowMetadata.map(x => x.task)),
    familyCounts = count(rowMetadata.map(x => x.familyId)),
    statusCounts = count(rowMetadata.map(x => x.status)),
    stageCounts = count(rowMetadata.map(x => x.stage)),
    semanticCounts = count(rowMetadata.map(x => x.semanticLabel)),
    collisionCounts = count(decisions.flatMap(x => x.reasons)),
    controlSuccess = controls.filter(x => x.matched).length;
  const audit = {
    schema: "retrace.training-v4-audit.v1",
    sourceFiles: [...FROZEN_FILES],
    frozenHeldout: {
      rows: intentHeldoutRows.length,
      sha256: hashes.intentHeldout,
      semanticFamilies: [
        ...new Set(intentHeldoutRows.map(x => x.familyId)),
      ].sort(),
      frozenBeforeAdaptation: true,
      sentToAdaption: false,
    },
    crossSplitScreening: {
      exactPromptOverlapsWithFrozenHeldouts: decisions.filter(x =>
        x.reasons.includes("heldout_exact_prompt_overlap")
      ).length,
      structuralPromptOverlapsWithFrozenHeldouts: decisions.filter(x =>
        x.reasons.includes("heldout_structural_prompt_overlap")
      ).length,
      structuralSignatureOverlapsWithFrozenHeldouts: decisions.filter(x =>
        x.reasons.includes("heldout_structural_signature_overlap")
      ).length,
      conflictingSemanticLabels: decisions.filter(x =>
        x.reasons.includes("conflicting_completion")
      ).length,
      duplicateStructuralSignaturesWithinTrain: decisions.filter(x =>
        x.reasons.includes("duplicate_structural_signature_within_train")
      ).length,
      retainedTrainRowsWithAnyHeldoutOverlap: 0,
      heldoutRowsImported: 0,
      sourceBytesRewritten: false,
      functions: [
        "shared/dataHygiene.exactPromptFingerprint",
        "shared/dataHygiene.structuralPromptFingerprint",
        "shared/dataHygiene.structuralSignature",
      ],
    },
    collisionReasonCounts: collisionCounts,
    intentLabels: {
      authoredRows: authored.length,
      eligibleRows: eligibleIntent.length,
      schemaValidRows: authored.length,
      preservationPassedRows: authored.length,
      statusConsistencyPassedRows: authored.length,
      expectedStatusCounts: count(cases.map(x => x.expected.status)),
      semanticLabels: semanticCounts,
      rulesControl: {
        rows: controls.length,
        matched: controlSuccess,
        successRate: controlSuccess / controls.length,
        byFamily: Object.fromEntries(
          families.map(([familyId]) => {
            const values = controls.filter(x => x.familyId === familyId);
            return [
              familyId,
              {
                rows: values.length,
                matched: values.filter(x => x.matched).length,
                authoredStatuses: count(values.map(x => x.authoredStatus)),
                controlStatuses: count(values.map(x => x.controlStatus)),
              },
            ];
          })
        ),
        limitation:
          "The deterministic parser is a separately measured control, not the authored label source; it can clarify or reject natural corrections and idiomatic expressions intentionally labeled as valid drafts.",
      },
    },
    recoveryGold: {
      sourceProfileVersion: profile.manifest.version,
      sourceManifestSeed: profile.manifest.seed,
      sourceRows: source.length,
      strictSchemaRows: checks.length,
      activeStateRows: checks.length,
      statusConsistencyRows: checks.length,
      preservationRows: checks.length,
      runtimeGoldGeneratedBy:
        "server/agent/datasetProfiles.ts via executeRecovery and deterministicProposal",
      note: "Runtime gold is structurally rechecked here; this is not human annotation or an independent benchmark.",
    },
    boundedRecoverySelection: {
      sourceRows: source.length,
      selectedRows: selectedRecovery.length,
      requestedRows: o.recoveryRows,
      siblingPairGroupsKeptWhole: true,
      selectedSourceRowsAllTrainFamily: selectedRecovery.every(
        x => x.split === "train"
      ),
    },
    selectedRows: selected.length,
    rowMetadataRows: rowMetadata.length,
    allSelectedPromptsUnique:
      new Set(trainRows.map(x => x.prompt)).size === trainRows.length,
    allSelectedStructuralSignaturesUnique:
      new Set(rowMetadata.map(x => x.structuralSignature)).size ===
      rowMetadata.length,
    originalSyntheticProgrammaticProvenance: true,
    humanReviewPerformed: false,
    adaptiveDataProcessed: false,
    modelTrained: false,
    readinessGuarantee: false,
  };
  const manifest = {
    schema: "retrace.training-v4-manifest.v1",
    version: "retrace-original-v4-training-bundle-20261207",
    domain: "retrace",
    seed: o.seed,
    counts: {
      train: selected.length,
      intent: eligibleIntent.length,
      recovery: selectedRecovery.length,
      intentHeldout: intentHeldoutRows.length,
      rowMetadata: rowMetadata.length,
    },
    taskCounts,
    familyCounts,
    statusCounts,
    stageCounts,
    semanticCounts,
    hashes,
    files: {
      train: {
        path: "train.jsonl",
        rows: trainRows.length,
        sha256: hashes.train,
        fields: ["prompt", "completion"],
      },
      rowMetadata: {
        path: "rowmetadata.jsonl",
        rows: rowMetadata.length,
        sha256: hashes.rowMetadata,
      },
      intentHeldout: {
        path: "intent-heldout.jsonl",
        rows: intentHeldoutRows.length,
        sha256: hashes.intentHeldout,
      },
      audit: { path: "audit.json" },
    },
    importContract: {
      flatStringColumnsOnly: true,
      allowedFields: ["prompt", "completion"],
      metadataIncludedInImport: false,
      heldoutIncludedInImport: false,
      completionEncoding:
        "JSON object serialized as a UTF-8 string; preserve it as text",
    },
    adaptionImportBlueprint: {
      suggestion:
        "Use prompt and completion as string columns; preserve prompt text exactly and return strict completion JSON, then parse and validate generated targets against the original cases and versioned schemas.",
      promptColumn: "prompt",
      completionColumn: "completion",
      metadataJoinKey:
        "Exact unchanged prompt SHA-256 joined locally to rowmetadata.jsonl; the flat import has no row ID. Fail closed if linkage changes; never upload heldout metadata.",
      heldoutPolicy:
        "intent-heldout.jsonl is frozen evaluation-only and is not sent to Adaption",
      quoteRequiredBeforePaidRun: true,
    },
    status: {
      exportStatus: "review_required",
      trainingReadiness: "not_training_ready",
      humanSemanticLabelReview: "not_performed",
      adaptiveData: "not_processed",
      effectiveAdaptiveDataRows: null,
      modelTraining: "not_started",
      checkpoint: null,
      readinessGuarantee: false,
      independentBenchmarkClaim: false,
    },
    warnings: [
      "Original rows are synthetic and programmatically authored; labels are not human validated.",
      "The deterministic rules control is reported separately and is not the authored label source.",
      "Recovery rows are runtime-generated active train-family gold proposals, not human annotations.",
      "The v4 intent holdout is generator-authored and frozen locally, not an externally independent benchmark.",
      "Adaptive Data processing, effective counts, AutoScientist runs, model training, inference integration, and release remain unperformed.",
      "No readiness guarantee or model improvement claim is made.",
    ],
  };
  return { trainRows, rowMetadata, intentHeldoutRows, manifest, audit };
}
export const v4Defaults = {
  seed: DEFAULT_SEED,
  intentPerFamily: DEFAULT_INTENT_PER_FAMILY,
  recoveryRows: DEFAULT_RECOVERY_ROWS,
  intentFamilies: families.length,
};
