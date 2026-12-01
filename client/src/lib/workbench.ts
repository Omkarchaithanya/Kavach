import type { Engine, RecoveryState, SimulatorConfig, StepResult, TriageInput, TriageResult, DatasetRow, EvaluationSummary, PolicyRecord } from "@shared/workbench";

async function request<T>(path: string, body?: unknown, token?: string): Promise<T> {
  const response = await fetch(`/api/workbench${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { "X-Session-Token": token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  let data: unknown;
  try { data = await response.json(); } catch { throw new Error("The agent API is not ready or returned an unreadable response. Try again shortly."); }
  if (!response.ok) {
    const error = data as { error?: string; message?: string };
    throw new Error(error.error || error.message || `Request failed (${response.status}).`);
  }
  return data as T;
}
export const api = {
  meta: () => request<{ model: string; policies: PolicyRecord[]; trainingStatus: string }>("/meta"),
  start: (config: SimulatorConfig) => request<{ state: RecoveryState; token: string }>("/recovery/start", config),
  revise: (sessionId: string, desks: number, token: string) => request<RecoveryState>("/recovery/revise", { sessionId, desks }, token),
  step: (sessionId: string, engine: Engine, token: string) => request<StepResult>("/recovery/step", { sessionId, engine }, token),
  approve: (sessionId: string, token: string) => request<RecoveryState>("/recovery/approve", { sessionId }, token),
  triage: (input: TriageInput) => request<TriageResult>("/triage", input),
  dataset: (seed: number, count: number) => request<{ rows: DatasetRow[]; seed: number; count: number }>(`/dataset?seed=${seed}&count=${count}`),
  evaluate: (engine: Engine) => request<EvaluationSummary>("/evaluate", { engine }),
};
export function download(filename: string, content: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function jsonl(rows: unknown[]) { return rows.map(row => JSON.stringify(row)).join("\n") + "\n"; }
export function pretty(value: unknown) { return JSON.stringify(value, null, 2); }
export const engineLabels: Record<Engine, string> = { deterministic: "Deterministic control", plain: "Prompt-only · ordinary", strong: "Prompt-only · evidence-guided" };
