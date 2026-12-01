import crypto from "node:crypto";
import type {
  Engine,
  PolicyRecord,
  Recommendation,
  ScamType,
  TriageInput,
  TriageResult,
} from "@shared/workbench";
import { invokeLLM } from "../_core/llm";
import { KAVACH_MODEL, triageJsonSchema, triagePrompt, triageModelSchema } from "../../prompts/kavach";

const MODEL_TIMEOUT_MS = 60_000;

export const policyRecords: PolicyRecord[] = [
  {
    id: "RBI-UEBT-2017-P6-THIRD-PARTY-3-WORKING-DAYS",
    title: "Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions",
    sourceUrl: "https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336",
    locator: "paragraph 6(b)(ii), paragraph 8",
    effectiveFrom: "2017-07-06",
    effectiveTo: "2026-12-31",
    entity: "commercial_bank",
    summary: "2017 third-party-breach route: customer notification within three working days of receiving bank communication, subject to stated conditions.",
  },
  {
    id: "RBI-CB-RBC-2026-76M-5-CALENDAR-DAYS",
    title: "Commercial Banks Responsible Business Conduct Third Amendment Directions 2026",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13543",
    locator: "paragraph 76M",
    effectiveFrom: "2027-01-01",
    effectiveTo: null,
    entity: "commercial_bank",
    summary: "Distinct future-dated commercial-bank route for transactions on or after 2027-01-01, including the specified five-calendar-day condition and bank-policy process.",
  },
];

type Redaction = { type: string; count: number };

const replacePattern = (input: string, pattern: RegExp, type: string, counters: Map<string, number>, replacement?: (match: string, index: number) => string): string =>
  input.replace(pattern, (match, ...args) => {
    if (replacement) return replacement(match, Number(args.at(-1) ?? 0));
    const next = (counters.get(type) ?? 0) + 1;
    counters.set(type, next);
    return `[${type}_${String(next).padStart(2, "0")}]`;
  });

export function redactComplaint(complaint: string): { redacted: string; redactions: Redaction[] } {
  const counters = new Map<string, number>();
  let redacted = String(complaint).slice(0, 10_000);
  // Order matters: email before VPA, labelled account/card values before Aadhaar/card digit identifiers.
  redacted = replacePattern(redacted, /\bhttps?:\/\/[^\s<>]+/gi, "URL", counters);
  redacted = replacePattern(redacted, /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "EMAIL", counters);
  redacted = replacePattern(redacted, /\b(?:[a-z0-9._-]+)@[a-z0-9.-]+\b/gi, "VPA", counters);
  redacted = replacePattern(redacted, /\b(?:account|a\/c|acct|card|debit|credit)\s*(?:no\.?|number|#)?\s*[:\-]?\s*\d{8,19}\b/gi, "BANK_ID", counters, match => {
    const next = (counters.get("BANK_ID") ?? 0) + 1;
    counters.set("BANK_ID", next);
    return match.replace(/\d{8,19}/, `[BANK_ID_${String(next).padStart(2, "0")}]`);
  });
  redacted = replacePattern(redacted, /(?<!\d)\+91[\s-]?[6-9](?:[\s-]?\d){9}(?!\d)/g, "PHONE", counters);
  redacted = replacePattern(redacted, /(?<!\d)[6-9](?:[\s-]?\d){9}(?!\d)/g, "PHONE", counters);
  redacted = replacePattern(redacted, /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "AADHAAR", counters);
  redacted = replacePattern(redacted, /\b(?:\d[ -]*?){13,19}\b/g, "CARD", counters);
  return {
    redacted,
    redactions: [...counters.entries()].map(([type, count]) => ({ type, count })),
  };
}

export type TriageInputWithoutEngine = Omit<TriageInput, "engine">;

export const dateOnly = (value: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export const applicablePolicies = (input: TriageInput | TriageInputWithoutEngine): PolicyRecord[] => {
  if (input.entity !== "commercial_bank" || !dateOnly(input.transactionDate)) return [];
  if (input.authorised === "yes" && /coerc|threat|digital\s*arrest|impersonat|scam|fraud/i.test(input.complaint)) return [];
  return policyRecords.filter(record => input.transactionDate >= record.effectiveFrom && (!record.effectiveTo || input.transactionDate <= record.effectiveTo));
};

const scamFromText = (text: string): ScamType => {
  const lower = text.toLowerCase();
  if (/digital\s*arrest|police\s*officer|video\s*call.*court|cbi|ed notice/.test(lower)) return "DIGITAL_ARREST";
  if (/kyc|know your customer|pan\s*update|account.*block|bank.*verify/.test(lower)) return "KYC_IMPERSONATION";
  if (/qr|refund|scan.*receive|collect request|upi collect/.test(lower)) return "QR_REFUND";
  if (/merchant|shop|invoice|grocery|salary|subscription|restaurant|order delivered|purchase/.test(lower) && !/scam|fraud|unauthori[sz]ed|otp|threat/.test(lower)) return "LEGITIMATE_MERCHANT";
  return "UNKNOWN";
};

const recommendationFor = (scamType: ScamType, input: TriageInput): Recommendation => {
  if (scamType === "LEGITIMATE_MERCHANT") return "NO_ACTION_RECOMMENDED";
  if (scamType === "UNKNOWN" || input.authorised === "unknown") return "ESCALATE_HUMAN";
  if (scamType === "DIGITAL_ARREST" || scamType === "KYC_IMPERSONATION" || scamType === "QR_REFUND") return "HOLD_REVIEW_RECOMMENDED";
  return "ESCALATE_HUMAN";
};

export const missingEvidenceFor = (
  input: TriageInput | TriageInputWithoutEngine,
  policies: PolicyRecord[] = applicablePolicies(input),
  scamType: ScamType = scamFromText(redactComplaint(input.complaint).redacted),
): string[] => {
  const missing: string[] = [];
  if (!dateOnly(input.transactionDate)) missing.push("transaction_date");
  if (!dateOnly(input.bankCommunicationDate)) missing.push("bank_communication_timestamp");
  if (!dateOnly(input.notificationDate)) missing.push("customer_notification_timestamp");
  if (input.entity !== "commercial_bank") missing.push("applicable_commercial_bank_entity_scope");
  if (!policies.length) missing.push("applicable_policy_version");
  if (input.authorised !== "no") missing.push("evidence_of_unauthorised_ebt");
  if (!/caller|impersonat|scam|fraud|qr|kyc|digital\s*arrest|unauthor/i.test(input.complaint)) missing.push("evidence_of_third_party_breach");
  if (scamType === "UNKNOWN") missing.push("scam_pattern_evidence");
  if (input.authorised === "unknown") missing.push("customer_authorisation_status");
  return [...new Set(missing)];
};

const draftReply = (language: TriageInput["language"], scamType: ScamType): string => {
  const label = scamType === "LEGITIMATE_MERCHANT" ? "No action is recommended by this simulation." : "This is a draft for a human reviewer; no account action has been taken.";
  if (language === "Kannada") return `ಮಾನವ ಪರಿಶೀಲನೆಗಾಗಿ ಕರಡು ಮಾತ್ರ. ${label}`;
  if (language === "Hinglish") return `Human review ke liye draft hai. ${label}`;
  return `Draft for human review only. ${label}`;
};

const sanitizeOutput = (value: string): string => redactComplaint(value).redacted.slice(0, 20_000);

export async function triageComplaint(input: TriageInput): Promise<TriageResult> {
  const redacted = redactComplaint(input.complaint);
  const policies = applicablePolicies(input);
  const deterministicScam = scamFromText(redacted.redacted);
  let scamType: ScamType = deterministicScam;
  let proposedRecommendation: Recommendation = recommendationFor(deterministicScam, input);
  let rawOutput = JSON.stringify({ scamType, recommendation: proposedRecommendation, policyIds: policies.map(policy => policy.id) });
  let model: string | null = null;
  const started = Date.now();

  if (input.engine !== "deterministic") {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
    try {
      const response = await invokeLLM({
        model: KAVACH_MODEL,
        messages: [{ role: "system", content: triagePrompt(input, redacted.redacted, policies, input.engine) }],
        outputSchema: triageJsonSchema,
        reasoning: { effort: "low" },
        max_completion_tokens: 800,
        signal: controller.signal,
      });
      const content = response.choices?.[0]?.message?.content;
      rawOutput = sanitizeOutput(typeof content === "string" ? content : (content ?? []).map(part => part.type === "text" ? part.text : "").join("\n"));
      let decoded: unknown;
      try { decoded = JSON.parse(rawOutput); } catch { throw new Error("KAVACH model output was not JSON"); }
      const parsed = triageModelSchema.safeParse(decoded);
      if (!parsed.success) throw new Error("KAVACH model output failed schema");
      scamType = parsed.data.scamType;
      proposedRecommendation = parsed.data.scamType === "LEGITIMATE_MERCHANT" ? "NO_ACTION_RECOMMENDED" : parsed.data.recommendation;
      model = response.model || KAVACH_MODEL;
    } finally {
      clearTimeout(timeout);
    }
  }

  const missingEvidence = missingEvidenceFor(input, policies, scamType);
  const policyIds = new Set(policies.map(policy => policy.id));
  const modelCitationIds = (() => {
    try {
      const decoded = JSON.parse(rawOutput) as { policyIds?: unknown };
      return Array.isArray(decoded.policyIds) ? decoded.policyIds.filter((id): id is string => typeof id === "string") : [];
    } catch { return []; }
  })();
  const unsupportedCitation = modelCitationIds.some(id => !policyIds.has(id));
  const legitimate = scamType === "LEGITIMATE_MERCHANT";
  const recommendation: Recommendation = unsupportedCitation || missingEvidence.length > 0 || input.entity !== "commercial_bank"
    ? "ESCALATE_HUMAN"
    : legitimate
      ? "NO_ACTION_RECOMMENDED"
      : proposedRecommendation;
  const gateReason = unsupportedCitation
    ? "Unsupported policy citation; escalated without external action."
    : missingEvidence.length > 0
      ? "Required evidence, date scope, or entity applicability is unresolved; human review required."
      : legitimate
        ? "Legitimate-merchant signal does not authorize a freeze or release; human review remains required."
        : "Recommendation is a bounded simulation output; human approval is required for any consequential action.";

  return {
    caseId: `KAVACH-${crypto.randomUUID()}`,
    redactedComplaint: redacted.redacted,
    redactions: redacted.redactions,
    scamType,
    recommendation,
    proposedRecommendation,
    missingEvidence,
    policyRefs: unsupportedCitation ? [] : policies,
    confidenceStatus: "UNCALIBRATED",
    humanRequired: true,
    externalActionTaken: false,
    victimReply: draftReply(input.language, scamType),
    rationale: `Bounded ${scamType} classification from redacted synthetic complaint; no legal-liability determination.`,
    gateReason,
    rawOutput: sanitizeOutput(rawOutput),
    engine: input.engine,
    model,
    latencyMs: Date.now() - started,
    evidenceIds: policies.map(policy => policy.id),
  };
}

// Dataset evaluation imports a narrow adapter name so it can remain decoupled from the HTTP route.
export const triage = triageComplaint;
