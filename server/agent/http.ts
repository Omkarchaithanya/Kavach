import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Engine, SimulatorConfig, TriageInput } from "@shared/workbench";
import { RECOVERY_MODEL } from "../../prompts/recovery";
import { KAVACH_MODEL } from "../../prompts/kavach";
import { approveRecovery, createRecovery, isExpired, proposeRecovery, publicState, reviseRecovery, type RecoverySession } from "./recovery";
import { generateDataset, evaluate } from "./dataset";
import { policyRecords, triageComplaint } from "./triage";
import { createModelBudget } from "./budget";

export const workbenchRouter = Router();

const sessions = new Map<string, RecoverySession>();
const tokens = new Map<string, string>();
const MAX_DEMO_SESSIONS = 256;
const modelBudget = createModelBudget();
const reserveModel = (req: Request, res: Response, engine: Engine, units = 1) => {
  if (engine === "deterministic") return () => {};
  const release = modelBudget.acquire(req.socket.remoteAddress ?? "unknown", units);
  if (!release) res.status(429).json({ error: "Demo model budget or concurrency exhausted; retry later or use deterministic mode." });
  return release;
};

const engineSchema = z.enum(["deterministic", "plain", "strong"]);
const configSchema = z.object({
  committed: z.boolean(),
  lookupAvailable: z.boolean(),
  idempotent: z.boolean(),
  amendmentAvailable: z.boolean(),
  approvalRequired: z.boolean(),
  originalDesks: z.number().int().min(1).max(1000),
  chairs: z.number().int().min(1).max(1000),
}).strict();
const triageSchema = z.object({
  complaint: z.string().min(1).max(10_000),
  amount: z.number().finite().nonnegative().max(1_000_000_000),
  transactionDate: z.string(),
  entity: z.enum(["commercial_bank", "cooperative_bank", "unknown"]),
  authorised: z.enum(["yes", "no", "unknown"]),
  bankCommunicationDate: z.string(),
  notificationDate: z.string(),
  language: z.enum(["English", "Hinglish", "Kannada"]),
  engine: engineSchema,
}).strict();

const sendError = (res: Response, status: number, message: string) => res.status(status).json({ error: message });
const cleanup = () => {
  for (const [sessionId, session] of sessions) {
    if (isExpired(session)) {
      sessions.delete(sessionId);
      for (const [token, id] of tokens) if (id === sessionId) tokens.delete(token);
    }
  }
};
const evictOldestIfNeeded = () => {
  while (sessions.size >= MAX_DEMO_SESSIONS) {
    const oldest = [...sessions.values()].sort((a, b) => a.createdAt - b.createdAt)[0];
    if (!oldest) return;
    sessions.delete(oldest.sessionId);
    for (const [token, id] of tokens) if (id === oldest.sessionId) tokens.delete(token);
  }
};
const authenticated = (req: Request): RecoverySession | null => {
  cleanup();
  const token = req.header("X-Session-Token");
  if (!token) return null;
  const sessionId = tokens.get(token);
  if (!sessionId) return null;
  const session = sessions.get(sessionId);
  return session && !isExpired(session) ? session : null;
};
const sameSession = (session: RecoverySession, sessionId: unknown): boolean => typeof sessionId === "string" && session.sessionId === sessionId;

workbenchRouter.post("/recovery/start", (req, res) => {
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "invalid SimulatorConfig");
  cleanup();
  evictOldestIfNeeded();
  const session = createRecovery(parsed.data as SimulatorConfig);
  const token = crypto.randomBytes(32).toString("base64url");
  sessions.set(session.sessionId, session);
  tokens.set(token, session.sessionId);
  return res.json({ state: publicState(session), token });
});

workbenchRouter.post("/recovery/revise", (req, res) => {
  const session = authenticated(req);
  if (!session) return sendError(res, 401, "invalid or expired session token");
  const parsed = z.object({ sessionId: z.string(), desks: z.number().int().min(1).max(1000) }).strict().safeParse(req.body);
  if (!parsed.success || !sameSession(session, parsed.data.sessionId)) return sendError(res, 403, "session scope mismatch");
  try { reviseRecovery(session, parsed.data.desks); return res.json(publicState(session)); } catch (error) { return sendError(res, 409, error instanceof Error ? error.message : "revision rejected"); }
});

workbenchRouter.post("/recovery/step", async (req, res) => {
  req.setTimeout(180_000);
  res.setTimeout(180_000);
  const session = authenticated(req);
  if (!session) return sendError(res, 401, "invalid or expired session token");
  const parsed = z.object({ sessionId: z.string(), engine: engineSchema }).strict().safeParse(req.body);
  if (!parsed.success || !sameSession(session, parsed.data.sessionId)) return sendError(res, 403, "session scope mismatch");
  if (session.busy) return sendError(res, 409, "concurrent step rejected");
  const release = reserveModel(req, res, parsed.data.engine);
  if (!release) return;
  try {
    const output = await proposeRecovery(session, parsed.data.engine as Engine);
    return res.json(output);
  } catch (error) {
    // Provider errors are surfaced; the router never silently relabels deterministic output as model output.
    return sendError(res, 502, error instanceof Error ? error.message : "model provider failed");
  } finally {
    release();
  }
});

workbenchRouter.post("/recovery/approve", (req, res) => {
  const session = authenticated(req);
  if (!session) return sendError(res, 401, "invalid or expired session token");
  const parsed = z.object({ sessionId: z.string() }).strict().safeParse(req.body);
  if (!parsed.success || !sameSession(session, parsed.data.sessionId)) return sendError(res, 403, "session scope mismatch");
  try { approveRecovery(session); return res.json(publicState(session)); } catch (error) { return sendError(res, 409, error instanceof Error ? error.message : "approval rejected"); }
});

workbenchRouter.get("/meta", (_req, res) => res.json({ model: RECOVERY_MODEL, policies: policyRecords, trainingStatus: "not_started" as const }));

workbenchRouter.get("/dataset", (req, res) => {
  const parsed = z.object({ seed: z.coerce.number().int().default(1), count: z.coerce.number().int().min(0).max(2000).default(20) }).safeParse(req.query);
  if (!parsed.success) return sendError(res, 400, "invalid dataset query");
  return res.json({ rows: generateDataset(parsed.data.seed, parsed.data.count), seed: parsed.data.seed, count: parsed.data.count });
});

workbenchRouter.post("/evaluate", async (req, res) => {
  req.setTimeout(180_000);
  res.setTimeout(180_000);
  const parsed = z.object({ engine: engineSchema }).strict().safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "invalid evaluation engine");
  // Reserve the upper bound: eight episodes × twelve proposals plus four triage calls.
  const release = reserveModel(req, res, parsed.data.engine, 100);
  if (!release) return;
  try { return res.json(await evaluate(parsed.data.engine as Engine)); } catch (error) { return sendError(res, 502, error instanceof Error ? error.message : "evaluation failed"); } finally { release(); }
});

workbenchRouter.post("/triage", async (req, res) => {
  req.setTimeout(180_000);
  res.setTimeout(180_000);
  const parsed = triageSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "invalid TriageInput");
  const release = reserveModel(req, res, parsed.data.engine);
  if (!release) return;
  try { return res.json(await triageComplaint(parsed.data as TriageInput)); } catch (error) { return sendError(res, 502, error instanceof Error ? error.message : "model provider failed"); } finally { release(); }
});
