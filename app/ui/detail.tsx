"use client";
import { moduleTitle } from "../../lib/apply/display-labels";
import { tr } from "../../lib/apply/i18n";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BriefcaseBusiness, CalendarClock, CalendarDays, Check, ChevronRight, CircleDollarSign, Clock3, Copy, ExternalLink,
  FileText, History, ImagePlus, Link2, LoaderCircle, MapPin, MoreHorizontal, Plus, Send, StickyNote, Trash2, UserRound, PencilLine, Wallet, CalendarCheck, Gift, Sparkles, LayoutGrid, ArrowUpRight, FolderOpen, FileCheck2, Mail, CircleCheck, Upload, ArrowLeft, ChevronDown, MessageCircle, ClipboardCheck,
} from "lucide-react";
import {
  DOC_TYPES, EVENT_TYPES, LOGO_LIMIT, WORK, WORK_MODES, isOpportunity, formatDay, formatMoment, formatSalary, fileLabel, fileSize, romeNow, statusInfo,
  type Application, type ApplicationDetail, type ApplicationField, type ApplicationInput, type DocKind, type DocumentVersion,
  type TimelineEvent, type WorkMode,
} from "../../lib/apply/model";
import { api, appPath, docFile, errorText } from "../../lib/apply/client";
import { cleanDomain, safeHttpUrl } from "../../lib/apply/validation";
import { Busy, CompanyLogo, DownloadLink, Empty, ErrorBox, Field, FileGlyph, Select, StatusControl, WorkTag, LocationLine } from "./elements";
import { type Confirmation } from "./forms";
import { ApplicationAnswers } from "./application-answers";
import { ApplicationEditor, MODULE_GLYPHS, type EditTarget } from "./application-editor";
import { parseOverviewModules, type OverviewModule } from "../../lib/apply/overview-layout";

type Tab = "summary" | "documents" | "timeline";
type AttachMode = "archive" | "upload";
const tabs = [
  { value: "summary", get label(){return tr("Panoramica");}, icon: LayoutGrid }, { value: "documents", get label(){return tr("Documenti");}, icon: FileText }, { value: "timeline", get label(){return tr("Timeline");}, icon: History },
] satisfies { value: Tab; label: string; icon: typeof FileText }[];
type Patch = Partial<ApplicationInput>;
type Save = { state: "saved" | "pending" | "saving" } | { state: "error"; message: string };

export function useApplicationDetail(initial: ApplicationDetail, external: ApplicationDetail | null, onAccept: (app: Application) => void, registerLeave: (handler: (() => Promise<boolean>) | null) => void) {
  const id = initial.application.id;
  const [detail, setDetail] = useState(initial);
  const [save, setSave] = useState<Save>({ state: "saved" });
  const pending = useRef<Patch>({});
  const timer = useRef<number | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const saved = useRef(initial);
  const hooks = useRef({ onAccept, registerLeave });
  useEffect(() => { hooks.current = { onAccept, registerLeave }; }, [onAccept, registerLeave]);

  const accept = useCallback((result: ApplicationDetail, notify = true) => {
    saved.current = result;
    setDetail({ ...result, application: { ...result.application, ...pending.current } });
    if (notify) hooks.current.onAccept(result.application);
  }, []);

  useEffect(() => { if (external?.application.id === id) accept(external, false); }, [accept, external, id]);

  const flush = useCallback(function flush(): Promise<boolean> {
    if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; }
    if (inFlight.current) return inFlight.current.then((success) => success ? flush() : false);
    if (!Object.keys(pending.current).length) return Promise.resolve(true);
    const change = pending.current;
    pending.current = {};
    setSave({ state: "saving" });
    const sending = api<ApplicationDetail>(appPath(id), "PATCH", change,{expectedRevision:saved.current.application.revision}).then((result) => {
      accept(result);
      setSave({ state: Object.keys(pending.current).length ? "pending" : "saved" });
      return true;
    }).catch((failure) => {
      pending.current = { ...change, ...pending.current };
      setSave({ state: "error", message: errorText(failure) });
      return false;
    }).finally(() => { inFlight.current = null; });
    inFlight.current = sending;
    return sending.then((success) => success && Object.keys(pending.current).length ? flush() : success);
  }, [accept, id]);

  useEffect(() => {
    hooks.current.registerLeave(flush);
    function warn(event: BeforeUnloadEvent) {
      if (inFlight.current || Object.keys(pending.current).length) { event.preventDefault(); event.returnValue = ""; }
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      hooks.current.registerLeave(null);
      window.removeEventListener("beforeunload", warn);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [flush]);

  // An MCP process can update this local database while the app is open.
  // Never apply an external snapshot during a form edit or save.
  useEffect(()=>{
    let stopped=false,running=false;
    const sync=async()=>{
      if(stopped||running||inFlight.current||Object.keys(pending.current).length||document.querySelector("dialog[open]")||document.visibilityState==="hidden")return;
      running=true;try{
        const result=await api<ApplicationDetail>(appPath(id));
        if(!stopped&&!inFlight.current&&!Object.keys(pending.current).length&&!document.querySelector("dialog[open]")&&result.application.revision>saved.current.application.revision)accept(result);
      }catch{/* retain the last valid snapshot */}finally{running=false;}
    };
    const t=window.setInterval(sync,3500);return()=>{stopped=true;window.clearInterval(t);};
  },[id,accept]);

  function edit(value: Patch, immediate = false) {
    pending.current = { ...pending.current, ...value };
    setDetail((previous) => ({ ...previous, application: { ...previous.application, ...value } }));
    setSave({ state: "pending" });
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (immediate) void flush();
    else timer.current = window.setTimeout(() => { void flush(); }, 520);
  }

  function discard() {
    pending.current = {};
    if (timer.current !== null) window.clearTimeout(timer.current);
    setDetail(saved.current);
    setSave({ state: "saved" });
  }

  return { detail, save, accept, edit, flush, discard, currentRevision:()=>saved.current.application.revision };
}

function descriptionReading(app:Application){
  const description=app.jobDescription?.trim()??"";
  const sourceMatch=description.match(/\s+Fonte:\s*(https?:\/\/[^\s]+)\s*$/);
  const referenceUrl=safeHttpUrl(sourceMatch?.[1]);
  const noUrl=referenceUrl?description.slice(0,sourceMatch!.index).trimEnd():description;
  const chunks=noUrl.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  if(chunks.at(-1)?.match(/^(Sintesi|Fonte:)\b/i)&&chunks.length>1)chunks.pop();
  return {chunks,referenceUrl};
}

function SalaryValue({app}:{app:Application}){
  const salary=formatSalary(app);
  const parts=salary.split("–");
  return <strong className="glance-value salary-value" aria-label={salary.replace("–"," – ")}>{parts.length===2?<><span>{parts[0]}</span><span className="salary-range-mark" aria-hidden="true">–</span><span>{parts[1]}</span></>:<span>{salary}</span>}</strong>;
}

function fieldEditButton(edit:(target?:EditTarget)=>void,target:EditTarget,label=tr("Modifica")){
  const title=label||(({position:tr("Modifica sede e modalità"),salary:tr("Modifica stipendio"),selection:tr("Modifica stato e date"),contact:tr("Modifica contatto"),notes:tr("Modifica note"),overview:tr("Modifica descrizione"),work:tr("Modifica condizioni")} as Record<string,string>)[target]??tr("Modifica sezione"));
  return <button className="text-button summary-edit" type="button" aria-label={title} title={title} onClick={()=>edit(target)}><PencilLine size={15}/>{label&&<span>{label}</span>}</button>;
}
function HeroFacts({app,edit}:{app:Application;edit:(target?:EditTarget)=>void}){
  const cityRaw=app.city?.trim()??"", country=app.country?.trim()??"";
  const remoteHq=cityRaw.match(/^Remoto dalla (.+) \((.+ HQ)\)$/i);
  const city=remoteHq?remoteHq[2]:cityRaw.replace(/\s*\(base remota\)\s*/i," ").trim();
  const location=[city,country&&(!city||!city.toLocaleLowerCase().includes(country.toLocaleLowerCase()))?country:""].filter(Boolean).join(", ")||tr("Non specificata");
  return <div className="hero-facts-grid" aria-label={tr("Informazioni principali")}>
    <article className="hero-fact hero-fact-pay"><div className="hero-fact-top"><span className="hero-fact-icon"><Wallet size={28}/></span><div><span className="hero-fact-label">{tr("Retribuzione annua")}</span><SalaryValue app={app}/></div>{fieldEditButton(edit,"salary","")}</div><span className="hero-fact-meta">{app.salaryKind==="unknown"||(app.salaryMin==null&&app.salaryMax==null)?tr("Compenso da verificare"):tr("Lordo annuo")}</span></article>
    <article className="hero-fact hero-fact-place"><div className="hero-fact-top"><span className="hero-fact-icon"><MapPin size={28}/></span><div><span className="hero-fact-label">{tr("Sede e modalità")}</span><strong className="hero-fact-value">{location}</strong></div>{fieldEditButton(edit,"position","")}</div><WorkTag app={{workMode:app.workMode,workDetails:app.workMode?app.workDetails:null}}/></article>
    <article className="hero-fact hero-fact-date"><div className="hero-fact-top"><span className="hero-fact-icon"><CalendarCheck size={28}/></span><div><span className="hero-fact-label">{isOpportunity(app)?tr("Contratto"):tr("Data candidatura")}</span><strong className="hero-fact-value">{isOpportunity(app)?app.employmentType||tr("Non dichiarato"):formatDay(app.appliedDate)}</strong></div>{fieldEditButton(edit,"selection","")}</div>{!isOpportunity(app)&&app.employmentType&&<span className="hero-fact-meta">{app.employmentType}</span>}</article>
  </div>;
}
function ReadingParagraph({text}:{text:string}){
  const match=text.match(/^([\p{L}][\p{L}\p{M} /&()-]{1,28}:)(\s+)([\s\S]+)$/u);
  return <p>{match?<><strong className="overview-prose-label">{match[1]}</strong>{match[2]}{match[3]}</>:text}</p>;
}
function AtAGlance({ app, edit, answers }: { app: Application; edit: (target?:EditTarget) => void; answers:ReactNode }) {
  const modules=parseOverviewModules(app.overviewLayout).filter(m=>!m.hidden);
  const {chunks,referenceUrl}=descriptionReading(app);
  const city=app.city?.trim()??"";
  let workDetails=app.workDetails?.trim()??"";
  if(city&&workDetails.toLocaleLowerCase().startsWith(city.toLocaleLowerCase()+","))workDetails=workDetails.slice(city.length+1).trim().replace(/^./,v=>v.toUpperCase());
  const payRows=[{label:tr("Bonus e commissioni"),value:app.bonus,Icon:Wallet,tone:"green"},{label:tr("Equity"),value:app.equity,Icon:CircleDollarSign,tone:"purple"},{label:tr("Benefit"),value:app.benefits,Icon:Gift,tone:"blue"},{label:tr("Dettagli della retribuzione"),value:app.compensationNotes,Icon:FileText,tone:"green"}].filter(r=>r.value?.trim());
  function moduleContent(m:OverviewModule){
    if(m.id==="role")return <div className="overview-module-prose">{chunks.length?chunks.map((chunk,i)=><ReadingParagraph key={i} text={chunk}/>):<p className="overview-module-empty">{tr("Descrizione non ancora archiviata.")}</p>}{!safeHttpUrl(app.jobUrl)&&referenceUrl&&<a href={referenceUrl} target="_blank" rel="noreferrer" className="role-ref-only"><ExternalLink size={14}/> {tr("Annuncio di riferimento")}</a>}</div>;
    if(m.id==="compensation")return payRows.length?<div className="overview-pay-list">{payRows.map(({label,value,Icon,tone})=><div key={label} className={"overview-pay-row pay-"+tone}><span className="overview-pay-icon"><Icon size={20}/></span><div><h3>{label}</h3><p>{value}</p></div></div>)}</div>:<p className="overview-module-empty">{tr("Bonus e benefit non ancora indicati.")}</p>;
    if(m.id==="work")return <div className="overview-module-prose"><p className={!workDetails?"overview-module-empty":undefined}>{workDetails||tr("Nessuna condizione aggiuntiva indicata.")}</p></div>;
    const value=m.body?.trim()??"";
    if(!value)return <p className="overview-module-empty">{tr("Sezione ancora vuota.")}</p>;
    if(m.kind==="date"||m.kind==="datetime")return <div className="module-value"><time dateTime={value}>{m.kind==="date"?formatDay(value):formatMoment(value)}</time></div>;
    if(m.kind==="number")return <div className="module-value module-value-number">{value}</div>;
    if(m.kind==="boolean")return <div className="module-value"><span className={"module-value-choice "+(value==="yes"?"choice-yes":"choice-no")}>{value==="yes"&&<Check size={17}/>} {value==="yes"?tr("Sì"):tr("No")}</span></div>;
    if(m.kind==="link"){const url=safeHttpUrl(value);if(url)return <a className="module-value-link" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/><span>{value}</span></a>;}
    if(m.kind==="list")return <ul className="module-value-list">{value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map((x,i)=><li key={i}>{x}</li>)}</ul>;
    return <div className="overview-module-prose"><p>{value}</p></div>;
  }
  return <div className="overview-module-grid">
    {!modules.some(m=>m.id==="role")&&answers}
    {modules.map((m,i)=>{
      const Icon=MODULE_GLYPHS[m.icon];
      const tone=m.id==="role"?"purple":m.id==="compensation"?"green":m.id==="work"?"blue":"purple";
      const mate=m.id==="work"?"compensation":"work";
      const full=(m.id!=="compensation"&&m.id!=="work")||!(modules[i-1]?.id===mate||modules[i+1]?.id===mate);
      const target=m.id==="role"?"overview":m.id==="compensation"?"salary":m.id;
      return <Fragment key={m.id}><section className={"surface overview-module module-"+tone+(full?" module-full":"")} aria-label={moduleTitle(m)}>
        <header className="overview-module-head"><span className="overview-module-icon"><Icon size={27}/></span><h2>{moduleTitle(m)}</h2><button className="icon-button overview-module-edit" aria-label={tr("Modifica ")+moduleTitle(m)} title={tr("Modifica ")+moduleTitle(m)} type="button" onClick={()=>edit(target)}><PencilLine size={17}/></button></header>
        <div className="overview-module-content">{moduleContent(m)}</div>
      </section>{m.id==="role"&&answers}</Fragment>;
    })}
    {modules.length===0&&<section className="surface overview-module module-full"><Empty icon={<LayersPlaceholder/>} title={tr("Panoramica personalizzata")} description={tr("Le sezioni sono nascoste. Puoi riattivarle o aggiungerne di nuove.")} action={<button type="button" className="button secondary" onClick={()=>edit("overview")}>{tr("Modifica sezioni")}</button>}/></section>}
  </div>;
}
function LayersPlaceholder(){return <LayoutGrid size={24}/>;}

export function SentDocuments({ app, docs, open, attach, detach }: {
  app: Application; docs: DocumentVersion[]; open: (id: string) => void; attach: (kind: DocKind, replace: boolean, mode: AttachMode) => void; detach: (id: string) => void;
}) {
  return <section className="application-doc-clean" aria-label={tr("Documenti della candidatura")}>
      <div className="app-doc-simple-grid">{(["cv","cover","other"] as const).map(kind=>{
        const entries=app.attachments.filter(entry=>entry.kind===kind);
        const title=kind==="cv"?tr("Curriculum"):kind==="cover"?tr("Cover letter"):tr("Documenti aggiuntivi");
        const Icon=kind==="cv"?FileCheck2:kind==="cover"?Mail:FolderOpen;
        const tone=kind==="cv"?"purple":kind==="cover"?"green":"blue";
        const replace=!!entries.length&&kind!=="other";
        return <article key={kind} className={"surface app-doc-simple app-doc-"+tone} aria-label={title}>
          <header><span className="app-doc-icon"><Icon size={28}/></span><div><h3>{title}</h3><span className={entries.length?"app-doc-state associated":"app-doc-state"}>{entries.length?<><CircleCheck size={14}/>{kind==="other"?entries.length+" associati":tr("Versione associata")}</>:tr("Non associato")}</span></div></header>
          <div className="app-doc-simple-files">{entries.length?entries.map(entry=>{const version=docs.find(doc=>doc.id===entry.id);return <div className="app-doc-simple-file" key={entry.id}><button type="button" className="app-doc-simple-open" onClick={()=>open(entry.id)} aria-label={tr("Anteprima ")+(version?.originalName??DOC_TYPES[kind])}><span className="app-doc-file-glyph"><FileText size={22}/></span><span><strong>{version?.originalName||version?.name||DOC_TYPES[kind]}</strong><small>{version?fileLabel(version)+" · "+fileSize(version.size):tr("File associato")}</small></span><ChevronRight size={17}/></button><div className="app-doc-simple-file-tools"><DownloadLink href={docFile(entry.id,true)} iconOnly label={tr("Scarica documento")}/><button type="button" className="icon-button danger-text" title={tr("Rimuovi solo il collegamento")} aria-label={tr("Rimuovi collegamento")} onClick={()=>detach(entry.id)}><Trash2 size={16}/></button></div></div>}):<div className="app-doc-simple-empty"><FileText size={25}/><span>{tr("Nessun file collegato")}</span></div>}</div>
          <button type="button" className="button secondary app-doc-manage" onClick={()=>attach(kind,replace,"archive")}><span>{replace?<PencilLine size={17}/>:<Plus size={17}/>}</span>{replace?tr("Sostituisci documento"):tr("Associa documento")}</button>
        </article>;
      })}</div>
  </section>;
}

export function Timeline({ detail, add, remove, edit }: { detail: ApplicationDetail; add: () => void; remove: (event: TimelineEvent) => void; edit:()=>void }) {
  const app=detail.application;
  const when=(event:TimelineEvent)=>event.happenedAt.endsWith("Z")?romeNow(new Date(event.happenedAt)):event.happenedAt;
  const sentEvent:TimelineEvent|null=app.appliedDate&&!detail.events.some(e=>(e.type==="sent"||(e.type==="status"&&e.status==="sent"))&&when(e).slice(0,10)===app.appliedDate?.slice(0,10))?{type:"sent",id:"applied-date",title:tr("Candidatura inviata"),note:null,happenedAt:app.appliedDate,status:null,previousStatus:null}:null;
  const events=[...detail.events,...(sentEvent?[sentEvent]:[])].sort((a,b)=>when(b).localeCompare(when(a)));
  const groups=events.reduce<Array<{date:string;events:TimelineEvent[]}>>((acc,event)=>{const date=when(event).slice(0,10); const last=acc.at(-1); if(last?.date===date)last.events.push(event);else acc.push({date,events:[event]});return acc;},[]);
  const state=statusInfo(app.status);
  const icons={sent:Send,reply:MessageCircle,assessment:ClipboardCheck,interview:CalendarDays,follow_up:Clock3,offer:Gift,note:StickyNote,status:CircleCheck};
  const future=Boolean(app.followUpDate||app.interviewAt||app.nextStep);
  return <section className="surface application-timeline-reader" aria-labelledby="application-timeline-heading">
    <div className="reader-section-head timeline-reader-head"><span className="reader-section-icon reader-timeline-icon"><History size={27}/></span><div><h2 id="application-timeline-heading">{tr("Timeline")}</h2><p>{events.length} {events.length===1?tr("evento registrato"):tr("eventi registrati")}</p></div><button className="button primary" type="button" onClick={add}><Plus size={17}/> {tr("Aggiungi evento")}</button></div>
    {future&&<div className="timeline-agenda-card"><span className="timeline-agenda-icon"><CalendarClock size={27}/></span><div className="timeline-agenda-copy"><h3>{tr("In agenda")}</h3>{app.nextStep&&<p>{app.nextStep.replace(/^Priorità \d+\s*·\s*/,"")}</p>}<div className="timeline-agenda-dates">{app.followUpDate&&<span><CalendarDays size={16}/><span>{tr("Follow-up")}<strong>{formatDay(app.followUpDate)}</strong></span></span>}{app.interviewAt&&<span><CalendarClock size={16}/><span>{tr("Colloquio")}<strong>{formatMoment(app.interviewAt)}</strong></span></span>}</div></div><button className="text-button" type="button" onClick={edit}><PencilLine size={15}/> {tr("Modifica")}</button></div>}
    <div className="timeline-journal"><div className="timeline-journal-title"><h3>{tr("Attività registrate")}</h3><span>{tr("Più recenti")}</span></div>
      {groups.length?groups.map(group=><div className="timeline-journal-day" key={group.date}><h4>{formatDay(group.date)}</h4><ol className="timeline">{group.events.map(event=>{
        const status=event.type==="status";const Icon=icons[event.type];const tone=status?statusInfo(event.status).tone:event.type==="reply"?"green":event.type==="interview"?"sky":event.type==="offer"?"green":event.type==="assessment"?"orange":"lilac";
        const title=status?statusInfo(event.status).label:event.title||EVENT_TYPES[event.type as keyof typeof EVENT_TYPES];
        return <li key={event.id} className={"timeline-entry tone-"+tone}><span className={"timeline-icon tone-"+tone}><Icon size={21}/></span><div className="timeline-content"><strong>{title}</strong>{status&&event.previousStatus&&<p>{tr("Stato precedente:")+" "}{statusInfo(event.previousStatus).label}</p>}{event.note&&<p>{event.note}</p>}</div>{when(event).length>10&&<time className="journal-time">{when(event).slice(11,16)}</time>}{!status&&event.id!=="applied-date"&&<button type="button" className="icon-button danger-text" title={tr("Elimina evento")} aria-label={tr("Elimina evento")} onClick={()=>remove(event)}><Trash2 size={16}/></button>}</li>;
      })}</ol></div>):<Empty compact icon={<History size={23}/>} title={tr("Nessun evento registrato")} description={tr("Aggiungi il primo aggiornamento della selezione.")}/>}
    </div>
  </section>;
}

export function Detail({ initial, external, docs, back, onAccept, registerLeave, notify, addEvent, attach, preview, confirm, duplicate, deleteApplication }: {
  initial: ApplicationDetail; external: ApplicationDetail | null; docs: DocumentVersion[]; back: () => void;
  onAccept: (app: Application) => void; registerLeave: (handler: (() => Promise<boolean>) | null) => void;
  notify: (message: string, error?: boolean) => void; addEvent: () => void; attach: (kind: DocKind, replace: boolean, mode: AttachMode) => void;
  preview: (id: string) => void; confirm: (confirmation: Confirmation) => void; duplicate: () => void; deleteApplication: () => void;
}) {
  const [tab, setTab] = useState<Tab>("summary");
  const [editTarget,setEditTarget]=useState<EditTarget|null>(null);
  const guard=useRef<(()=>boolean)|null>(null);
  const registerGuard=useCallback((handler:(()=>boolean)|null)=>{guard.current=handler;},[]);
  const registerDetailLeave=useCallback((handler:(()=>Promise<boolean>)|null)=>{
    registerLeave(handler?async()=>{if(guard.current&&!guard.current())return false;return handler();}:null);
  },[registerLeave]);
  const { detail, save, accept, edit, flush, discard, currentRevision } = useApplicationDetail(initial, external, onAccept, registerDetailLeave);
  const app = detail.application;
  const jobLink = safeHttpUrl(app.jobUrl);
  async function openEdit(target:EditTarget="overview"){if(await flush())setEditTarget(target);}
  async function saveEditor(patch:Patch){
    if(!(await flush()))throw Error(tr("Salva prima le modifiche in corso."));
    const result=await api<ApplicationDetail>(appPath(app.id),"PATCH",patch,{expectedRevision:app.revision});accept(result);notify(tr("Candidatura aggiornata."));return result;
  }
  async function saveEditorLogo(change:File|"remove"){
    if(!(await flush()))throw Error(tr("Salva prima le modifiche in corso."));
    let result:ApplicationDetail;
    if(change==="remove")result=await api<ApplicationDetail>(appPath(app.id,"/logo"),"DELETE");
    else{if(change.size>LOGO_LIMIT)throw Error(tr("Il logo supera 2 MB."));const data=new FormData();data.set("file",change);result=await api<ApplicationDetail>(appPath(app.id,"/logo"),"PUT",data);}
    accept(result);notify(tr("Logo aggiornato."));return result;
  }
  function removal(title: string, description: string, path: string, label = tr("Elimina")) {
    confirm({ title, description, label, action: async () => {
      if (!(await flush())) throw new Error(tr("Salva prima le modifiche in corso."));
      accept(await api<ApplicationDetail>(appPath(app.id, path), "DELETE"));
      notify(path.startsWith("/documents/") ? tr("Collegamento rimosso.") : tr("Elemento eliminato."));
    } });
  }
  async function afterSaving(action: () => void) { if (await flush()) action(); }
  async function mutateAnswer(path:string,method:string,body?:object){
    if(!(await flush()))throw Error(tr("Salva prima le modifiche in corso."));
    const result=await api<ApplicationDetail>(appPath(app.id,path),method,body,{expectedRevision:currentRevision()});accept(result);
  }
  return (
    <div className="view detail-view">
      <div className="detail-path"><button type="button" className="text-button" onClick={back}>{isOpportunity(app)?tr("Da candidare"):tr("Candidature")}</button><ChevronRight size={14} /><span>{tr("Dettaglio")}</span></div>
      <section className={"surface detail-hero immersive-hero detail-hero-rich"+(app.role.length>48?" hero-long-role":"")}>
        <div className="hero-art" aria-hidden="true"><div className="hero-orbit orbit-a"/><div className="hero-orbit orbit-b"/><div className="hero-orbit orbit-c"/><span className="hero-star star-a">✦</span><span className="hero-star star-b">✧</span><span className="hero-star star-c">✦</span><span className="hero-star star-d">✧</span></div>
        <div className="hero-top"><span className="hero-kicker"><Sparkles size={16}/>{isOpportunity(app)?tr("LA TUA OPPORTUNITÀ"):tr("LA TUA CANDIDATURA")}</span><div className="hero-status-slot"><StatusControl status={app.status} onChange={(status) => edit({ status }, true)} busy={save.state === "saving"} /></div></div>
        <div className="detail-identity"><div className="hero-company-logo"><CompanyLogo app={app} large /></div><div><p>{app.company}</p><h1>{app.role}</h1></div></div>
        <div className="detail-tools">
          {jobLink && <a className="button primary" href={jobLink} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{tr("Apri annuncio")}</a>}
          <button type="button" className="button secondary" onClick={() => void openEdit()}><PencilLine size={16}/> {tr("Modifica dati")}</button>
          <details className="actions-menu"><summary className="icon-button" aria-label={tr("Azioni candidatura")}><MoreHorizontal size={20} /></summary>
            <div>
              <button type="button" onClick={(event) => { event.currentTarget.closest("details")!.open = false; void afterSaving(duplicate); }}><Copy size={16} />{tr("Duplica candidatura")}</button>
              <button type="button" className="danger-text" onClick={(event) => { event.currentTarget.closest("details")!.open = false; void afterSaving(deleteApplication); }}><Trash2 size={16} />{tr("Elimina candidatura")}</button>
            </div>
          </details>
        </div>
        <HeroFacts app={app} edit={openEdit}/>
      </section>
      <div className="detail-toolbar">
        <div role="tablist" className="tabs" aria-label={tr("Scheda della candidatura")}>
          {tabs.map(({ value, label, icon: Icon }) => <button key={value} id={"tab-" + value} type="button" role="tab" aria-selected={tab === value} aria-controls={"panel-" + value} tabIndex={tab === value ? 0 : -1} onClick={() => void afterSaving(()=>setTab(value))}
            onKeyDown={(event) => {
              if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const index = Math.max(0,tabs.findIndex((entry) => entry.value === tab));
              const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
              void afterSaving(()=>{setTab(tabs[next].value);document.getElementById("tab-" + tabs[next].value)?.focus();});
            }}><Icon size={17}/>{label}</button>)}
        </div>
        <span role="status" className="save-label">
          {save.state === "saved" ? <><Check size={15} />{tr("Salvato")}</> : save.state === "error" ? tr("Salvataggio non riuscito") : <><LoaderCircle size={15} className={save.state === "saving" ? "spin" : ""} />{save.state === "saving" ? tr("Salvataggio…") : tr("Modifiche in attesa")}</>}
        </span>
      </div>
      {save.state === "error" && <div className="save-error"><ErrorBox message={save.message} retry={() => { void flush(); }} /><button type="button" className="text-button" onClick={discard}>{tr("Annulla modifiche")}</button></div>}
      <div key={tab} role="tabpanel" id={"panel-" + tab} aria-labelledby={"tab-" + tab} className="tab-content">
        {tab === "summary" && <AtAGlance app={app} edit={openEdit} answers={<ApplicationAnswers answers={detail.answers??[]} submitted={!isOpportunity(app)} mutate={mutateAnswer} notify={notify} confirm={confirm}/>}/>}
        {tab === "documents" && <SentDocuments app={app} docs={docs} open={preview} attach={(kind, replace, mode) => { void afterSaving(() => attach(kind, replace, mode)); }}
          detach={(id) => removal(tr("Rimuovere il collegamento?"), tr("La versione rimarrà nel tuo archivio documenti."), "/documents/" + id, tr("Rimuovi"))} />}
        {tab === "timeline" && <Timeline detail={detail} edit={()=>openEdit("selection")} add={() => { void afterSaving(addEvent); }}
          remove={(event) => removal(tr("Eliminare questo evento?"), tr("L’evento sarà rimosso dalla cronologia."), "/events/" + event.id)} />}
      </div>
      {editTarget!==null&&<ApplicationEditor app={app} target={editTarget} close={()=>setEditTarget(null)} save={saveEditor} saveLogo={saveEditorLogo} registerGuard={registerGuard}/>}
    </div>
  );
}

export function DetailLoader({ id, prepared, render, back }: { id: string; prepared: ApplicationDetail | null; render: (detail: ApplicationDetail) => React.ReactNode; back: () => void }) {
  const [loaded, setLoaded] = useState<ApplicationDetail | null>(prepared?.application.id === id ? prepared : null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (prepared?.application.id === id && attempt === 0) return;
    let active = true;
    api<ApplicationDetail>(appPath(id)).then((result) => { if (active) setLoaded(result); }).catch((failure) => { if (active) setError(errorText(failure)); });
    return () => { active = false; };
  }, [id, attempt, prepared]);
  if (loaded) return render(loaded);
  return <div className="view">{error ? <><ErrorBox message={error} retry={() => { setError(""); retry((value) => value + 1); }} /><button className="text-button back-action" type="button" onClick={back}>{tr("Torna alle candidature")}</button></> : <Busy label={tr("Caricamento candidatura…")} />}</div>;
}

export function toSummary(app: Application) {
  const { jobDescription: _description, notes: _notes, benefits: _benefits, overviewLayout: _layout, ...summary } = app;
  return summary;
}
