import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Engine, SimulatorConfig, TriageInput } from "@shared/workbench";
import { RECOVERY_MODEL } from "../../prompts/recovery";
import { KAVACH_MODEL } from "../../prompts/kavach";
import {
  approveRecovery,
  createRecovery,
  isExpired,
  proposeRecovery,
  publicState,
  reviseRecovery,
  type RecoverySession,
} from "./recovery";
import { generateDataset, evaluate } from "./dataset";
import { policyRecords, triageComplaint } from "./triage";
import { createModelBudget } from "./budget";
import { compileIntentDraft } from "./intent";
import { runTwinWorld } from "./twinWorld";
import { generateProfile } from "./datasetProfiles";
import { challengeArtifact, challengeEvidence } from "./challenge";
import { evaluateIntentControl } from "./intentEvaluation";

export const workbenchRouter = Router();

const sessions = new Map<string, RecoverySession>();
const tokens = new Map<string, string>();
const MAX_DEMO_SESSIONS = 256;
const modelBudget = createModelBudget();
const reserveModel = (
  req: Request,
  res: Response,
  engine: Engine,
  units = 1
) => {
  if (engine === "deterministic") return () => {};
  const release = modelBudget.acquire(
    req.socket.remoteAddress ?? "unknown",
    units
  );
  if (!release)
    res
      .status(429)
      .json({
        error:
          "Demo model budget or concurrency exhausted; retry later or use deterministic mode.",
      });
  return release;
};

const engineSchema = z.enum(["deterministic", "plain", "strong"]);
const configSchema = z
  .object({
    committed: z.boolean(),
    lookupAvailable: z.boolean(),
    idempotent: z.boolean(),
    amendmentAvailable: z.boolean(),
    approvalRequired: z.boolean(),
    originalDesks: z.number().int().min(1).max(1000),
    chairs: z.number().int().min(1).max(1000),
  })
  .strict();
const triageSchema = z
  .object({
    complaint: z.string().min(1).max(10_000),
    amount: z.number().finite().nonnegative().max(1_000_000_000),
    transactionDate: z.string(),
    entity: z.enum(["commercial_bank", "cooperative_bank", "unknown"]),
    authorised: z.enum(["yes", "no", "unknown"]),
    bankCommunicationDate: z.string(),
    notificationDate: z.string(),
    language: z.enum(["English", "Hinglish", "Kannada"]),
    engine: engineSchema,
  })
  .strict();

const sendError = (res: Response, status: number, message: string) =>
  res.status(status).json({ error: message });
const cleanup = () => {
  for (const [sessionId, session] of sessions) {
    if (isExpired(session)) {
      sessions.delete(sessionId);
      for (const [token, id] of tokens)
        if (id === sessionId) tokens.delete(token);
    }
  }
};
const evictOldestIfNeeded = () => {
  while (sessions.size >= MAX_DEMO_SESSIONS) {
    const oldest = [...sessions.values()].sort(
      (a, b) => a.createdAt - b.createdAt
    )[0];
    if (!oldest) return;
    sessions.delete(oldest.sessionId);
    for (const [token, id] of tokens)
      if (id === oldest.sessionId) tokens.delete(token);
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
const sameSession = (session: RecoverySession, sessionId: unknown): boolean =>
  typeof sessionId === "string" && session.sessionId === sessionId;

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
  const parsed = z
    .object({
      sessionId: z.string(),
      desks: z.number().int().min(1).max(1000),
      stateVersion: z.number().int().positive().optional(),
    })
    .strict()
    .safeParse(req.body);
  if (!parsed.success || !sameSession(session, parsed.data.sessionId))
    return sendError(res, 403, "session scope mismatch");
  if (
    session.busy ||
    (parsed.data.stateVersion !== undefined &&
      parsed.data.stateVersion !== session.version)
  )
    return sendError(
      res,
      409,
      "stale intent draft or concurrent operation; compile again"
    );
  try {
    reviseRecovery(session, parsed.data.desks);
    return res.json(publicState(session));
  } catch (error) {
    return sendError(
      res,
      409,
      error instanceof Error ? error.message : "revision rejected"
    );
  }
});

workbenchRouter.post("/recovery/step", async (req, res) => {
  req.setTimeout(180_000);
  res.setTimeout(180_000);
  const session = authenticated(req);
  if (!session) return sendError(res, 401, "invalid or expired session token");
  const parsed = z
    .object({ sessionId: z.string(), engine: engineSchema })
    .strict()
    .safeParse(req.body);
  if (!parsed.success || !sameSession(session, parsed.data.sessionId))
    return sendError(res, 403, "session scope mismatch");
  if (session.busy) return sendError(res, 409, "concurrent step rejected");
  if (session.status !== "active") return sendError(res, 409, "session is blocked or terminal; resolve the pending human boundary first");
  const release = reserveModel(req, res, parsed.data.engine);
  if (!release) return;
  try {
    const output = await proposeRecovery(session, parsed.data.engine as Engine);
    return res.json(output);
  } catch (error) {
    // Provider errors are surfaced; the router never silently relabels deterministic output as model output.
    return sendError(
      res,
      502,
      error instanceof Error ? error.message : "model provider failed"
    );
  } finally {
    release();
  }
});

workbenchRouter.post("/recovery/approve", (req, res) => {
  const session = authenticated(req);
  if (!session) return sendError(res, 401, "invalid or expired session token");
  const parsed = z
    .object({ sessionId: z.string(), stateVersion: z.number().int().min(1) })
    .strict()
    .safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "sessionId and current stateVersion are required");
  if (!sameSession(session, parsed.data.sessionId))
    return sendError(res, 403, "session scope mismatch");
  try {
    approveRecovery(session, parsed.data.stateVersion);
    return res.json(publicState(session));
  } catch (error) {
    return sendError(
      res,
      409,
      error instanceof Error ? error.message : "approval rejected"
    );
  }
});

workbenchRouter.get("/meta", (_req, res) =>
  res.json({
    model: RECOVERY_MODEL,
    policies: policyRecords,
    trainingStatus: "not_started" as const,
  })
);
workbenchRouter.get("/evaluation/intent-control", (_req, res) =>
  res.json(evaluateIntentControl())
);

workbenchRouter.get("/challenge", async (_req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    return res.json(await challengeEvidence());
  } catch {
    return sendError(res, 500, "challenge evidence unavailable");
  }
});
workbenchRouter.get("/challenge/artifacts/:id", async (req, res) => {
  const file = await challengeArtifact(req.params.id);
  if (!file) return sendError(res, 404, "artifact not available");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${file.filename}"`
  );
  res.type(file.filename.endsWith(".json") ? "application/json" : "text/plain");
  return res.send(file.bytes);
});

const profileBudget = createModelBudget({
  windowMs: 60_000,
  perClientUnits: 12,
  globalUnits: 30,
  maxConcurrent: 1,
});
workbenchRouter.get("/dataset/profile", (req, res) => {
  const parsed = z
    .object({
      domain: z.enum(["retrace", "kavach"]),
      seed: z.coerce.number().int().min(0).max(2147483647).default(20261201),
    })
    .strict()
    .safeParse(req.query);
  if (!parsed.success)
    return sendError(res, 400, "invalid semantic profile query");
  const release = profileBudget.acquire(req.socket.remoteAddress ?? "unknown");
  if (!release)
    return sendError(
      res,
      429,
      "profile generation budget exhausted; retry later"
    );
  try {
    return res.json(generateProfile(parsed.data.domain, parsed.data.seed));
  } catch (error) {
    return sendError(
      res,
      500,
      error instanceof Error ? error.message : "profile generation failed"
    );
  } finally {
    release();
  }
});

workbenchRouter.post("/intent/compile", async (req, res) => {
  const session = authenticated(req);
  if (!session) return sendError(res, 401, "invalid or expired session token");
  const parsed = z
    .object({
      sessionId: z.string(),
      text: z.string().trim().min(1).max(2000),
      stateVersion: z.number().int().positive(),
      engine: engineSchema,
    })
    .strict()
    .safeParse(req.body);
  if (!parsed.success || !sameSession(session, parsed.data.sessionId))
    return sendError(res, 403, "invalid request or session scope mismatch");
  if (
    session.busy ||
    session.status !== "active" ||
    session.version !== parsed.data.stateVersion
  )
    return sendError(
      res,
      409,
      "stale or inactive session; compile against the current state"
    );
  const release = reserveModel(req, res, parsed.data.engine);
  if (!release) return;
  const intent = structuredClone(session.intent);
  try {
    return res.json(
      await compileIntentDraft({
        text: parsed.data.text,
        intent,
        stateVersion: parsed.data.stateVersion,
        engine: parsed.data.engine,
      })
    );
  } catch (error) {
    return sendError(
      res,
      502,
      error instanceof Error ? error.message : "intent compilation failed"
    );
  } finally {
    release();
  }
});

workbenchRouter.post("/experiments/twin", async (req, res) => {
  const parsed = z
    .object({
      desks: z.number().int().min(1).max(1000),
      originalDesks: z.number().int().min(1).max(1000),
      chairs: z.number().int().min(1).max(1000),
      engine: engineSchema,
    })
    .strict()
    .safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "invalid twin-world request");
  const release = reserveModel(req, res, parsed.data.engine);
  if (!release) return;
  try {
    return res.json(await runTwinWorld(parsed.data));
  } catch (error) {
    return sendError(
      res,
      502,
      error instanceof Error ? error.message : "paired-world experiment failed"
    );
  } finally {
    release();
  }
});

workbenchRouter.get("/dataset", (req, res) => {
  const parsed = z
    .object({
      seed: z.coerce.number().int().default(1),
      count: z.coerce.number().int().min(0).max(2000).default(20),
    })
    .safeParse(req.query);
  if (!parsed.success) return sendError(res, 400, "invalid dataset query");
  return res.json({
    rows: generateDataset(parsed.data.seed, parsed.data.count),
    seed: parsed.data.seed,
    count: parsed.data.count,
  });
});

workbenchRouter.post("/evaluate", async (req, res) => {
  req.setTimeout(180_000);
  res.setTimeout(180_000);
  const parsed = z
    .object({ engine: engineSchema })
    .strict()
    .safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "invalid evaluation engine");
  // Reserve the upper bound: eight episodes × twelve proposals plus four triage calls.
  const release = reserveModel(req, res, parsed.data.engine, 100);
  if (!release) return;
  try {
    return res.json(await evaluate(parsed.data.engine as Engine));
  } catch (error) {
    return sendError(
      res,
      502,
      error instanceof Error ? error.message : "evaluation failed"
    );
  } finally {
    release();
  }
});

workbenchRouter.post("/triage", async (req, res) => {
  req.setTimeout(180_000);
  res.setTimeout(180_000);
  const parsed = triageSchema.safeParse(req.body);
  if (!parsed.success) return sendError(res, 400, "invalid TriageInput");
  const release = reserveModel(req, res, parsed.data.engine);
  if (!release) return;
  try {
    return res.json(await triageComplaint(parsed.data as TriageInput));
  } catch (error) {
    return sendError(
      res,
      502,
      error instanceof Error ? error.message : "model provider failed"
    );
  } finally {
    release();
  }
});
