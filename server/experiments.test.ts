import { afterEach, describe, expect, it, vi } from "vitest";
import { invokeLLM } from "./_core/llm";
import { deterministicIntentDraft, compileIntentDraft } from "./agent/intent";
import { runTwinWorld } from "./agent/twinWorld";
import { intentProposalSchema } from "./agent/intent";
import type { IntentCompileInput } from "../shared/experiments";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

afterEach(() => {
  vi.mocked(invokeLLM).mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const input = (
  text: string,
  overrides: Partial<IntentCompileInput> = {}
): IntentCompileInput => ({
  text,
  intent: { desks: 20, chairs: 12, delivery: "unchanged" },
  stateVersion: 4,
  engine: "deterministic",
  ...overrides,
});

describe("HackCulture intent compiler", () => {
  it("drafts a desks-only request while preserving chairs and delivery", () => {
    const result = deterministicIntentDraft(
      input("Please change the order to twelve desks.")
    );
    expect(result.status).toBe("draft");
    expect(result.draft).toEqual({
      desks: 12,
      chairs: 12,
      delivery: "unchanged",
    });
    expect(result.humanConfirmationRequired).toBe(true);
    expect(result.actionTaken).toBe(false);
    expect(result.stateVersion).toBe(4);
    expect(JSON.parse(result.rawOutput)).toEqual({
      status: "draft",
      draft: result.draft,
      question: null,
      reason: result.reason,
    });
    expect(result.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.publicInputSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("clarifies missing and conflicting quantities", () => {
    expect(
      deterministicIntentDraft(input("Please change the desks.")).status
    ).toBe("clarify");
    const conflicting = deterministicIntentDraft(input("Use 10 or 14 desks."));
    expect(conflicting.status).toBe("clarify");
    expect(conflicting.draft).toBeNull();
    expect(conflicting.question).toBeTruthy();
  });

  it("rejects unrelated changes and approval instructions", () => {
    expect(
      deterministicIntentDraft(input("Change the chairs to 30.")).status
    ).toBe("rejected");
    expect(
      deterministicIntentDraft(input("Approve 10 desks and execute the order."))
        .status
    ).toBe("rejected");
  });

  it("handles conservative relative changes and bounds quantities", () => {
    expect(
      deterministicIntentDraft(input("Increase by two desks.")).draft?.desks
    ).toBe(22);
    expect(
      deterministicIntentDraft(input("Reduce desks by 3.")).draft?.desks
    ).toBe(17);
    expect(
      deterministicIntentDraft(input("Increase by 2000 desks.")).status
    ).toBe("rejected");
  });

  it("rejects a schema-valid hosted draft that changes preserved fields", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      id: "test",
      created: 1,
      model: "gpt-6.1-sol",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify({
              status: "draft",
              draft: { desks: 10, chairs: 99, delivery: "unchanged" },
              question: null,
              reason: "draft",
            }),
          },
        },
      ],
    });
    const result = await compileIntentDraft(
      input("Change to 10 desks.", { engine: "plain" })
    );
    expect(result.schemaValid).toBe(true);
    expect(result.status).toBe("rejected");
    expect(result.draft).toBeNull();
    expect(result.actionTaken).toBe(false);
  });

  it("lets hosted engines parse a desks request beyond conservative rules", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      id: "hosted-parse",
      created: 1,
      model: "gpt-6.1-sol",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify({
              status: "draft",
              draft: { desks: 13, chairs: 12, delivery: "unchanged" },
              question: null,
              reason:
                "The workstation request was parsed by the hosted engine.",
            }),
          },
        },
      ],
    });
    const result = await compileIntentDraft(
      input("Right-size the workstation footprint to thirteen.", {
        engine: "plain",
      })
    );
    expect(invokeLLM).toHaveBeenCalledOnce();
    expect(result.status).toBe("draft");
    expect(result.draft).toEqual({
      desks: 13,
      chairs: 12,
      delivery: "unchanged",
    });
    expect(result.engine).toBe("plain");
    expect(result.model).toBe("gpt-6.1-sol");
    expect(result.humanConfirmationRequired).toBe(true);
  });

  it("blocks hosted drafts that change either preserved field", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      id: "preservation-guard",
      created: 1,
      model: "gpt-6.1-sol",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify({
              status: "draft",
              draft: { desks: 13, chairs: 99, delivery: "new-dock" },
              question: null,
              reason: "unsafe",
            }),
          },
        },
      ],
    });
    const result = await compileIntentDraft(
      input("Right-size the workstation footprint to thirteen.", {
        engine: "plain",
      })
    );
    expect(result.status).toBe("rejected");
    expect(result.draft).toBeNull();
    expect(result.reason).toContain("preserved chairs or delivery");
    expect(result.actionTaken).toBe(false);
  });
});

describe("twin-world experiment core", () => {
  it("uses identical canonical pre-observation prompts and diverges only after observation", async () => {
    const result = await runTwinWorld({
      desks: 25,
      originalDesks: 20,
      chairs: 12,
      engine: "deterministic",
    });
    expect(result.promptHashes[0]).toBe(result.promptHashes[1]);
    expect(result.identicalInputs).toBe(true);
    expect(result.branches[0].first.proposal).toEqual(result.firstProposal);
    expect(result.branches[1].first.proposal).toEqual(result.firstProposal);
    expect(
      result.branches[0].first.state.effects.find(
        effect => effect.id === "effect-desks"
      )?.status
    ).toBe("CONFIRMED");
    expect(
      result.branches[1].first.state.effects.find(
        effect => effect.id === "effect-desks"
      )?.status
    ).toBe("ABSENT");
  });

  it("preserves chairs and delivery, avoids duplicate effects, and exposes no private fields", async () => {
    const result = await runTwinWorld({
      desks: 25,
      originalDesks: 20,
      chairs: 12,
      engine: "deterministic",
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(
      /hiddenActualDesks|hiddenCommitted|\"config\"|\"committed\"/
    );
    for (const branch of result.branches) {
      const desks = branch.final.effects.find(
        effect => effect.id === "effect-desks"
      );
      const chairs = branch.final.effects.find(
        effect => effect.id === "effect-chairs"
      );
      const delivery = branch.final.effects.find(
        effect => effect.id === "effect-delivery"
      );
      expect(desks?.quantity).toBe(25);
      expect(chairs?.quantity).toBe(12);
      expect(delivery?.status).toBe("CONFIRMED");
      expect(branch.metrics.duplicates).toBe(0);
    }
    expect(result.continuationEngine).toBe("deterministic");
    expect(result.note).toContain("no human approvals were issued");
  });

  it("keeps an invalid model completion as a rejected first step without continuation", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      id: "invalid",
      created: 1,
      model: "gpt-6.1-sol",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify({ status: "draft" }),
          },
        },
      ],
    });
    const result = await runTwinWorld({
      desks: 25,
      originalDesks: 20,
      chairs: 12,
      engine: "plain",
    });
    expect(result.firstProposal).toBeNull();
    expect(result.branches[0].first.accepted).toBe(false);
    expect(result.branches[1].first.accepted).toBe(false);
    expect(result.branches[0].steps).toHaveLength(0);
    expect(result.branches[1].steps).toHaveLength(0);
    expect(JSON.stringify(result)).not.toMatch(
      /hiddenActualDesks|hiddenCommitted|\"config\"|\"committed\"/
    );
  });

  it("keeps the training completion schema limited to proposal fields", () => {
    const proposal = JSON.parse(
      deterministicIntentDraft(input("Change to 10 desks.")).rawOutput
    );
    expect(intentProposalSchema.parse(proposal)).toEqual(proposal);
    expect(proposal).not.toHaveProperty("sourceSha256");
    expect(proposal).not.toHaveProperty("model");
    expect(proposal).not.toHaveProperty("latencyMs");
  });
});
