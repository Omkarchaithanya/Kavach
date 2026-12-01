import type { ReactNode } from "react";
import type { Engine } from "@shared/workbench";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { engineLabels } from "@/lib/workbench";

export function Label({ children, className = "" }: { children: ReactNode; className?: string }) { return <span className={`eyebrow ${className}`}>{children}</span>; }
export function Status({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" }) { return <span className={`status status-${tone}`}><i />{children}</span>; }
export function Panel({ title, number, actions, children, className = "" }: { title: string; number?: string; actions?: ReactNode; children: ReactNode; className?: string }) { return <section className={`panel ${className}`}><header className="panel-head"><div>{number && <Label>{number}</Label>}<h2>{title}</h2></div>{actions}</header>{children}</section>; }
export function Action({ children, busy, secondary, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; secondary?: boolean }) { return <button {...props} disabled={props.disabled || busy} className={`${secondary ? "button-secondary" : "button-primary"} ${props.className || ""}`}>{busy ? <LoaderCircle size={16} className="spin" /> : null}{children}{!secondary && !busy ? <ArrowRight size={16} /> : null}</button>; }
export function EnginePicker({ value, onChange, disabled }: { value: Engine; onChange: (value: Engine) => void; disabled?: boolean }) { return <label className="field"><Label>Decision engine</Label><select value={value} onChange={e => onChange(e.target.value as Engine)} disabled={disabled}>{Object.entries(engineLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>; }
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) { return <label className="field"><Label>{label}</Label>{children}{hint && <small>{hint}</small>}</label>; }
export function ErrorNotice({ error }: { error: string | null }) { return error ? <div className="error-notice" role="alert">{error}</div> : null; }
export function Empty({ title, detail, icon }: { title: string; detail: string; icon?: ReactNode }) { return <div className="empty-state">{icon}<h3>{title}</h3><p>{detail}</p></div>; }
export function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) { return <div className="metric"><Label>{label}</Label><strong>{value}</strong><small>{detail}</small></div>; }
