import fs from "node:fs/promises";
import path from "node:path";
import type { DatasetHygieneAudit } from "../../shared/dataHygiene";

type Domain = "retrace" | "kavach";
type PublicAudit = Omit<DatasetHygieneAudit, "trainingCandidate"> & {
  trainingCandidate: Omit<
    DatasetHygieneAudit["trainingCandidate"],
    "rows" | "candidateJsonl" | "decisions"
  >;
};
export interface HygieneEvidence {
  domain: Domain;
  frozenSeed: 20261201;
  manifest: {
    schema: string;
    domain: Domain;
    candidateRows: number;
    candidateSha256: string;
    exportStatus: "review_required";
    trainingReadiness: "not_training_ready";
    effectiveRowsAfterAdaptiveData: null;
    humanSemanticLabelReview: "pending";
    note: string;
  };
  audit: PublicAudit;
}
const cache = new Map<Domain, Promise<HygieneEvidence>>();

export function hygieneEvidence(domain: Domain): Promise<HygieneEvidence> {
  if (domain !== "retrace" && domain !== "kavach")
    throw new Error("unknown hygiene domain");
  const existing = cache.get(domain);
  if (existing) return existing;
  const pending = (async () => {
    const root = path.join(process.cwd(), "artifacts", "data-hygiene", domain);
    const [manifestText, auditText] = await Promise.all([
      fs.readFile(path.join(root, "manifest.json"), "utf8"),
      fs.readFile(path.join(root, "audit.json"), "utf8"),
    ]);
    const manifest = JSON.parse(manifestText) as HygieneEvidence["manifest"];
    const full = JSON.parse(auditText) as DatasetHygieneAudit;
    if (
      manifest.domain !== domain ||
      full.schema !== "retrace.data-hygiene-audit.v1" ||
      manifest.exportStatus !== "review_required"
    ) {
      throw new Error("frozen hygiene evidence contract mismatch");
    }
    const {
      rows: _rows,
      candidateJsonl: _jsonl,
      decisions: _decisions,
      ...candidate
    } = full.trainingCandidate;
    const { trainingCandidate: _candidate, ...audit } = full;
    return {
      domain,
      frozenSeed: 20261201 as const,
      manifest,
      audit: { ...audit, trainingCandidate: candidate },
    };
  })().catch(error => {
    cache.delete(domain);
    throw error;
  });
  cache.set(domain, pending);
  return pending;
}
