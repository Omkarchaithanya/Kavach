import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  Database,
  Fingerprint,
  FlaskConical,
  Menu,
  Moon,
  Settings2,
  ShieldCheck,
  Sun,
  Workflow,
  X,
  PanelLeft,
  Play,
} from "lucide-react";
import Recovery from "./Recovery";
import Triage from "./Triage";
import Dataset from "./Dataset";
import Evaluation from "./Evaluation";
import Release from "./Release";
import { useTheme } from "@/contexts/ThemeContext";
import { api } from "@/lib/workbench";
import { Label } from "@/components/WorkbenchUI";
import { ModelObservatory } from "@/components/ModelObservatory";
import "@/components/AgentWorkspace.css";

const navigation = [
  {
    path: "/",
    label: "Recovery",
    sub: "RETRACE",
    icon: Workflow,
    purpose: "Recover work. Preserve intent.",
    steps: [
      "Set the scenario",
      "Inspect the next step",
      "Decide at the boundary",
    ],
  },
  {
    path: "/triage",
    label: "Fraud triage",
    sub: "KAVACH",
    icon: Fingerprint,
    purpose: "Turn uncertain reports into a careful handoff.",
    steps: [
      "Provide synthetic evidence",
      "Inspect the policy gate",
      "Review the analyst brief",
    ],
  },
  {
    path: "/dataset",
    label: "Data lab",
    sub: "AUTHOR",
    icon: Database,
    purpose: "Understand what the model will learn.",
    steps: [
      "Inspect the seed",
      "Review rows & provenance",
      "Check processing readiness",
    ],
  },
  {
    path: "/evaluation",
    label: "Evaluation",
    sub: "MEASURE",
    icon: FlaskConical,
    purpose: "Separate model behavior from runtime protection.",
    steps: [
      "Define the experiment",
      "Measure actual outcomes",
      "Compare with evidence",
    ],
  },
  {
    path: "/release",
    label: "Training & release",
    sub: "OWN",
    icon: ArrowUpRight,
    purpose: "Build, customize, and release—with proof.",
    steps: [
      "Inspect the requirements",
      "Track real artifacts",
      "Verify both release hosts",
    ],
  },
];

export default function Home() {
  const [location] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tweaks, setTweaks] = useState(false);
  const [density, setDensity] = useState("balanced");
  const [model, setModel] = useState("Checking service…");
  const [homeView, setHomeView] = useState<"demo" | "workspace">(() =>
    window.location.hash === "#recovery-workspace" ? "workspace" : "demo"
  );
  useEffect(() => {
    const syncHash = () => {
      setHomeView(
        window.location.hash === "#recovery-workspace" ? "workspace" : "demo"
      );
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [location]);
  function openRecoveryWorkspace() {
    setHomeView("workspace");
    window.requestAnimationFrame(() =>
      document
        .getElementById("recovery-workspace")
        ?.focus({ preventScroll: true })
    );
  }
  useEffect(() => {
    let active = true;
    api
      .meta()
      .then(meta => {
        if (active) setModel(meta.model);
      })
      .catch(() => {
        if (active) setModel("Service unavailable");
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setMobileOpen(false);
  }, [location]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setTweaks(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const current =
    navigation.find(item => item.path === location) || navigation[0];
  return (
    <div className={`workbench agent-workbench density-${density}`}>
      <a href="#workspace-main" className="skip-link">
        Skip to workspace
      </a>
      <aside
        id="workspace-navigation"
        className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}
      >
        <Link href="/" className="wordmark" aria-label="RETRACE × KAVACH home">
          <img
            className="brand-glyph"
            src="/manus-storage/public/async-images/Pyg8IOLABcmIcl163kQPX7/image-1.webp"
            alt=""
          />
          <div>
            <strong>
              RETRACE<span> × </span>
            </strong>
            <small>KAVACH</small>
          </div>
        </Link>
        <div className="workspace-edition">
          <span>ADAPTIVE EVIDENCE LAB</span>
          <small>Experiment workbench / 01</small>
        </div>
        <Label className="sidebar-label">Workspace</Label>
        <nav aria-label="Workbench navigation">
          {navigation.map((item, index) => (
            <Link
              key={item.path}
              href={item.path}
              aria-current={location === item.path ? "page" : undefined}
              className={`nav-link ${location === item.path ? "active" : ""}`}
            >
              <item.icon size={19} strokeWidth={1.6} />
              <span>
                {item.label}
                <small>{item.sub}</small>
              </span>
              <span className="nav-index">
                {String(index + 1).padStart(2, "0")}
              </span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="lab-state">
            <ShieldCheck size={19} />
            <div>
              <strong>Simulation only</strong>
              <small>No external actions</small>
            </div>
          </div>
          <p>
            Models propose.
            <br />
            Runtime verifies.
            <br />
            <span>Humans decide.</span>
          </p>
          <a
            href="https://hackculture.io/hackathons/adaptive-intelligence-challenge"
            target="_blank"
            rel="noreferrer"
          >
            Adaptive Intelligence
            <br />
            Challenge <ArrowUpRight size={14} />
          </a>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-expanded={mobileOpen}
            aria-controls="workspace-navigation"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="breadcrumb">
            <span>
              <PanelLeft size={14} /> WORKSPACE
            </span>
            <span className="breadcrumb-separator">/</span>
            <b>{current.label}</b>
          </div>
          <div className="topbar-actions">
            <span className="workspace-sandbox-label">
              <span /> Research prototype
            </span>
            <button
              className="icon-button"
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main
          id="workspace-main"
          className={`main-content route-${current.sub.toLowerCase()}`}
          tabIndex={-1}
        >
          <div className="workspace-route-heading">
            <div>
              <current.icon size={17} />
              <span>
                {current.sub} / {current.purpose}
              </span>
            </div>
            <span className="workspace-route-index">
              EXPERIMENT{" "}
              {String(navigation.indexOf(current) + 1).padStart(2, "0")}
            </span>
          </div>
          {location === "/" ? (
            <>
              <div
                className="workspace-view-switch"
                role="group"
                aria-label="Recovery view"
              >
                <button
                  type="button"
                  className={homeView === "demo" ? "is-active" : ""}
                  aria-pressed={homeView === "demo"}
                  onClick={() => setHomeView("demo")}
                >
                  <Play size={14} /> Agent overview
                </button>
                <button
                  type="button"
                  className={homeView === "workspace" ? "is-active" : ""}
                  aria-pressed={homeView === "workspace"}
                  onClick={() => setHomeView("workspace")}
                >
                  <Workflow size={15} /> Recovery workspace{" "}
                  <ArrowRight size={14} />
                </button>
              </div>
              <div hidden={homeView !== "demo"}>
                <ModelObservatory
                  onOpenWorkspace={openRecoveryWorkspace}
                  visible={homeView === "demo"}
                />
              </div>
              <div
                hidden={homeView !== "workspace"}
                id="recovery-workspace"
                tabIndex={-1}
              >
                <div
                  className="workspace-journey"
                  aria-label="Recovery workflow"
                >
                  {current.steps.map((step, index) => (
                    <span key={step}>
                      <b>0{index + 1}</b>
                      {step}
                      {index < 2 && <ArrowRight size={13} />}
                    </span>
                  ))}
                </div>
                <Recovery />
              </div>
            </>
          ) : (
            <>
              <div
                className="workspace-journey"
                aria-label={`${current.label} workflow`}
              >
                {current.steps.map((step, index) => (
                  <span key={step}>
                    <b>0{index + 1}</b>
                    {step}
                    {index < 2 && <ArrowRight size={13} />}
                  </span>
                ))}
              </div>
              {location === "/triage" ? (
                <Triage />
              ) : location === "/dataset" ? (
                <Dataset />
              ) : location === "/evaluation" ? (
                <Evaluation />
              ) : (
                <Release />
              )}
            </>
          )}
        </main>
        <footer className="workspace-footer">
          <span>
            Evidence-grounded agents · temporary sessions · no live financial
            actions
          </span>
          <span>Own trained weights: pending</span>
        </footer>
      </div>
      <button
        className="tweaks-button"
        aria-expanded={tweaks}
        aria-controls="workspace-tweaks"
        onClick={() => setTweaks(!tweaks)}
      >
        <Settings2 size={16} /> Tweaks
      </button>
      {tweaks && (
        <section
          id="workspace-tweaks"
          className="tweaks-panel"
          aria-label="Workspace tweaks"
        >
          <header>
            <strong>Tweaks</strong>
            <button
              className="icon-button"
              aria-label="Close tweaks"
              onClick={() => setTweaks(false)}
            >
              <X size={18} />
            </button>
          </header>
          <label className="field">
            <Label>Workspace density</Label>
            <select
              value={density}
              onChange={event => setDensity(event.target.value)}
            >
              <option value="balanced">Balanced / operational</option>
              <option value="compact">Compact / analyst</option>
              <option value="spacious">Spacious / presentation</option>
            </select>
          </label>
          <button className="button-secondary" onClick={toggleTheme}>
            {theme === "dark"
              ? "Switch to mineral light"
              : "Switch to carbon dark"}
          </button>
          <div className="workspace-engine-detail">
            <Label>Hosted demo engine</Label>
            <code>{model}</code>
            <p>
              Used only when explicitly selected. Not our Adaption-trained
              checkpoint.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
