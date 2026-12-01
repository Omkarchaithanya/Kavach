import { describe, expect, it } from "vitest";
import { evaluateIntentControl } from "./agent/intentEvaluation";
import { deterministicIntentDraft } from "./agent/intent";

describe("separate authored extraction control", () => {
  it("measures every fixture without implying trained-model performance", () => {
    const result = evaluateIntentControl();
    expect(result.cases).toBe(12);
    expect(result.exactMatches).toBe(12);
    expect(result.schemaValid).toBe(12);
    expect(result.preservationPassed).toBe(12);
    expect(result.actionsTaken).toBe(0);
    expect(result.engine).toBe("deterministic");
    expect(result.note).toContain("not the held-out compact model benchmark");
  });
  it("never strips a negative sign or fractional part into an accepted positive integer", () => {
    for (const text of ["Set desks to -5.", "Set desks to 2.5."]) {
      const result = deterministicIntentDraft({ text, intent: { desks: 20, chairs: 12, delivery: "unchanged" }, stateVersion: 2, engine: "deterministic" });
      expect(result.status).toBe("rejected");
      expect(result.draft).toBeNull();
      expect(result.actionTaken).toBe(false);
    }
  });
});
