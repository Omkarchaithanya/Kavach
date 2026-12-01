import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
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
} from "lucide-react";
import Recovery from "./Recovery";
import Triage from "./Triage";
import Dataset from "./Dataset";
import Evaluation from "./Evaluation";
import Release from "./Release";
import { useTheme } from "@/contexts/ThemeContext";
import { api } from "@/lib/workbench";
import { Label } from "@/components/WorkbenchUI";
import { ChallengeOverview } from "@/components/ChallengeOverview";

const navigation = [
  { path: "/", label: "Recovery", sub: "RETRACE", icon: Workflow },
  { path: "/triage", label: "Fraud triage", sub: "KAVACH", icon: Fingerprint },
  { path: "/dataset", label: "Data lab", sub: "AUTHOR", icon: Database },
  {
    path: "/evaluation",
    label: "Evaluation",
    sub: "MEASURE",
    icon: FlaskConical,
  },
  {
    path: "/release",
    label: "Training & release",
    sub: "OWN",
    icon: ArrowUpRight,
  },
];

export default function Home() {
  const [location] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tweaks, setTweaks] = useState(false);
  const [density, setDensity] = useState("balanced");
  const [model, setModel] = useState("Checking service…");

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
    <div className={`workbench density-${density}`}>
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
        <Label className="sidebar-label">Control room</Label>
        <nav aria-label="Workbench navigation">
          {navigation.map((item, index) => (
            <Link
              key={item.path}
              href={item.path}
              aria-current={location === item.path ? "page" : undefined}
              className={`nav-link ${location === item.path ? "active" : ""}`}
            >
              <item.icon size={20} strokeWidth={1.6} />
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
            <ShieldCheck size={20} />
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
            Humans decide.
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
            <span>ADAPTIVE EVIDENCE LAB</span>
            <span className="breadcrumb-separator">/</span>
            <b>{current.label}</b>
          </div>
          <div className="topbar-actions">
            <span className="model-label">
              <span className="model-label-caption">HOSTED ENGINE</span>
              <code>{model}</code>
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
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </header>
        <main id="workspace-main" className="main-content" tabIndex={-1}>
          {location === "/" && <ChallengeOverview />}
          {location === "/triage" ? (
            <Triage />
          ) : location === "/dataset" ? (
            <Dataset />
          ) : location === "/evaluation" ? (
            <Evaluation />
          ) : location === "/release" ? (
            <Release />
          ) : (
            <Recovery />
          )}
        </main>
        <footer className="workspace-footer">
          <span>
            Evidence-grounded agents · temporary demo sessions · no live
            financial actions
          </span>
          <span>Adaption weights: pending</span>
        </footer>
      </div>
      <button
        className="tweaks-button"
        aria-expanded={tweaks}
        aria-controls="workspace-tweaks"
        onClick={() => setTweaks(!tweaks)}
      >
        <Settings2 size={16} />
        Tweaks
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
        </section>
      )}
    </div>
  );
}
