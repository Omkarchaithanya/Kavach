import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  FileCheck2,
  LockKeyhole,
  Play,
  RotateCcw,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import {
  clampReplayStage,
  finalReplayStage,
  nextReplayStage,
  replayStages,
} from "@/lib/agentReplay";
import "./AgentReplay.css";

export function AgentReplay({
  onOpenWorkspace,
  visible = true,
}: {
  onOpenWorkspace: () => void;
  visible?: boolean;
}) {
  const [stage, setStage] = useState(0);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (!visible) setPlaying(false);
  }, [visible]);
  useEffect(() => {
    const pauseIfHidden = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", pauseIfHidden);
    return () =>
      document.removeEventListener("visibilitychange", pauseIfHidden);
  }, []);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduced(query.matches);
      if (query.matches) setPlaying(false);
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!playing || reduced) return;
    if (stage === finalReplayStage) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStage(nextReplayStage), 2600);
    return () => window.clearTimeout(timer);
  }, [playing, stage, reduced]);
  const active = replayStages[stage];
  function seek(next: number) {
    setStarted(true);
    setPlaying(false);
    setStage(clampReplayStage(next));
  }
  function play() {
    setStarted(true);
    if (stage === finalReplayStage) {
      setStage(0);
      setPlaying(!reduced);
      return;
    }
    if (reduced) {
      if (started) setStage(nextReplayStage);
      return;
    }
    setPlaying(previous => !previous);
  }
  return (
    <section
      className={`agent-replay ${playing ? "is-playing" : ""}`}
      aria-labelledby="agent-replay-title"
    >
      <header className="replay-heading">
        <div>
          <span className="replay-kicker">
            <span /> AGENT REPLAY / SYNTHETIC SCENARIO
          </span>
          <h2 id="agent-replay-title">
            See the decision.
            <br />
            <em>Not just the answer.</em>
          </h2>
        </div>
        <p>
          One changed request. One uncertain order.
          <br />
          Watch the agent reach its human boundary.
        </p>
      </header>
      <div className="replay-workspace">
        <aside className="replay-context" aria-label="Synthetic scenario input">
          <span className="replay-label">01 / The human request</span>
          <blockquote>
            “Make it <strong>10 desks</strong>.<br />
            Keep the chairs and delivery.”
          </blockquote>
          <div className="replay-intent-diff">
            <span>Desks</span>
            <span>
              <s>20</s>
              <ArrowRight size={13} /> <b>10</b>
            </span>
          </div>
          <div className="replay-preserve">
            <Check size={14} /> 20 chairs preserved
          </div>
          <div className="replay-preserve">
            <Check size={14} /> Delivery stays booked
          </div>
          <div className="replay-timeout">
            <ScanLine size={16} />
            <span>
              Order response timed out.
              <br />
              <b>Outcome is unknown.</b>
            </span>
          </div>
        </aside>
        <div className="replay-process">
          <div className="replay-process-top">
            <span className="replay-label">02 / Evidence-first agent</span>
            <span
              className={`replay-state ${stage === finalReplayStage && started ? "is-waiting" : ""}`}
            >
              {!started
                ? "Ready to replay"
                : stage === finalReplayStage
                  ? "Stopped for review"
                  : playing
                    ? "Playing illustration"
                    : "Replay paused"}
            </span>
          </div>
          <div className="replay-agent-mark" aria-hidden="true">
            <div className="replay-orbit orbit-one" />
            <div className="replay-orbit orbit-two" />
            <div className="replay-agent-core">
              {stage === finalReplayStage && started ? (
                <LockKeyhole size={29} strokeWidth={1.4} />
              ) : (
                <ScanLine size={29} strokeWidth={1.4} />
              )}
            </div>
            <span className="replay-orbit-point" />
          </div>
          <div
            className="replay-stage-copy"
            aria-live="polite"
            aria-atomic="true"
          >
            <span className="replay-label">
              {started
                ? `STEP 0${stage + 1} / 05`
                : "BOUNDED RECOVERY · EXPLAINED"}
            </span>
            <h3>
              {started ? active.title : "An agent that knows when to stop."}
            </h3>
            <p>
              {started
                ? active.detail
                : "Play the synthetic sequence, inspect each stage, then try the real simulator. Nothing runs until you choose."}
            </p>
          </div>
          <div className="replay-stage-track" aria-label="Replay stages">
            {replayStages.map((item, index) => (
              <button
                key={item.label}
                type="button"
                onClick={() => seek(index)}
                className={
                  stage === index
                    ? "is-current"
                    : index < stage
                      ? "is-past"
                      : ""
                }
                aria-pressed={stage === index}
                aria-label={`Inspect stage ${index + 1}: ${item.label}`}
              >
                <span>
                  {index < stage ? <Check size={12} /> : `0${index + 1}`}
                </span>
                <small>{item.label}</small>
              </button>
            ))}
          </div>
        </div>
        <aside
          className="replay-output"
          aria-label="Illustrative proposal and evidence"
        >
          <span className="replay-label">03 / Decision receipt</span>
          <div className="replay-output-title">
            <ShieldCheck size={18} />
            <span>Proposal ≠ permission</span>
          </div>
          <div className="replay-output-row">
            <span>OPERATION</span>
            <strong>{started ? active.operation : "NOT STARTED"}</strong>
          </div>
          <div className="replay-output-row">
            <span>EVIDENCE</span>
            <p>
              {started
                ? active.evidence
                : "Synthetic inputs only. No live account data."}
            </p>
          </div>
          <div className="replay-output-row">
            <span>RESULT</span>
            <p>
              {started
                ? active.result
                : "Waiting for you to start the illustration."}
            </p>
          </div>
          <div className="replay-approval">
            <LockKeyhole size={17} />
            <span>
              <b>Human checkpoint</b>
              {stage === finalReplayStage && started
                ? "No approval granted."
                : "The replay stops before approval."}
            </span>
          </div>
          <button
            type="button"
            className="replay-workspace-link"
            onClick={onOpenWorkspace}
          >
            Try the real simulator <ArrowRight size={15} />
          </button>
        </aside>
      </div>
      <footer className="replay-controls">
        <div className="replay-playback">
          <button type="button" className="replay-primary" onClick={play}>
            {playing ? (
              <CirclePause size={17} />
            ) : stage === finalReplayStage ? (
              <RotateCcw size={17} />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            {reduced
              ? stage === finalReplayStage
                ? "Restart replay"
                : !started
                  ? "Start step-by-step demo"
                  : "Next replay step"
              : playing
                ? "Pause replay"
                : !started
                  ? "Play agent demo"
                  : stage === finalReplayStage
                    ? "Replay agent demo"
                    : "Resume replay"}
          </button>
          <button
            type="button"
            className="replay-arrow"
            aria-label="Previous replay stage"
            disabled={stage === 0}
            onClick={() => seek(stage - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="replay-arrow"
            aria-label="Next replay stage"
            disabled={stage === finalReplayStage}
            onClick={() => seek(stage + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <p>
          <FileCheck2 size={14} /> Illustrative only · no live Adaption calls,
          credit spend, or external actions.
          {reduced ? " Reduced motion: manual steps." : ""}
        </p>
      </footer>
    </section>
  );
}
