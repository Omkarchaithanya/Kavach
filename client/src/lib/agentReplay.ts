export const replayStages = [
  {
    label: "Read intent",
    title: "Change desks. Preserve everything else.",
    detail:
      "Human revision: ten desks, not twenty. The chairs and delivery remain in scope.",
    event: "Intent scoped",
    evidence: "Human revision · synthetic",
    operation: "DRAFT INTENT",
    result: "10 desks · 20 chairs · delivery unchanged",
  },
  {
    label: "Find evidence",
    title: "A timeout is not proof of failure.",
    detail:
      "The replay checks an authoritative order receipt before proposing another order.",
    event: "Receipt inspected",
    evidence: "receipt-demo-01 · order exists",
    operation: "VERIFY EFFECT",
    result: "Original desk order confirmed · 20 desks",
  },
  {
    label: "Bound proposal",
    title: "Amend the desks. Not the whole workflow.",
    detail:
      "The illustrative proposal changes only the confirmed desk order. No retry or duplicate order is proposed.",
    event: "Proposal prepared",
    evidence: "Human revision + receipt-demo-01",
    operation: "AMEND ORDER",
    result: "Proposed quantity: 10 · preserve chairs + delivery",
  },
  {
    label: "Validate scope",
    title: "The runtime checks the boundary.",
    detail:
      "The replay illustrates a scope check and a required human checkpoint. A model proposal cannot approve itself.",
    event: "Approval gate reached",
    evidence: "Synthetic scope check · version-bound",
    operation: "REQUIRE REVIEW",
    result: "Within illustrated scope · not authorized to execute",
  },
  {
    label: "Human review",
    title: "The agent stops. You decide.",
    detail:
      "The demonstration ends at human review. Use the actual simulator to inspect a real one-use checkpoint and approve or reject a simulated transition.",
    event: "Waiting for a human",
    evidence: "No approval granted · no action executed",
    operation: "AWAIT APPROVAL",
    result: "Replay complete · external actions: none",
  },
] as const;

export const finalReplayStage = replayStages.length - 1;
export function nextReplayStage(stage: number) {
  return Math.min(finalReplayStage, Math.max(0, stage + 1));
}
export function clampReplayStage(stage: number) {
  return Math.min(finalReplayStage, Math.max(0, Math.round(stage)));
}
