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

/** Labels are derived from real request/runtime state, never a timed fake progress loop. */
export function recoveryActivityLabel(
  state: RecoveryState | null,
  busy: string | null
): string {
  if (busy) return `Request in progress · ${busy.replaceAll("-", " ")}`;
  if (!state) return "Waiting for a session";
  if (isApprovalBlocked(state)) return "Stopped · human approval required";
  if (state.status === "complete") return "Runtime certified complete";
  if (state.status === "human_review")
    return "Handed off · no automated continuation";
  if (state.status === "unknown") return "Unresolved · inspect the evidence";
  return "Ready · awaiting your next action";
}
