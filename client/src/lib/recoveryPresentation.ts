import type { RecoveryState } from "@shared/workbench";

/** Public ledger cues distinguish an approval block from a terminal handoff. */
export function isApprovalBlocked(state: RecoveryState | null): boolean {
  if (!state || state.status !== "human_review" || !state.approvalRequired)
    return false;
  const boundary = [...state.ledger]
    .reverse()
    .find(event =>
      [
        "approval_required",
        "runtime_approval",
        "human_escalation",
        "budget_exhausted",
      ].includes(event.kind)
    );
  return boundary?.kind === "approval_required";
}
