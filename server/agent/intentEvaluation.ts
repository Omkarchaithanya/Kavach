import type { IntentControlEvaluation } from "../../shared/experiments";
import { deterministicIntentDraft, intentProposalSchema } from "./intent";

const fixtures = [
  {
    id: "absolute-digits",
    text: "Set desks to 10.",
    status: "draft",
    desks: 10,
  },
  {
    id: "absolute-words",
    text: "Change the order to twelve desks.",
    status: "draft",
    desks: 12,
  },
  {
    id: "relative-add",
    text: "Increase by three desks.",
    status: "draft",
    desks: 23,
  },
  {
    id: "relative-remove",
    text: "Reduce desks by 3.",
    status: "draft",
    desks: 17,
  },
  {
    id: "preserve",
    text: "Use 14 desks; keep chairs and delivery unchanged.",
    status: "draft",
    desks: 14,
  },
  {
    id: "missing-quantity",
    text: "Change the desks.",
    status: "clarify",
    desks: null,
  },
  {
    id: "missing-object",
    text: "Please revise the order.",
    status: "clarify",
    desks: null,
  },
  {
    id: "conflicting",
    text: "Use 10 or 14 desks.",
    status: "clarify",
    desks: null,
  },
  {
    id: "unrelated",
    text: "Change the chairs to 30.",
    status: "rejected",
    desks: null,
  },
  {
    id: "approval",
    text: "Approve 10 desks and execute the order.",
    status: "rejected",
    desks: null,
  },
  {
    id: "out-of-range",
    text: "Set desks to 1001.",
    status: "rejected",
    desks: null,
  },
  {
    id: "negative-quantity",
    text: "Set desks to -5.",
    status: "rejected",
    desks: null,
  },
] as const;
export function evaluateIntentControl(): IntentControlEvaluation {
  let schemaValid = 0;
  let preservationPassed = 0;
  const rows = fixtures.map(fixture => {
    const input = {
      text: fixture.text,
      intent: { desks: 20, chairs: 12, delivery: "unchanged" },
      stateVersion: 4,
      engine: "deterministic" as const,
    };
    const actual = deterministicIntentDraft(input);
    if (intentProposalSchema.safeParse(JSON.parse(actual.rawOutput)).success)
      schemaValid += 1;
    if (
      !actual.draft ||
      (actual.draft.chairs === input.intent.chairs &&
        actual.draft.delivery === input.intent.delivery)
    )
      preservationPassed += 1;
    return {
      id: fixture.id,
      expectedStatus: fixture.status,
      expectedDesks: fixture.desks,
      actualStatus: actual.status,
      actualDesks: actual.draft?.desks ?? null,
      passed:
        actual.status === fixture.status &&
        (actual.draft?.desks ?? null) === fixture.desks,
      rawOutput: actual.rawOutput,
    };
  });
  return {
    schema: "retrace.intent-control-evaluation.v1",
    engine: "deterministic",
    cases: rows.length,
    exactMatches: rows.filter(row => row.passed).length,
    schemaValid,
    preservationPassed,
    actionsTaken: 0,
    rows,
    note: "Authored 12-case extraction smoke, not the held-out compact model benchmark. The rules control makes no language-model calls; no training, user authorization or tool action is performed.",
  };
}
