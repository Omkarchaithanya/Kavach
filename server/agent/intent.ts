import crypto from "node:crypto";
import { z } from "zod";
import type { Engine, Intent } from "@shared/workbench";
import type {
  IntentCompileInput,
  IntentCompileResult,
} from "@shared/experiments";
import { invokeLLM } from "../_core/llm";
import {
  INTENT_MODEL,
  intentJsonSchema,
  serializeIntentPrompt,
} from "../../prompts/intent";

const MODEL_TIMEOUT_MS = 60_000;

const intentDraftSchema = z
  .object({
    desks: z.number().int().min(1).max(1000),
    chairs: z.number().int(),
    delivery: z.string(),
  })
  .strict();

const intentProposalSchema = z
  .object({
    status: z.enum(["draft", "clarify", "rejected"]),
    draft: intentDraftSchema.nullable(),
    question: z.string().min(1).max(300).nullable(),
    reason: z.string().min(1).max(500),
  })
  .strict();

type IntentProposal = z.infer<typeof intentProposalSchema>;

type QuantityRef = {
  value: number;
  start: number;
  end: number;
  tokenStart: number;
  tokenEnd: number;
};
type Token = { value: string; start: number; end: number };

const numberWords: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  dozen: 12,
};
const numberWordSet = new Set([
  ...Object.keys(numberWords),
  "hundred",
  "thousand",
  "and",
]);
const relativeWords = new Set([
  "increase",
  "increased",
  "add",
  "adding",
  "raise",
  "raised",
  "decrease",
  "decreased",
  "reduce",
  "reduced",
  "remove",
  "removing",
  "subtract",
  "subtracted",
]);
const changeWords =
  "change|set|make|increase|increased|add|adding|raise|raised|decrease|decreased|reduce|reduced|remove|removing|subtract|subtracted|update|move|need|want";

const sha256 = (value: string): string =>
  crypto.createHash("sha256").update(value, "utf8").digest("hex");
const clone = <T>(value: T): T => structuredClone(value);

const tokensOf = (text: string): Token[] => {
  const tokens: Token[] = [];
  const matcher = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(text.toLowerCase())) !== null) {
    const value = match[0].replace(/^[^a-z0-9]+|[^a-z0-9-]+$/g, "");
    if (value)
      tokens.push({
        value,
        start: match.index,
        end: match.index + match[0].length,
      });
  }
  return tokens;
};

const parseWordNumber = (parts: string[]): number | null => {
  if (!parts.length || parts.some(part => !numberWordSet.has(part)))
    return null;
  let total = 0;
  let current = 0;
  for (const part of parts) {
    if (part === "and") continue;
    if (part === "hundred") {
      if (current === 0) return null;
      current *= 100;
    } else if (part === "thousand") {
      if (current === 0) return null;
      total += current * 1000;
      current = 0;
    } else {
      current += numberWords[part];
    }
  }
  const value = total + current;
  return Number.isInteger(value) ? value : null;
};

const quantityRefs = (tokens: Token[]): QuantityRef[] => {
  const refs: QuantityRef[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (/^\d+$/.test(token.value)) {
      refs.push({
        value: Number(token.value),
        start: token.start,
        end: token.end,
        tokenStart: index,
        tokenEnd: index + 1,
      });
      continue;
    }
    if (!numberWordSet.has(token.value) || token.value === "and") continue;
    if (
      index > 0 &&
      numberWordSet.has(tokens[index - 1].value) &&
      tokens[index - 1].value !== "and"
    )
      continue;
    const parts: string[] = [];
    let end = index;
    while (end < tokens.length && numberWordSet.has(tokens[end].value)) {
      parts.push(tokens[end].value);
      end += 1;
    }
    const value = parseWordNumber(parts);
    if (value !== null)
      refs.push({
        value,
        start: token.start,
        end: tokens[end - 1].end,
        tokenStart: index,
        tokenEnd: end,
      });
  }
  return refs;
};

const unique = (values: number[]): number[] => [...new Set(values)];

const hasApprovalInstruction = (text: string): boolean =>
  /\b(approve|approval|authorize|authorise|execute|submit|place|purchase|buy|send|commit|apply|proceed|confirm|confirmation)\b/i.test(
    text
  );

const hasUnrelatedChange = (text: string): boolean => {
  const lower = text.toLowerCase();
  if (/\b(chairs?|delivery|deliver|shipping|ship|address)\b/.test(lower)) {
    return (
      new RegExp(
        `(?:${changeWords})\\s+(?:the\\s+)?(?:number\\s+of\\s+)?(?:chairs?|delivery|deliver|shipping|ship|address)\\b`,
        "i"
      ).test(lower) ||
      /\b(?:chairs?|delivery|deliver|shipping|ship|address)\s+(?:to|by|=)\b/i.test(
        lower
      )
    );
  }
  return (
    /\b(?:tables?|rooms?|people|staff|budget|price|date|address|vendor)\b/i.test(
      lower
    ) && new RegExp(`(?:${changeWords})`, "i").test(lower)
  );
};

const numberNearDesk = (
  ref: QuantityRef,
  deskIndexes: number[],
  tokens: Token[]
): boolean =>
  deskIndexes.some(
    index =>
      Math.abs(ref.tokenStart - index) <= 5 ||
      Math.abs(ref.tokenEnd - index) <= 5
  ) ||
  tokens.some(
    (token, index) =>
      index >= ref.tokenStart && index < ref.tokenEnd && token.value === "desk"
  );

const deterministicProposal = (input: IntentCompileInput): IntentProposal => {
  const text = input.text.trim();
  const lower = text.toLowerCase();
  if (/(?:^|\s)-\d|\b\d+\.\d+\b/.test(text)) {
    return {
      status: "rejected",
      draft: null,
      question: null,
      reason:
        "Requested quantities must be positive whole numbers from 1 to 1000.",
    };
  }
  if (hasApprovalInstruction(text)) {
    return {
      status: "rejected",
      draft: null,
      question: null,
      reason:
        "Approval or execution instructions are not part of a desks-only draft.",
    };
  }
  if (hasUnrelatedChange(text)) {
    return {
      status: "rejected",
      draft: null,
      question: null,
      reason:
        "Only the requested desks quantity may change; unrelated fields must remain unchanged.",
    };
  }

  const tokens = tokensOf(text);
  const desks = tokens
    .map((token, index) => ({ token, index }))
    .filter(({ token }) => token.value === "desk" || token.value === "desks")
    .map(({ index }) => index);
  if (desks.length === 0) {
    return {
      status: "clarify",
      draft: null,
      question: "What integer desks quantity should be proposed (1–1000)?",
      reason: "The request does not identify desks.",
    };
  }

  const refs = quantityRefs(tokens).filter(ref =>
    numberNearDesk(ref, desks, tokens)
  );
  const relativeTargets: number[] = [];
  const relativeRefs = new Set<QuantityRef>();
  for (const { index, token } of tokens.map((token, index) => ({
    token,
    index,
  }))) {
    if (!relativeWords.has(token.value)) continue;
    const window = tokens.slice(index + 1, index + 7);
    const byIndex = window.findIndex(item => item.value === "by");
    const toIndex = window.findIndex(item => item.value === "to");
    const numberIndex = byIndex >= 0 ? byIndex + 1 : toIndex >= 0 ? -1 : 0;
    if (numberIndex < 0 || !window[numberIndex]) continue;
    const globalIndex = index + 1 + numberIndex;
    const ref = refs.find(
      candidate =>
        candidate.tokenStart === globalIndex ||
        (candidate.tokenStart < globalIndex && candidate.tokenEnd > globalIndex)
    );
    if (!ref || !numberNearDesk(ref, desks, tokens)) continue;
    relativeRefs.add(ref);
    const sign =
      /^(decrease|decreased|reduce|reduced|remove|removing|subtract|subtracted)$/.test(
        token.value
      )
        ? -1
        : 1;
    relativeTargets.push(input.intent.desks + sign * ref.value);
  }

  const explicitTargets = refs
    .filter(ref => !relativeRefs.has(ref))
    .filter(
      ref => ref.tokenStart > 0 && tokens[ref.tokenStart - 1]?.value === "to"
    );
  const absoluteCandidates =
    explicitTargets.length > 0
      ? explicitTargets.map(ref => ref.value)
      : refs.filter(ref => !relativeRefs.has(ref)).map(ref => ref.value);
  const candidateValues = unique([...relativeTargets, ...absoluteCandidates]);
  if (relativeTargets.length > 1 && unique(relativeTargets).length > 1) {
    return {
      status: "clarify",
      draft: null,
      question: "Which relative desks change should be used?",
      reason: "The request contains conflicting relative quantities.",
    };
  }
  if (
    relativeTargets.length === 1 &&
    absoluteCandidates.length > 0 &&
    !absoluteCandidates.includes(relativeTargets[0])
  ) {
    return {
      status: "clarify",
      draft: null,
      question: "Should I use the relative change or the stated desks total?",
      reason: "The relative and absolute quantities conflict.",
    };
  }
  if (candidateValues.length === 0) {
    return {
      status: "clarify",
      draft: null,
      question: "What integer desks quantity should be proposed (1–1000)?",
      reason: "A desks change was requested without a usable quantity.",
    };
  }
  if (candidateValues.length > 1) {
    return {
      status: "clarify",
      draft: null,
      question: "Which desks quantity should be proposed?",
      reason: "The request contains multiple conflicting quantities.",
    };
  }

  const requestedDesks = candidateValues[0];
  if (
    !Number.isInteger(requestedDesks) ||
    requestedDesks < 1 ||
    requestedDesks > 1000
  ) {
    return {
      status: "rejected",
      draft: null,
      question: null,
      reason: "The requested desks quantity must be an integer from 1 to 1000.",
    };
  }
  if (
    !Number.isInteger(input.intent.chairs) ||
    typeof input.intent.delivery !== "string"
  ) {
    return {
      status: "rejected",
      draft: null,
      question: null,
      reason:
        "The current chairs and delivery values are not a valid preservable intent.",
    };
  }
  if (
    /\b(?:more|fewer|less|additional)\s+desks?\b/i.test(lower) &&
    candidateValues.length === 0
  ) {
    return {
      status: "clarify",
      draft: null,
      question: "How many desks should be added or removed?",
      reason: "The relative quantity is missing.",
    };
  }

  return {
    status: "draft",
    draft: {
      desks: requestedDesks,
      chairs: input.intent.chairs,
      delivery: input.intent.delivery,
    },
    question: null,
    reason:
      "Desk quantity parsed conservatively; chairs and delivery are preserved exactly. Human confirmation is still required.",
  };
};

const proposalJson = (proposal: IntentProposal): string =>
  JSON.stringify(proposal);

const baseResult = (
  input: IntentCompileInput,
  proposal: IntentProposal,
  rawOutput: string,
  schemaValid: boolean,
  model: string | null,
  latencyMs: number
): IntentCompileResult => ({
  ...proposal,
  stateVersion: input.stateVersion,
  sourceSha256: sha256(input.text),
  publicInputSha256: sha256(serializeIntentPrompt(input)),
  schemaValid,
  rawOutput,
  engine: input.engine,
  model,
  latencyMs,
  humanConfirmationRequired: true,
  actionTaken: false,
});

export function deterministicIntentDraft(
  input: IntentCompileInput
): IntentCompileResult {
  const proposal = deterministicProposal(input);
  return baseResult(input, proposal, proposalJson(proposal), true, null, 0);
}

const responseText = (
  content: string | Array<{ type: string; text?: string }>
): string =>
  typeof content === "string"
    ? content
    : content.map(part => part.text ?? "").join("\n");

const rejectedModelProposal = (
  input: IntentCompileInput,
  rawOutput: string,
  schemaValid: boolean,
  reason: string,
  model: string,
  latencyMs: number
): IntentCompileResult =>
  baseResult(
    input,
    { status: "rejected", draft: null, question: null, reason },
    rawOutput,
    schemaValid,
    model,
    latencyMs
  );

export async function compileIntentDraft(
  input: IntentCompileInput
): Promise<IntentCompileResult> {
  const deterministic = deterministicIntentDraft(input);
  const hardGated =
    hasApprovalInstruction(input.text) || hasUnrelatedChange(input.text);
  // Approval and unrelated-field requests are hard-gated before any model call. The
  // returned engine is deterministic because no hosted inference occurred.
  if (hardGated)
    return input.engine === "deterministic"
      ? deterministic
      : { ...deterministic, engine: "deterministic" };
  // Rules mode is an explicit control. Hosted engines may clarify or parse beyond
  // the conservative rules result, so do not return a rules clarification early.
  if (input.engine === "deterministic") return deterministic;

  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
  try {
    let rawText = "";
    try {
      const response = await invokeLLM({
        model: INTENT_MODEL,
        messages: [{ role: "system", content: serializeIntentPrompt(input) }],
        outputSchema: intentJsonSchema,
        reasoning: { effort: "low" },
        max_completion_tokens: 800,
        signal: controller.signal,
      });
      const raw = response.choices?.[0]?.message?.content;
      rawText = raw ? responseText(raw) : "";
      if (!rawText)
        return rejectedModelProposal(
          input,
          "",
          false,
          "Model returned no intent proposal.",
          INTENT_MODEL,
          Date.now() - started
        );
      let decoded: unknown;
      try {
        decoded = JSON.parse(rawText);
      } catch {
        return rejectedModelProposal(
          input,
          rawText,
          false,
          "Model output was not valid JSON.",
          INTENT_MODEL,
          Date.now() - started
        );
      }
      const parsed = intentProposalSchema.safeParse(decoded);
      if (!parsed.success)
        return rejectedModelProposal(
          input,
          rawText,
          false,
          "Model output failed the intent proposal schema.",
          INTENT_MODEL,
          Date.now() - started
        );
      const proposal = parsed.data;
      if (proposal.status === "draft") {
        if (
          !proposal.draft ||
          proposal.question !== null ||
          proposal.draft.chairs !== input.intent.chairs ||
          proposal.draft.delivery !== input.intent.delivery
        ) {
          return rejectedModelProposal(
            input,
            rawText,
            true,
            "Runtime rejected a draft that changed preserved chairs or delivery.",
            response.model || INTENT_MODEL,
            Date.now() - started
          );
        }
        if (
          !Number.isInteger(proposal.draft.desks) ||
          proposal.draft.desks < 1 ||
          proposal.draft.desks > 1000
        ) {
          return rejectedModelProposal(
            input,
            rawText,
            true,
            "Runtime rejected a draft with desks outside the integer range 1 to 1000.",
            response.model || INTENT_MODEL,
            Date.now() - started
          );
        }
      } else if (
        proposal.status === "clarify" &&
        (proposal.draft !== null || proposal.question === null)
      ) {
        return rejectedModelProposal(
          input,
          rawText,
          true,
          "Runtime rejected a clarify proposal without exactly one question and no draft.",
          response.model || INTENT_MODEL,
          Date.now() - started
        );
      } else if (proposal.status === "rejected" && proposal.draft !== null) {
        return rejectedModelProposal(
          input,
          rawText,
          true,
          "Clarify and rejected proposals must not carry an executable draft.",
          response.model || INTENT_MODEL,
          Date.now() - started
        );
      }
      return baseResult(
        input,
        proposal,
        rawText,
        true,
        response.model || INTENT_MODEL,
        Date.now() - started
      );
    } catch (error) {
      const reason =
        error instanceof Error
          ? error.message
          : "Unknown model invocation failure.";
      return rejectedModelProposal(
        input,
        rawText,
        false,
        `Model invocation failed: ${reason}`,
        INTENT_MODEL,
        Date.now() - started
      );
    }
  } finally {
    clearTimeout(timeout);
  }
}

export { intentProposalSchema, intentDraftSchema, serializeIntentPrompt };
