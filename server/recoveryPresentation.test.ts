import { describe, expect, it } from "vitest";
import { isApprovalBlocked } from "../client/src/lib/recoveryPresentation";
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

describe("Recovery presentation authority boundary", () => {
  it("has no approval affordance before a session exists", () => {
    expect(isApprovalBlocked(null)).toBe(false);
    expect(isApprovalBlocked(publicState(createRecovery(config())))).toBe(
      false
    );
  });
  it("recognizes a real runtime approval block and clears it after approval", () => {
    const session = createRecovery(config());
    reviseRecovery(session, 10);
    executeRecovery(session, deterministicProposal(session));
    const blocked = executeRecovery(session, deterministicProposal(session));
    expect(blocked.accepted).toBe(false);
    expect(blocked.state.ledger.at(-1)?.kind).toBe("validator_result");
    expect(isApprovalBlocked(blocked.state)).toBe(true);
    approveRecovery(session, session.version);
    expect(isApprovalBlocked(publicState(session))).toBe(false);
  });
  it("does not offer approval for an irreversible evidence handoff", () => {
    const session = createRecovery(
      config({ lookupAvailable: false, idempotent: false })
    );
    reviseRecovery(session, 10);
    const result = executeRecovery(session, deterministicProposal(session));
    expect(result.state.status).toBe("human_review");
    expect(result.state.approvalRequired).toBe(true);
    expect(isApprovalBlocked(result.state)).toBe(false);
  });
  it("does not offer approval after a step budget is exhausted", () => {
    const session = createRecovery(config());
    for (let index = 0; index < 12; index++)
      executeRecovery(session, {
        ...deterministicProposal(session),
        stateVersion: 999,
      });
    const result = executeRecovery(session, deterministicProposal(session));
    expect(result.state.status).toBe("human_review");
    expect(isApprovalBlocked(result.state)).toBe(false);
  });
});
