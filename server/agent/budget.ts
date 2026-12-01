export interface BudgetOptions {
  windowMs?: number;
  perClientUnits?: number;
  globalUnits?: number;
  maxConcurrent?: number;
  maxClients?: number;
  now?: () => number;
}

/** In-memory demo cost guard: no queue and no reliance on proxy-supplied IP headers. */
export function createModelBudget(options: BudgetOptions = {}) {
  const windowMs = options.windowMs ?? 3_600_000;
  const perClientUnits = options.perClientUnits ?? 120;
  const globalUnits = options.globalUnits ?? 200;
  const maxConcurrent = options.maxConcurrent ?? 2;
  const maxClients = options.maxClients ?? 4096;
  const now = options.now ?? Date.now;
  const clients = new Map<string, { start: number; units: number }>();
  let globalStart = now();
  let used = 0;
  let active = 0;

  return {
    acquire(client: string, units = 1): (() => void) | null {
      const time = now();
      if (!Number.isInteger(units) || units < 1) return null;
      if (time - globalStart >= windowMs) { globalStart = time; used = 0; }
      for (const [key, bucket] of clients) if (time - bucket.start >= windowMs) clients.delete(key);
      if (active >= maxConcurrent || used + units > globalUnits) return null;
      const bucket = clients.get(client) ?? { start: time, units: 0 };
      if (!clients.has(client) && clients.size >= maxClients) return null;
      if (bucket.units + units > perClientUnits) return null;
      bucket.units += units;
      clients.set(client, bucket);
      used += units;
      active += 1;
      let released = false;
      return () => { if (!released) { released = true; active -= 1; } };
    },
  };
}
