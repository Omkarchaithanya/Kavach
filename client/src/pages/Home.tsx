import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Activity, ArrowUpRight, Database, Fingerprint, FlaskConical, Menu, Moon, Settings2, Sun, Workflow, X } from "lucide-react";
import Recovery from "./Recovery";
import Triage from "./Triage";
import Dataset from "./Dataset";
import Evaluation from "./Evaluation";
import Release from "./Release";
import { useTheme } from "@/contexts/ThemeContext";
import { api } from "@/lib/workbench";
import { Label } from "@/components/WorkbenchUI";
const navigation = [ { path: "/", label: "Recovery", sub: "RETRACE", icon: Workflow }, { path: "/triage", label: "Fraud triage", sub: "KAVACH", icon: Fingerprint }, { path: "/dataset", label: "Data lab", sub: "AUTHOR", icon: Database }, { path: "/evaluation", label: "Evaluation", sub: "MEASURE", icon: FlaskConical }, { path: "/release", label: "Training & release", sub: "OWN", icon: ArrowUpRight } ];
export default function Home() {
  const [location] = useLocation(); const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false); const [tweaks, setTweaks] = useState(false); const [density, setDensity] = useState("balanced");
  const [model, setModel] = useState("Checking model service…");
  useEffect(() => { let active = true; api.meta().then(m => { if (active) setModel(m.model); }).catch(() => { if (active) setModel("Service connecting"); }); return () => { active = false; }; }, []);
  useEffect(() => { setMobileOpen(false); }, [location]);
  const current = navigation.find(n => n.path === location) || navigation[0];
  return <div className={`workbench density-${density}`}>
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <Link href="/" className="wordmark" aria-label="RETRACE workbench home"><img className="brand-glyph" src="/manus-storage/public/async-images/Pyg8IOLABcmIcl163kQPX7/image-1.webp" alt="" /><div><strong>RETRACE<span> / </span></strong><small>KAVACH WORKBENCH</small></div></Link>
      <div className="sidebar-rule" /><Label className="sidebar-label">Adaptive intelligence lab</Label>
      <nav aria-label="Workbench navigation">{navigation.map(item => <Link href={item.path} className={`nav-link ${location === item.path ? "active" : ""}`} key={item.path}><item.icon size={19} strokeWidth={1.5} /><span>{item.label}<small>{item.sub}</small></span>{location === item.path && <i />}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="lab-state"><span className="state-dot" /><div><strong>Prototype environment</strong><small>Simulated external effects</small></div></div><p>Models propose.<br />The runtime verifies.<br />Humans decide.</p><a href="https://hackculture.io/hackathons/adaptive-intelligence-challenge" target="_blank" rel="noreferrer">Adaptive Intelligence Challenge<ArrowUpRight size={13} /></a><span className="sidebar-version">BUILD v0.1 / SOLO ENTRY</span></div>
    </aside>
    {mobileOpen && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <div className="workspace"><header className="topbar"><button className="icon-button mobile-menu" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={19} /> : <Menu size={19} />}</button><div className="breadcrumb">WORKBENCH<span>/</span><b>{current.label.toUpperCase()}</b></div><div className="topbar-actions"><span className="model-label"><Activity size={13} />{model}</span><button className="icon-button" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme}>{theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</button></div></header>
      <main className="main-content">{location === "/triage" ? <Triage /> : location === "/dataset" ? <Dataset /> : location === "/evaluation" ? <Evaluation /> : location === "/release" ? <Release /> : <Recovery />}</main>
      <footer className="workspace-footer"><span>Evidence-grounded agents. No live financial actions.</span><span>ADAPTION TRAINING / PENDING</span></footer>
    </div>
    <button className="tweaks-button" aria-expanded={tweaks} onClick={() => setTweaks(!tweaks)}><Settings2 size={15} />Tweaks</button>
    {tweaks && <section className="tweaks-panel"><header><strong>Tweaks</strong><button className="icon-button" aria-label="Close tweaks" onClick={() => setTweaks(false)}><X size={15} /></button></header><label className="field"><Label>Workspace density</Label><select value={density} onChange={e => setDensity(e.target.value)}><option value="balanced">Balanced / operational</option><option value="compact">Compact / analyst</option><option value="spacious">Spacious / presentation</option></select></label><button className="text-button" onClick={toggleTheme}>{theme === "dark" ? "Light paper" : "Dark ink"} theme</button></section>}
  </div>;
}
