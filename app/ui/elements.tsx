"use client";
import {appUrl} from "../../lib/apply/mobile-runtime";

import { tr } from "../../lib/apply/i18n";

import { Children, isValidElement, useEffect, useId, useRef, useState, type ReactNode, type SelectHTMLAttributes, type ReactElement, type ChangeEvent } from "react";
import { ArrowDownToLine, Building2, Check, ChevronDown, FileText, House, MapPin, Laptop, LoaderCircle, Plus, TriangleAlert, X } from "lucide-react";
import { Select as StyledSelect } from "@base-ui/react/select";
import { DOC_TYPES, STATUSES, STATUS, statusInfo, workLabel, type ApplicationSummary, type DocKind, type Status } from "../../lib/apply/model";

export function Brand() {
  return <span className="brand"><img className="brand-mark" src={appUrl("apply-brand-v17.svg")} width={38} height={38} alt="" aria-hidden="true"/><span className="brand-wordmark">Apply<span className="brand-period">.</span></span></span>;
}

export function CompanyLogo({ app, large = false }: { app: Pick<ApplicationSummary, "id" | "company" | "logoDomain" | "hasLogo" | "lastUpdated">; large?: boolean }) {
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const company = app.company.trim();
  const uploaded = app.hasLogo ? appUrl("api/applications/" + app.id + "/logo") + "?v=" + encodeURIComponent(app.lastUpdated ?? "") : null;
  const logo = [uploaded].find((source) => source && !unavailable.includes(source));
  const initials = company.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  return (
    <span aria-hidden="true" className={"company-logo" + (large ? " large" : "")}>
      {logo ? <img src={logo} alt="" referrerPolicy="no-referrer" onError={() => setUnavailable((previous) => [...previous, logo])} /> : initials || <Building2 size={20} />}
    </span>
  );
}

export function LocationLine({ app }: { app: Pick<ApplicationSummary, "city" | "country"> }) {
  const text = [app.city, app.country].filter(Boolean).join(", ");
  return <span className="location-line" title={text || tr("Sede non indicata")}><MapPin size={15} aria-hidden="true" /><span>{text || tr("Sede non indicata")}</span></span>;
}

export function WorkTag({ app }: { app: Pick<ApplicationSummary, "workMode" | "workDetails"> }) {
  const Icon = app.workMode === "remote" ? Laptop : app.workMode === "hybrid" ? House : app.workMode === "onsite" ? Building2 : MapPin;
  return <span className={"work-tag work-" + (app.workMode ?? "unknown")} title={workLabel(app, true)}><Icon size={15} aria-hidden="true" /><span>{workLabel(app)}</span></span>;
}

export function StatusPill({ status }: { status: Status | null }) {
  const data = statusInfo(status);
  return <span className={"status-pill tone-" + data.tone}><span className="status-dot" />{data.label}</span>;
}

export function StatusControl({ status, onChange, busy = false }: { status: Status | null; onChange: (value: Status | null) => void; busy?: boolean }) {
  const data = statusInfo(status);
  return <Select aria-label={tr("Stato della candidatura")} className={"status-pill status-control tone-"+data.tone} value={status??""} disabled={busy} prefix={<span className="status-dot"/>} busy={busy} onChange={event=>onChange((event.target.value||null) as Status|null)}><option value="">{tr("Senza stato")}</option>{STATUSES.map(v=><option key={v} value={v}>{STATUS[v].label}</option>)}</Select>;
}

/** Accessible, keyboard-operable dropdown with the same theme as its trigger. */
export function Select({ children, className = "", value, defaultValue, onChange, disabled, required, name, id, prefix, busy, ...props }: Omit<SelectHTMLAttributes<HTMLSelectElement>,"prefix">&{prefix?:ReactNode;busy?:boolean}) {
 const trigger=useRef<HTMLButtonElement>(null);
 const [container,setContainer]=useState<HTMLElement|null>(null);
 const items=Children.toArray(children).filter((child):child is ReactElement<{value?:string;children?:ReactNode;disabled?:boolean} >=>isValidElement(child)&&child.type==="option").map(option=>({value:String(option.props.value??option.props.children??""),label:option.props.children,disabled:!!option.props.disabled}));
 const selected=String(value??defaultValue??items[0]?.value??"");
 const label=items.find(i=>i.value===selected)?.label??selected;
 useEffect(()=>{setContainer(trigger.current?.closest("dialog")??null);},[]);
 const accessibleLabel=props["aria-label"];
 const statusPicker=className.includes("status-control");
 return <span className={"select-wrap themed-select "+className}>
  <StyledSelect.Root value={selected} name={name} id={id} disabled={disabled} required={required} modal={false} onValueChange={v=>{if(v!==null&&onChange){const target={value:String(v)} as HTMLSelectElement;onChange({target,currentTarget:target} as ChangeEvent<HTMLSelectElement>);}}}>
    <StyledSelect.Trigger ref={trigger} className="themed-select-trigger" aria-label={accessibleLabel} title={props.title} aria-describedby={props["aria-describedby"]}>{prefix}<span className="themed-select-text">{label}</span>{busy?<LoaderCircle size={14} className="spin"/>:<StyledSelect.Icon className="themed-select-chevron"><ChevronDown size={16}/></StyledSelect.Icon>}</StyledSelect.Trigger>
    <StyledSelect.Portal container={container??undefined}><StyledSelect.Positioner className={"themed-select-positioner"+(statusPicker?" status-menu-positioner":"")} sideOffset={6} align={statusPicker?"end":"start"} alignItemWithTrigger={false}><StyledSelect.Popup className={"themed-select-popup "+(className.split(" ").find(c=>c.startsWith("tone-"))??"")+(statusPicker?" status-menu-popup":"")}><StyledSelect.List className="themed-select-list">{items.map((item,i)=><StyledSelect.Item key={item.value+"-"+i} value={item.value} disabled={item.disabled} className="themed-select-item"><StyledSelect.ItemText>{statusPicker?<span className={"status-menu-label tone-"+statusInfo((item.value||null) as Status|null).tone}><span className="status-dot"/>{item.label}</span>:item.label}</StyledSelect.ItemText><StyledSelect.ItemIndicator><Check size={17}/></StyledSelect.ItemIndicator></StyledSelect.Item>)}</StyledSelect.List></StyledSelect.Popup></StyledSelect.Positioner></StyledSelect.Portal>
  </StyledSelect.Root>
 </span>;
}

export function Field({ label, children, wide = false, hint }: { label: string; children: ReactNode; wide?: boolean; hint?: string }) {
  return <label className={"field" + (wide ? " wide" : "")}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Empty({ icon, title, action, compact = false, description }: { icon: ReactNode; title: string; action?: ReactNode; compact?: boolean; description?: string }) {
  return (
    <div className={"empty" + (compact ? " compact" : "")}>
      <div className="empty-icon" aria-hidden="true">{icon}</div>
      <p>{title}</p>
      {description && <span>{description}</span>}
      {action}
    </div>
  );
}

export function Busy({ label = tr("Caricamento…") }: { label?: string }) {
  return <div className="busy" role="status"><LoaderCircle size={20} className="spin" />{label}</div>;
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <TriangleAlert size={18} />
      <span>{message}</span>
      {retry && <button className="text-button" type="button" onClick={retry}>{tr("Riprova")}</button>}
    </div>
  );
}

export function NewButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return <button type="button" onClick={onClick} className={"button primary new-button " + className} aria-label={tr("Nuova candidatura")}><Plus size={17} /><span className="new-button-label">{tr("Nuova candidatura")}</span><span className="new-button-short" aria-hidden="true">{tr("Nuova")}</span></button>;
}

export function Dialog({ title, children, close, busy, wide = false, description, className = "" }: { title: string; children: ReactNode; close: () => void; busy?: boolean; wide?: boolean; description?: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const backdropDown=useRef(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return (
    <dialog
      ref={dialog} className={"dialog" + (wide ? " dialog-wide" : "") + " " + className} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}
      onPointerDown={(event)=>{backdropDown.current=event.currentTarget===event.target;}}
      onPointerCancel={()=>{backdropDown.current=false;}}
      onClick={(event) => { if (backdropDown.current&&event.currentTarget === event.target && !busy) close();backdropDown.current=false; }}
    >
      <div className="dialog-panel">
        <header className="dialog-header">
          <div><h2 id={titleId}>{title}</h2>{description && <p>{description}</p>}</div>
          <button type="button" className="icon-button" aria-label={tr("Chiudi")} onClick={close} disabled={busy}><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function FileGlyph({ kind }: { kind: DocKind }) {
  return <span className={"file-glyph file-" + kind} title={DOC_TYPES[kind]}><FileText size={20} /></span>;
}

export function DownloadLink({ href, label = tr("Scarica"), iconOnly = false }: { href: string; label?: string; iconOnly?: boolean }) {
  return <a className={iconOnly ? "icon-button" : "button secondary"} href={href} download aria-label={label} title={label}><ArrowDownToLine size={17} />{!iconOnly && label}</a>;
}

export function FormSubmit({ busy, label = tr("Salva"), busyLabel = tr("Salvataggio…") }: { busy: boolean; label?: string; busyLabel?: string }) {
  return <button type="submit" className="button primary" disabled={busy}>{busy && <LoaderCircle className="spin" size={16} />}{busy ? busyLabel : label}</button>;
}
