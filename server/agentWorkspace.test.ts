import { describe, expect, it } from "vitest";
import {
  clampReplayStage,
  finalReplayStage,
  nextReplayStage,
  replayStages,
} from "../client/src/lib/agentReplay";
import { recoveryActivityLabel } from "../client/src/lib/recoveryPresentation";
import {
  approveRecovery,
  createRecovery,
  deterministicProposal,
  executeRecovery,
  publicState,
  reviseRecovery,
} from "./agent/recovery";
import type { SimulatorConfig } from "../shared/workbench";

const config = (overrides: Partial<SimulatorConfig> = {}): SimulatorConfig => ({
  committed: true,
  lookupAvailable: true,
  idempotent: true,
  amendmentAvailable: true,
  approvalRequired: true,
  originalDesks: 20,
  chairs: 20,
  ...overrides,
});

describe("Synthetic replay has no execution or approval transition", () => {
  it("contains an inspectable five-stage intent-to-human-review explanation", () => {
    expect(replayStages.map(stage => stage.label)).toEqual([
      "Read intent",
      "Find evidence",
      "Bound proposal",
      "Validate scope",
      "Human review",
    ]);
    expect(replayStages.at(-1)?.operation).toBe("AWAIT APPROVAL");
    expect(replayStages.at(-1)?.evidence).toContain("No approval granted");
  });
  it("stops at the human boundary and never wraps to execution", () => {
    let stage = 0;
    for (let i = 0; i < 20; i++) stage = nextReplayStage(stage);
    expect(stage).toBe(finalReplayStage);
    expect(nextReplayStage(finalReplayStage)).toBe(finalReplayStage);
  });
  it("bounds manual stage selection", () => {
    expect(clampReplayStage(-10)).toBe(0);
    expect(clampReplayStage(100)).toBe(finalReplayStage);
    expect(clampReplayStage(2.3)).toBe(2);
  });
});

describe("Actual activity labels stay tied to runtime state", () => {
  it("does not show fake activity before a user operation", () => {
    expect(recoveryActivityLabel(null, null)).toBe("Waiting for a session");
    expect(
      recoveryActivityLabel(publicState(createRecovery(config())), null)
    ).toBe("Ready · awaiting your next action");
  });
  it("names the actual pending request without claiming a model result", () => {
    expect(recoveryActivityLabel(null, "start")).toBe(
      "Request in progress · start"
    );
    expect(recoveryActivityLabel(null, "confirm-intent")).toBe(
      "Request in progress · confirm intent"
    );
  });
  it("labels a real approval stop separately from readiness after a human approval", () => {
    const session = createRecovery(config());
    reviseRecovery(session, 10);
    executeRecovery(session, deterministicProposal(session));
    const blocked = executeRecovery(session, deterministicProposal(session));
    expect(recoveryActivityLabel(blocked.state, null)).toBe(
      "Stopped · human approval required"
    );
    approveRecovery(session, session.version);
    expect(recoveryActivityLabel(publicState(session), null)).toBe(
      "Ready · awaiting your next action"
    );
  });
  it("does not describe a terminal handoff as an approvable step", () => {
    const session = createRecovery(
      config({ lookupAvailable: false, idempotent: false })
    );
    reviseRecovery(session, 10);
    const result = executeRecovery(session, deterministicProposal(session));
    expect(recoveryActivityLabel(result.state, null)).toBe(
      "Handed off · no automated continuation"
    );
  });
});
