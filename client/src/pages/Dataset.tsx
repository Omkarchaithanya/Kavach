import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileCheck2,
  Fingerprint,
  Hash,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { DatasetProfileResult, DatasetProfileRow } from "@shared/dataset";
import type { DatasetRow } from "@shared/workbench";
import DataHygienePanel from "@/components/DataHygienePanel";
import TrainingSeedEvidence from "@/components/TrainingSeedEvidence";
import { api, download, jsonl } from "@/lib/workbench";
import "@/components/DatasetLab.css";
import "@/components/DatasetWorkspace.css";

type Domain = DatasetRow["domain"];
type Split = DatasetRow["split"];
type FilterKey = "task" | "stage" | "familyId" | "split";
type ExportDigest = { label: string; digest: string };

const DEFAULT_SEED = 20261201;
const PAGE_SIZE = 100;
const SPLITS: Split[] = ["train", "validation", "evaluation"];

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function shortHash(value: string) {
  return value.length > 22 ? `${value.slice(0, 12)}…${value.slice(-8)}` : value;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="dataset-lab__field-label">{children}</span>;
}

function MetricCard({
  label,
  value,
  note,
  accent = false,
}: {
  label: string;
  value: string | number;
  note: string;
  accent?: boolean;
}) {
  return (
    <article
      className={`dataset-lab__metric ${accent ? "dataset-lab__metric--accent" : ""}`}
    >
      <FieldLabel>{label}</FieldLabel>
      <strong>{value}</strong>
      <span>{note}</span>
    </article>
  );
}

function SplitBar({
  label,
  count,
  total,
}: {
  label: string;
  count: number;
  total: number;
}) {
  const width = total > 0 ? Math.max(3, Math.round((count / total) * 100)) : 0;
  return (
    <div className="dataset-lab__split-row">
      <div className="dataset-lab__split-label">
        <span>{label}</span>
        <b>{formatNumber(count)}</b>
      </div>
      <div className="dataset-lab__bar" aria-hidden="true">
        <i style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default function Dataset() {
  const [domain, setDomain] = useState<Domain>("retrace");
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [profile, setProfile] = useState<DatasetProfileResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    task: "all",
    stage: "all",
    familyId: "all",
    split: "all",
  });
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportDigest, setExportDigest] = useState<ExportDigest | null>(null);

  const rows = profile?.rows ?? [];
  const selected = selectedId
    ? (rows.find(row => row.id === selectedId) ?? null)
    : null;

  const options = useMemo(
    () => ({
      task: Array.from(new Set(rows.map(row => row.metadata.task))).sort(),
      stage: Array.from(new Set(rows.map(row => row.metadata.stage))).sort(),
      familyId: Array.from(new Set(rows.map(row => row.familyId))).sort(),
    }),
    [rows]
  );

  const visibleRows = useMemo(
    () =>
      rows.filter(
        row =>
          (filters.task === "all" || row.metadata.task === filters.task) &&
          (filters.stage === "all" || row.metadata.stage === filters.stage) &&
          (filters.familyId === "all" || row.familyId === filters.familyId) &&
          (filters.split === "all" || row.split === filters.split)
      ),
    [filters, rows]
  );

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const pageRows = visibleRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const pageStart = visibleRows.length === 0 ? 0 : page * PAGE_SIZE + 1;
  const pageEnd = Math.min((page + 1) * PAGE_SIZE, visibleRows.length);

  useEffect(() => {
    if (page >= pageCount) setPage(Math.max(0, pageCount - 1));
  }, [page, pageCount]);

  function resetSelectionAndPaging() {
    setSelectedId(null);
    setPage(0);
    setExportDigest(null);
  }

  function invalidateProfile() {
    setProfile(null);
    setError(null);
    setFilters({ task: "all", stage: "all", familyId: "all", split: "all" });
    resetSelectionAndPaging();
  }

  function updateFilter(key: FilterKey, value: string) {
    setFilters(current => ({ ...current, [key]: value }));
    resetSelectionAndPaging();
  }

  function resetFilters() {
    setFilters({ task: "all", stage: "all", familyId: "all", split: "all" });
    resetSelectionAndPaging();
  }

  async function generateProfile() {
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 2147483647) return;
    setBusy(true);
    setError(null);
    setProfile(null);
    resetSelectionAndPaging();
    try {
      const nextProfile = await api.profile(domain, seed);
      setProfile(nextProfile);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The semantic profile could not be generated."
      );
    } finally {
      setBusy(false);
    }
  }

  async function exportText(
    filename: string,
    content: string,
    label: string,
    type = "application/json"
  ) {
    setExporting(label);
    setError(null);
    try {
      const digest = await sha256(content);
      download(filename, content, type);
      setExportDigest({ label, digest });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The export could not be hashed."
      );
    } finally {
      setExporting(null);
    }
  }

  function exportMatchingMetadata() {
    const content = jsonl(
      visibleRows.map(row => ({
        id: row.id,
        familyId: row.familyId,
        domain: row.domain,
        split: row.split,
        metadata: row.metadata,
      }))
    );
    void exportText(
      `${domain}-matching-metadata.jsonl`,
      content,
      "Matching metadata JSONL",
      "application/x-ndjson"
    );
  }

  function exportSft(split: Split) {
    if (!profile) return;
    const content = jsonl(
      profile.rows
        .filter(row => row.split === split)
        .map(row => ({ prompt: row.prompt, completion: row.completion }))
    );
    void exportText(
      `${domain}-${split}-sft.jsonl`,
      content,
      split === "train"
        ? "Original train audit export"
        : `${split} held-out audit export`,
      "application/x-ndjson"
    );
  }

  function exportManifest() {
    if (!profile) return;
    void exportText(
      `${domain}-profile-manifest.json`,
      `${JSON.stringify(profile.manifest, null, 2)}\n`,
      "Profile manifest JSON"
    );
  }

  function exportWholeProfileMetadata() {
    if (!profile) return;
    const metadata = {
      schema: "retrace.dataset-profile-metadata.v1",
      manifest: profile.manifest,
      rows: profile.rows.map(row => ({
        id: row.id,
        familyId: row.familyId,
        domain: row.domain,
        split: row.split,
        metadata: row.metadata,
      })),
    };
    void exportText(
      `${domain}-whole-profile-metadata.json`,
      `${JSON.stringify(metadata, null, 2)}\n`,
      "Whole profile metadata JSON"
    );
  }

  const totalRows = profile?.manifest.rowCount ?? 0;
  const manifestCounts = profile?.manifest.counts;
  const activeDigest = exportDigest ? exportDigest.digest : "";

  return (
    <div className="dataset-lab">
      <header className="dataset-lab__hero">
        <div>
          <div className="dataset-lab__kicker">
            <span className="dataset-lab__kicker-mark" />
            03 / data lab · adaptive intelligence challenge
          </div>
          <h1>
            Better data.
            <br />
            <em>Inspectable lineage.</em>
          </h1>
          <p>
            Start with the actual uploaded seed. Then explore historical
            synthetic profiles, inspect individual rows, and follow the
            provenance—not an inferred training score.
          </p>
        </div>
        <div className="dataset-lab__hero-note">
          <ShieldCheck size={19} aria-hidden="true" />
          <span>
            <b>Approval gate</b>Proposal records only. No actions are executed
            from this lab.
          </span>
        </div>
      </header>

      <TrainingSeedEvidence />

      <details className="dataset-profile-disclosure">
        <summary>
          <div>
            <span className="dataset-lab__field-label">
              Historical source / separate experiment
            </span>
            <h2>Explore synthetic profiles</h2>
            <p>
              Generate, filter, inspect and export the earlier RETRACE / KAVACH
              source. These are not the uploaded V4 training rows.
            </p>
          </div>
          <span aria-hidden="true">+</span>
        </summary>
        <div className="dataset-profile-content">
          <section
            className="dataset-lab__control-card"
            aria-labelledby="profile-controls-title"
          >
            <div className="dataset-lab__section-heading">
              <div>
                <span className="dataset-lab__step">01</span>
                <div>
                  <FieldLabel>semantic profile</FieldLabel>
                  <h2 id="profile-controls-title">
                    Choose the generation boundary
                  </h2>
                </div>
              </div>
              <span className="dataset-lab__readiness">
                No automatic paid calls
              </span>
            </div>
            <div className="dataset-lab__controls">
              <label className="dataset-lab__field">
                <FieldLabel>Domain</FieldLabel>
                <select
                  value={domain}
                  onChange={event => {
                    setDomain(event.target.value as Domain);
                    invalidateProfile();
                  }}
                  disabled={busy || Boolean(exporting)}
                >
                  <option value="retrace">Retrace · recovery</option>
                  <option value="kavach">Kavach · triage</option>
                </select>
                <small>
                  {domain === "retrace"
                    ? "Recovery proposals · 1,600 rows / 400 held out"
                    : "Scam triage proposals · 2,000 rows"}
                </small>
              </label>
              <label className="dataset-lab__field">
                <FieldLabel>Seed</FieldLabel>
                <input
                  type="number"
                  min="0"
                  max="2147483647"
                  value={seed}
                  onChange={event => {
                    setSeed(Number(event.target.value));
                    invalidateProfile();
                  }}
                  disabled={busy || Boolean(exporting)}
                />
                <small>
                  Default: {DEFAULT_SEED.toLocaleString("en-US")} ·
                  deterministic profile
                </small>
              </label>
              <button
                className="dataset-lab__primary-button"
                onClick={() => void generateProfile()}
                disabled={
                  busy ||
                  Boolean(exporting) ||
                  !Number.isSafeInteger(seed) ||
                  seed < 0 ||
                  seed > 2147483647
                }
              >
                {busy ? (
                  <RefreshCw
                    size={17}
                    className="dataset-lab__spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Sparkles size={17} aria-hidden="true" />
                )}
                {busy
                  ? "Generating semantic profile…"
                  : "Generate semantic profile"}
              </button>
            </div>
            {busy && (
              <div className="dataset-lab__loading" role="status">
                <span className="dataset-lab__loading-dot" />
                Building typed rows and manifest. This can take a moment.
              </div>
            )}
          </section>

          {error && (
            <div className="dataset-lab__error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {!profile && !busy && !error && (
            <section className="dataset-lab__empty" aria-live="polite">
              <div className="dataset-lab__empty-icon">
                <ClipboardList size={25} aria-hidden="true" />
              </div>
              <FieldLabel>Awaiting profile</FieldLabel>
              <h2>Start with a domain and a seed.</h2>
              <p>
                The API will return real profile rows and a manifest. Until
                then, no distribution, quality, or readiness metric is inferred.
              </p>
            </section>
          )}

          {profile && (
            <>
              <section
                className="dataset-lab__metric-grid"
                aria-label="Profile metrics"
              >
                <MetricCard
                  label="Profile rows"
                  value={formatNumber(profile.manifest.rowCount)}
                  note={`${domain} · generated count`}
                  accent
                />
                <MetricCard
                  label="Families"
                  value={formatNumber(profile.manifest.familyCount)}
                  note="family groups in manifest"
                />
                <MetricCard
                  label="Train"
                  value={formatNumber(profile.manifest.counts.train)}
                  note="original train source · audit only"
                />
                <MetricCard
                  label="Held out"
                  value={formatNumber(
                    profile.manifest.counts.validation +
                      profile.manifest.counts.evaluation
                  )}
                  note="validation + evaluation · never training"
                />
                <MetricCard
                  label="Exact duplicates"
                  value={formatNumber(profile.manifest.exactDuplicatePrompts)}
                  note="prompt screening result"
                />
                <MetricCard
                  label="Effective rows"
                  value="Unknown"
                  note="until Adaptive Data processes them"
                />
              </section>

              <div className="dataset-lab__two-column">
                <section
                  className="dataset-lab__card"
                  aria-labelledby="distribution-title"
                >
                  <div className="dataset-lab__card-head">
                    <div>
                      <FieldLabel>manifest counts</FieldLabel>
                      <h2 id="distribution-title">
                        What was actually generated
                      </h2>
                    </div>
                    <span className="dataset-lab__hash-chip">
                      <Hash size={13} aria-hidden="true" />
                      {shortHash(profile.manifest.hashes.all)}
                    </span>
                  </div>
                  <div className="dataset-lab__card-body">
                    <div className="dataset-lab__split-list">
                      {SPLITS.map(split => (
                        <SplitBar
                          key={split}
                          label={split}
                          count={profile.manifest.counts[split]}
                          total={totalRows}
                        />
                      ))}
                    </div>
                    <div className="dataset-lab__summary-grid">
                      <div>
                        <FieldLabel>Tasks</FieldLabel>
                        <strong>
                          {Object.keys(profile.manifest.taskCounts).length}
                        </strong>
                        <span>
                          {Object.entries(profile.manifest.taskCounts)
                            .map(([name, count]) => `${name}: ${count}`)
                            .join(" · ") || "No task counts returned"}
                        </span>
                      </div>
                      <div>
                        <FieldLabel>Stages</FieldLabel>
                        <strong>
                          {Object.keys(profile.manifest.stageCounts).length}
                        </strong>
                        <span>
                          {Object.entries(profile.manifest.stageCounts)
                            .map(([name, count]) => `${name}: ${count}`)
                            .join(" · ") || "No stage counts returned"}
                        </span>
                      </div>
                    </div>
                    <div className="dataset-lab__screening">
                      <Fingerprint size={16} aria-hidden="true" />
                      <div>
                        <b>Near-duplicate screening</b>
                        <span>
                          {profile.manifest.nearDuplicateScreening.flagged}{" "}
                          flagged ·{" "}
                          {profile.manifest.nearDuplicateScreening.method}
                        </span>
                        <small>
                          {profile.manifest.nearDuplicateScreening.note}
                        </small>
                      </div>
                    </div>
                  </div>
                </section>

                <section
                  className="dataset-lab__card"
                  aria-labelledby="handoff-title"
                >
                  <div className="dataset-lab__card-head">
                    <div>
                      <FieldLabel>handoff boundary</FieldLabel>
                      <h2 id="handoff-title">Training is not approval</h2>
                    </div>
                    <span className="dataset-lab__status">
                      <i />
                      generated-count-only
                    </span>
                  </div>
                  <div className="dataset-lab__card-body dataset-lab__handoff-copy">
                    <p>
                      The original <b>train</b> split remains an audit export.
                      Validation and evaluation stay sealed as held-out review
                      material; this page does not produce a training import.
                    </p>
                    <p>
                      Hygiene candidates are separate review-required artifacts.
                      Effective rows remain <b>unknown until processed</b>; this
                      page does not connect an account or launch paid
                      processing.
                    </p>
                    <div className="dataset-lab__warning">
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span>
                        Review queue: inspect duplicate flags and labels in the
                        actual manifest before any handoff.
                      </span>
                    </div>
                    <div className="dataset-lab__warning dataset-lab__warning--quiet">
                      <FileCheck2 size={16} aria-hidden="true" />
                      <span>
                        Provenance for every row: <b>synthetic</b>.
                      </span>
                    </div>
                  </div>
                </section>
              </div>

              <section
                className="dataset-lab__card dataset-lab__exports"
                aria-labelledby="exports-title"
              >
                <div className="dataset-lab__card-head">
                  <div>
                    <FieldLabel>evidence package</FieldLabel>
                    <h2 id="exports-title">
                      Export exact files, not implied claims
                    </h2>
                  </div>
                  <span className="dataset-lab__manifest-hash">
                    manifest all · <code>{profile.manifest.hashes.all}</code>
                  </span>
                </div>
                <div className="dataset-lab__export-grid">
                  <div>
                    <b>Profile package</b>
                    <span>
                      Manifest and whole-profile metadata preserve the API
                      response’s provenance and family map.
                    </span>
                    <div className="dataset-lab__button-row">
                      <button
                        className="dataset-lab__secondary-button"
                        onClick={exportManifest}
                        disabled={Boolean(exporting)}
                      >
                        <Download size={15} aria-hidden="true" />
                        Manifest JSON
                      </button>
                      <button
                        className="dataset-lab__secondary-button"
                        onClick={exportWholeProfileMetadata}
                        disabled={Boolean(exporting)}
                      >
                        <Download size={15} aria-hidden="true" />
                        Whole profile metadata
                      </button>
                    </div>
                  </div>
                  <div>
                    <b>Matching metadata</b>
                    <span>
                      Exports the current filtered row set without prompt or
                      completion content.
                    </span>
                    <button
                      className="dataset-lab__secondary-button"
                      onClick={exportMatchingMetadata}
                      disabled={Boolean(exporting) || visibleRows.length === 0}
                    >
                      <Download size={15} aria-hidden="true" />
                      Matching metadata JSONL
                    </button>
                  </div>
                  <div>
                    <b>Original train audit export</b>
                    <span>
                      Original train is preserved for audit only, not as an
                      import. Validation and evaluation remain available as
                      held-out audit exports. File digest is computed from the
                      downloaded bytes.
                    </span>
                    <div className="dataset-lab__button-row">
                      {SPLITS.map(split => (
                        <button
                          className="dataset-lab__text-button"
                          key={split}
                          onClick={() => exportSft(split)}
                          disabled={Boolean(exporting)}
                        >
                          {split}.jsonl ·{" "}
                          {split === "train" ? "audit" : "held out"}{" "}
                          <ArrowDownToLine size={13} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {exporting && (
                  <div className="dataset-lab__exporting" role="status">
                    <RefreshCw
                      size={14}
                      className="dataset-lab__spin"
                      aria-hidden="true"
                    />{" "}
                    Hashing {exporting}…
                  </div>
                )}
                {exportDigest && !exporting && (
                  <div className="dataset-lab__digest" role="status">
                    <Hash size={14} aria-hidden="true" />
                    <span>{exportDigest.label} file SHA-256</span>
                    <code>{activeDigest}</code>
                  </div>
                )}
              </section>

              <DataHygienePanel domain={domain} />

              <section
                className="dataset-lab__card dataset-lab__manifest-card"
                aria-labelledby="manifest-title"
              >
                <div className="dataset-lab__card-head">
                  <div>
                    <FieldLabel>manifest inspection</FieldLabel>
                    <h2 id="manifest-title">Family / split map and hashes</h2>
                  </div>
                  <span className="dataset-lab__status">
                    <i />
                    actual manifest
                  </span>
                </div>
                <div className="dataset-lab__manifest-grid">
                  <div>
                    <FieldLabel>Family split map</FieldLabel>
                    <pre>
                      {JSON.stringify(profile.manifest.familySplitMap, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <FieldLabel>Split hashes</FieldLabel>
                    <dl>
                      {SPLITS.map(split => (
                        <div key={split}>
                          <dt>{split}</dt>
                          <dd>{profile.manifest.hashes[split]}</dd>
                        </div>
                      ))}
                      <div>
                        <dt>all</dt>
                        <dd>{profile.manifest.hashes.all}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
                {profile.manifest.warnings.length > 0 && (
                  <div className="dataset-lab__manifest-warnings">
                    <FieldLabel>Manifest warnings</FieldLabel>
                    {profile.manifest.warnings.map(warning => (
                      <p key={warning}>
                        <AlertCircle size={14} aria-hidden="true" />
                        {warning}
                      </p>
                    ))}
                  </div>
                )}
              </section>

              <section
                className="dataset-lab__browser"
                aria-labelledby="browser-title"
              >
                <div className="dataset-lab__browser-head">
                  <div>
                    <FieldLabel>row browser · 100 row window</FieldLabel>
                    <h2 id="browser-title">Inspect prompts and raw gold</h2>
                  </div>
                  <div className="dataset-lab__browser-actions">
                    <span>
                      {formatNumber(visibleRows.length)} matching rows
                    </span>
                    <button
                      className="dataset-lab__quiet-button"
                      onClick={resetFilters}
                      disabled={
                        filters.task === "all" &&
                        filters.stage === "all" &&
                        filters.familyId === "all" &&
                        filters.split === "all"
                      }
                    >
                      Reset filters
                    </button>
                  </div>
                </div>
                <div className="dataset-lab__filters">
                  <label>
                    <FieldLabel>Task</FieldLabel>
                    <select
                      value={filters.task}
                      onChange={event =>
                        updateFilter("task", event.target.value)
                      }
                    >
                      <option value="all">All tasks</option>
                      {options.task.map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <FieldLabel>Stage</FieldLabel>
                    <select
                      value={filters.stage}
                      onChange={event =>
                        updateFilter("stage", event.target.value)
                      }
                    >
                      <option value="all">All stages</option>
                      {options.stage.map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <FieldLabel>Family</FieldLabel>
                    <select
                      value={filters.familyId}
                      onChange={event =>
                        updateFilter("familyId", event.target.value)
                      }
                    >
                      <option value="all">All families</option>
                      {options.familyId.map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <FieldLabel>Split</FieldLabel>
                    <select
                      value={filters.split}
                      onChange={event =>
                        updateFilter("split", event.target.value)
                      }
                    >
                      <option value="all">All splits</option>
                      {SPLITS.map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="dataset-lab__browser-grid">
                  <div
                    className="dataset-lab__row-list"
                    aria-label="Dataset rows"
                  >
                    {pageRows.length === 0 ? (
                      <div className="dataset-lab__browser-empty">
                        <ClipboardList size={20} aria-hidden="true" />
                        <p>No rows match these filters.</p>
                        <button
                          className="dataset-lab__text-button"
                          onClick={resetFilters}
                        >
                          Reset filters
                        </button>
                      </div>
                    ) : (
                      pageRows.map(row => (
                        <button
                          className={`dataset-lab__row ${selectedId === row.id ? "is-selected" : ""}`}
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          aria-pressed={selectedId === row.id}
                        >
                          <span className="dataset-lab__row-main">
                            <b>{row.id}</b>
                            <small>
                              {row.metadata.task} · {row.metadata.stage}
                            </small>
                          </span>
                          <span className="dataset-lab__row-family">
                            {row.familyId}
                          </span>
                          <span className="dataset-lab__row-split">
                            {row.split}
                          </span>
                        </button>
                      ))
                    )}
                    <div className="dataset-lab__pagination">
                      <span>
                        {pageStart}–{pageEnd} of{" "}
                        {formatNumber(visibleRows.length)}
                      </span>
                      <div>
                        <button
                          className="dataset-lab__icon-button"
                          onClick={() =>
                            setPage(current => Math.max(0, current - 1))
                          }
                          disabled={page === 0}
                          aria-label="Previous row window"
                        >
                          <ChevronLeft size={17} aria-hidden="true" />
                        </button>
                        <span className="dataset-lab__page-number">
                          {page + 1} / {pageCount}
                        </span>
                        <button
                          className="dataset-lab__icon-button"
                          onClick={() =>
                            setPage(current =>
                              Math.min(pageCount - 1, current + 1)
                            )
                          }
                          disabled={page >= pageCount - 1}
                          aria-label="Next row window"
                        >
                          <ChevronRight size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <aside className="dataset-lab__inspector" aria-live="polite">
                    {selected ? (
                      <RowInspector row={selected} />
                    ) : (
                      <div className="dataset-lab__inspector-empty">
                        <ClipboardList size={22} aria-hidden="true" />
                        <div>
                          <b>Select a row</b>
                          <span>
                            Prompt, raw gold JSON, and provenance will appear
                            here. Selecting a filter clears this inspector to
                            prevent stale review.
                          </span>
                        </div>
                      </div>
                    )}
                  </aside>
                </div>
              </section>

              <p className="dataset-lab__footer-note">
                <Sparkles size={15} aria-hidden="true" />
                <span>
                  Adaptive Data process pending. Use the actual manifest and
                  review queue for quality decisions; do not infer diversity or
                  effective-row readiness from generated counts alone.
                </span>
              </p>
            </>
          )}
        </div>
      </details>
    </div>
  );
}

function RowInspector({ row }: { row: DatasetProfileRow }) {
  const { metadata } = row;
  return (
    <div className="dataset-lab__inspector-content">
      <div className="dataset-lab__inspector-top">
        <div>
          <FieldLabel>selected row</FieldLabel>
          <h3>{row.id}</h3>
        </div>
        <span className="dataset-lab__status">
          <i />
          {metadata.provenance}
        </span>
      </div>
      <dl className="dataset-lab__row-meta">
        <div>
          <dt>split</dt>
          <dd>{row.split}</dd>
        </div>
        <div>
          <dt>family</dt>
          <dd>{row.familyId}</dd>
        </div>
        <div>
          <dt>task</dt>
          <dd>{metadata.task}</dd>
        </div>
        <div>
          <dt>stage</dt>
          <dd>{metadata.stage}</dd>
        </div>
        <div>
          <dt>contract</dt>
          <dd>{metadata.contractId}</dd>
        </div>
        <div>
          <dt>gate</dt>
          <dd>
            {metadata.gate === "approval_required"
              ? "approval required"
              : "none"}{" "}
            · proposal only
          </dd>
        </div>
        {metadata.pairId && (
          <div>
            <dt>pairId</dt>
            <dd>{metadata.pairId}</dd>
          </div>
        )}
      </dl>
      <div className="dataset-lab__hash-list">
        <span>
          <Hash size={13} aria-hidden="true" />
          promptSha <code>{metadata.promptSha256}</code>
        </span>
        {metadata.publicStateSha256 && (
          <span>
            <Hash size={13} aria-hidden="true" />
            publicStateSha <code>{metadata.publicStateSha256}</code>
          </span>
        )}
      </div>
      <div className="dataset-lab__payload">
        <FieldLabel>Public prompt</FieldLabel>
        <pre>{row.prompt}</pre>
      </div>
      <div className="dataset-lab__payload">
        <FieldLabel>Raw gold JSON</FieldLabel>
        <pre>{row.completion}</pre>
      </div>
      <p className="dataset-lab__inspector-note">
        Synthetic provenance. This is a proposed completion for review; it is
        not a dispatched action and does not bypass the approval gate.
      </p>
    </div>
  );
}
