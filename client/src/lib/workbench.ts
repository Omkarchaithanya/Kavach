import type {
  Engine,
  RecoveryState,
  SimulatorConfig,
  StepResult,
  TriageInput,
  TriageResult,
  DatasetRow,
  EvaluationSummary,
  PolicyRecord,
} from "@shared/workbench";
import type { ChallengeEvidence } from "@shared/challenge";
import type {
  IntentCompileResult,
  IntentControlEvaluation,
  TwinWorldInput,
  TwinWorldResult,
} from "@shared/experiments";
import type { DatasetProfileResult } from "@shared/dataset";
import type { RecoveryDecision, RecoveryRun } from "@shared/recoveryRun";
import type { StressLabResult } from "@shared/stressLab";

async function request<T>(
  path: string,
  body?: unknown,
  token?: string
): Promise<T> {
  const response = await fetch(`/api/workbench${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { "X-Session-Token": token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(path === "/recovery/run" ? 450_000 : 180_000),
  });
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      "The agent API is not ready or returned an unreadable response. Try again shortly."
    );
  }
  if (!response.ok) {
    const error = data as { error?: string; message?: string };
    throw new Error(
      error.error || error.message || `Request failed (${response.status}).`
    );
  }
  return data as T;
}
export const api = {
  meta: () =>
    request<{
      model: string;
      policies: PolicyRecord[];
      trainingStatus: string;
    }>("/meta"),
  challenge: () => request<ChallengeEvidence>("/challenge"),
  intentControl: () =>
    request<IntentControlEvaluation>("/evaluation/intent-control"),
  stress: () => request<StressLabResult>("/evaluation/stress", {}),
  state: (sessionId: string, token: string) =>
    request<RecoveryState>(
      `/recovery/state?sessionId=${encodeURIComponent(sessionId)}`,
      undefined,
      token
    ),
  profile: (domain: "retrace" | "kavach", seed: number) =>
    request<DatasetProfileResult>(
      `/dataset/profile?domain=${domain}&seed=${seed}`
    ),
  compile: (
    sessionId: string,
    text: string,
    stateVersion: number,
    engine: Engine,
    token: string
  ) =>
    request<IntentCompileResult>(
      "/intent/compile",
      { sessionId, text, stateVersion, engine },
      token
    ),
  twin: (input: TwinWorldInput) =>
    request<TwinWorldResult>("/experiments/twin", input),
  start: (config: SimulatorConfig) =>
    request<{ state: RecoveryState; token: string }>("/recovery/start", config),
  revise: (
    sessionId: string,
    desks: number,
    token: string,
    stateVersion?: number
  ) =>
    request<RecoveryState>(
      "/recovery/revise",
      {
        sessionId,
        desks,
        ...(stateVersion === undefined ? {} : { stateVersion }),
      },
      token
    ),
  step: (sessionId: string, engine: Engine, token: string) =>
    request<StepResult>("/recovery/step", { sessionId, engine }, token),
  run: (
    sessionId: string,
    engine: Engine,
    token: string,
    stateVersion: number,
    maxSteps: number
  ) =>
    request<RecoveryRun>(
      "/recovery/run",
      { sessionId, engine, stateVersion, maxSteps },
      token
    ),
  approve: (sessionId: string, token: string, decision: RecoveryDecision) =>
    request<RecoveryState>(
      "/recovery/approve",
      { sessionId, ...decision },
      token
    ),
  triage: (input: TriageInput) => request<TriageResult>("/triage", input),
  dataset: (seed: number, count: number) =>
    request<{ rows: DatasetRow[]; seed: number; count: number }>(
      `/dataset?seed=${seed}&count=${count}`
    ),
  evaluate: (engine: Engine) =>
    request<EvaluationSummary>("/evaluate", { engine }),
};
export function download(
  filename: string,
  content: string,
  type = "application/json"
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function jsonl(rows: unknown[]) {
  return rows.map(row => JSON.stringify(row)).join("\n") + "\n";
}
export function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}
export const engineLabels: Record<Engine, string> = {
  deterministic: "Deterministic control",
  plain: "Prompt-only · ordinary",
  strong: "Prompt-only · evidence-guided",
};
