import { ArrowRight, ExternalLink, GitBranch, Route } from "lucide-react";
import { Link } from "wouter";
import { Label, Panel, Status } from "@/components/WorkbenchUI";
import "./ChallengeEvidence.css";

const workflow = [
  {
    number: "01",
    title: "Adaptive Data",
    detail: "Turn source material into inspectable adaptive data.",
    status: "Connected · processing pending",
    tone: "amber" as const,
    href: "https://adaptionlabs.ai/adaptive-data",
  },
  {
    number: "02",
    title: "AutoScientist",
    detail: "Train and compare an actual compact model, not a prompt-only proxy.",
    status: "Training pending",
    tone: "amber" as const,
    href: "https://docs.adaptionlabs.ai/autoscientist/supported-models/",
  },
  {
    number: "03",
    title: "Visualize",
    detail: "Make data coverage, baseline gain, and failure evidence judge-readable.",
    status: "Evidence pending",
    tone: "amber" as const,
    href: "https://adaptionlabs.ai/visualize",
  },
  {
    number: "04",
    title: "Open weights",
    detail: "Release reproducible weights to both Hugging Face and Kaggle.",
    status: "Not released",
    tone: "amber" as const,
    href: "https://huggingface.co/",
  },
];

const walkthrough = [
  { number: "01", label: "Recovery", detail: "See the learned-intent harness in context.", href: "/" },
  { number: "02", label: "Data lab", detail: "Inspect authored source rows and dataset boundaries.", href: "/dataset" },
  { number: "03", label: "Evaluation", detail: "Run the finite smoke fixture and separate raw proposals from outcomes.", href: "/evaluation" },
  { number: "04", label: "Release", detail: "Review the challenge evidence, blockers, and release checklist.", href: "/release" },
];

export function ChallengeOverview() {
  return (
    <Panel title="Adaptive Intelligence Challenge" number="CH" className="challenge-overview">
      <div className="challenge-overview-intro">
        <div>
          <Label>Official theme</Label>
          <h2>Build, Customize &amp; Release Your Model</h2>
          <p>
            RETRACE learned intent and evidence next-step is the primary use case; KAVACH is the conservative application layer. This is a custom model harness around that use case, not a trained hackathon submission.
          </p>
        </div>
        <a className="challenge-source" href="https://hackculture.io/hackathons/adaptive-intelligence-challenge" target="_blank" rel="noreferrer">
          Official brief <ExternalLink size={14} />
        </a>
      </div>

      <div className="challenge-workflow" aria-label="Mandatory challenge workflow">
        {workflow.map((stage, index) => (
          <a className="challenge-workflow-step" href={stage.href} target="_blank" rel="noreferrer" key={stage.number}>
            <span className="challenge-step-number">{stage.number}</span>
            <div>
              <div className="challenge-step-title"><strong>{stage.title}</strong><ExternalLink size={13} /></div>
              <p>{stage.detail}</p>
              <Status tone={stage.tone}>{stage.status}</Status>
            </div>
            {index < workflow.length - 1 && <ArrowRight className="challenge-step-arrow" size={15} aria-hidden="true" />}
          </a>
        ))}
      </div>

      <div className="challenge-overview-footer">
        <div className="challenge-thesis"><GitBranch size={16} /><span>Evidence first: application behaviour is useful context, but only Adaption processing, baseline comparison, and dual-host release establish the entry.</span></div>
        <Link className="button-secondary challenge-evidence-link" href="/release">View challenge evidence <ArrowRight size={15} /></Link>
      </div>

      <details className="challenge-walkthrough">
        <summary><Route size={15} /> Judge walkthrough <span>4 stops · existing routes only</span></summary>
        <div className="challenge-walkthrough-grid">
          {walkthrough.map(step => (
            <Link className="challenge-walkthrough-step" href={step.href} key={step.number}>
              <span className="challenge-step-number">{step.number}</span>
              <span><strong>{step.label}</strong><small>{step.detail}</small></span>
              <ArrowRight size={14} />
            </Link>
          ))}
        </div>
      </details>
    </Panel>
  );
}

export default ChallengeOverview;
