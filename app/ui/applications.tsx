"use client";
import { tr, intlLocale } from "../../lib/apply/i18n";

import { useEffect, useMemo, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import {
  BriefcaseBusiness, CalendarDays, CircleDollarSign, Columns3, FileText, GripVertical, LayoutGrid, List, MoveHorizontal, Search, SlidersHorizontal, X,
} from "lucide-react";
import {
  ACTIVE, CURRENCY_CODES, STATUSES, STATUS, WORK, WORK_MODES, formatDay, formatSalary, statusInfo,
  type ApplicationSummary, type Status,
} from "../../lib/apply/model";
import { CompanyLogo, Empty, Field, LocationLine, NewButton, Select, StatusControl, WorkTag } from "./elements";
import { matchesPreset, metricLabels, type Preset } from "./overview";

type View = "cards" | "list" | "kanban";
type Filters = {
  company: string; status: string; work: string; currency: string; min: string; max: string; from: string; to: string;
};

const defaultFilters: Filters = { company: "", status: "", work: "", currency: "", min: "", max: "", from: "", to: "" };
const views = [{ id: "cards", get title(){return tr("Card");}, icon: LayoutGrid }, { id: "list", get title(){return tr("Lista");}, icon: List }, { id: "kanban", title: "Kanban", icon: Columns3 }] as const;
const alphabetical = (a: string, b: string) => a.localeCompare(b, intlLocale(), { sensitivity: "base" });
const searchTerm = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export type ChangeStatus = (id: string, status: Status | null) => void;

function Attachments({ app }: { app: ApplicationSummary }) {
  return (
    <span className="attachment-markers" aria-label={tr("Documenti associati")}>
      {(["cv", "cover"] as const).map((kind) => {
        const exists = app.attachments.some((doc) => doc.kind === kind);
        const name = kind === "cv" ? tr("Curriculum") : tr("Cover letter");
        return <span key={kind} className={"attachment-marker" + (exists ? " present" : "")} title={name + (exists ? tr(" allegato") : tr(" mancante"))} aria-label={name + (exists ? tr(" allegato") : tr(" mancante"))}><FileText size={13} />{kind === "cv" ? "CV" : tr("Lettera")}</span>;
      })}
    </span>
  );
}

function Card({ app, open, change, busy }: { app: ApplicationSummary; open: (id: string) => void; change: ChangeStatus; busy: boolean }) {
  return (
    <article
      className={"application-card surface career-card tone-" + statusInfo(app.status).tone + (app.status === "rejected" || app.status === "withdrawn" ? " career-card-closed" : "")}
    >
      <button type="button" className="application-card-main" onClick={() => open(app.id)} aria-label={app.company + ", " + app.role}>
        <span className="application-card-company"><CompanyLogo app={app} /><span>{app.company}</span></span>
        <strong className="application-card-role">{app.role}</strong>
        <span className="card-data">
          <span><CircleDollarSign size={16} /><span>{formatSalary(app)}</span></span>
          <span className="card-location"><LocationLine app={app} /></span>
          <span className="card-mode"><WorkTag app={app} /></span>
          <span><CalendarDays size={16} /><span>{app.appliedDate ? formatDay(app.appliedDate) : tr("Data non indicata")}</span></span>
        </span>
      </button>
      <div className="application-card-foot"><StatusControl status={app.status} busy={busy} onChange={(status) => change(app.id, status)} /><Attachments app={app} /></div>
    </article>
  );
}

export function ApplicationList({ list, open, change, busy }: { list: ApplicationSummary[]; open: (id: string) => void; change: ChangeStatus; busy: Set<string> }) {
  return (
    <div className="surface applications-list">
      <div className="application-list-head" aria-hidden="true"><span>{tr("Azienda e posizione")}</span><span>{tr("RAL")}</span><span>{tr("Modalità")}</span><span>{tr("Data")}</span><span>{tr("Stato")}</span><span>{tr("Documenti")}</span></div>
      {list.map((app) => (
        <div className="application-list-row" key={app.id}>
          <button className="application-list-title" type="button" onClick={() => open(app.id)}>
            <CompanyLogo app={app} /><span><strong>{app.company}</strong><span>{app.role}</span><LocationLine app={app} /></span>
          </button>
          <span className="list-pay">{formatSalary(app)}</span>
          <span className="list-work"><WorkTag app={app} /></span>
          <span className="list-date">{formatDay(app.appliedDate)}</span>
          <StatusControl status={app.status} busy={busy.has(app.id)} onChange={(status) => change(app.id, status)} />
          <Attachments app={app} />
        </div>
      ))}
    </div>
  );
}

const CORE_BOARD_STATES: Status[] = ["sent","review","assessment","interview","offer","rejected"];
const boardKey = (status: Status|null) => status ?? "no-status";
const boardTitle = (status: Status|null) => status==="sent"?tr("Inviate"):status==="review"?tr("In valutazione"):status==="assessment"?tr("Assessment"):status==="interview"?tr("Colloqui"):status==="offer"?tr("Offerte"):status==="rejected"?tr("Rifiutate"):status==="withdrawn"?tr("Ritirate"):status==="draft"?tr("Da candidare"):tr("Senza stato");

function BoardCardContent({app}:{app:ApplicationSummary}) {
 const location=[app.city,app.country].filter(Boolean).join(", ");
 return <>
    <span className="kanban-company"><CompanyLogo app={app}/><strong title={app.company}>{app.company}</strong></span>
    <strong className="kanban-role" title={app.role}>{app.role}</strong>
    <span className="kanban-meta"><strong className="kanban-pay" title={formatSalary(app)}>{app.salaryKind==="unknown"||(app.salaryMin==null&&app.salaryMax==null)?tr("RAL n.d."):formatSalary(app)}</strong><WorkTag app={app}/></span>
    <span className="kanban-location" title={location||undefined}>{location?<LocationLine app={app}/>:<span className="muted">{tr("Sede n.d.")}</span>}<small>{app.appliedDate?formatDay(app.appliedDate):"—"}</small></span>
 </>;
}
function BoardStatusPicker({app,busy,change}:{app:ApplicationSummary;busy:boolean;change:ChangeStatus}) {
 return <Select aria-label={tr("Cambia stato ")+app.company} title={tr("Cambia stato")}
   className={"status-control kanban-state-pick tone-"+statusInfo(app.status).tone}
   value={app.status??""} disabled={busy} busy={busy}
   prefix={<MoveHorizontal size={15}/>} onChange={event=>change(app.id,(event.target.value||null) as Status|null)}>
   <option value="">{tr("Senza stato")}</option>{STATUSES.map(v=><option key={v} value={v}>{STATUS[v].label}</option>)}
 </Select>;
}
type BoardDrag={app:ApplicationSummary;pointer:number;handle:HTMLButtonElement;x:number;y:number;startX:number;startY:number;grabX:number;grabY:number;width:number;active:boolean;frame:number};
type DragPreview={app:ApplicationSummary;x:number;y:number;width:number};
export function Board({ list, open, change, busy }: { list: ApplicationSummary[]; open: (id: string) => void; change: ChangeStatus; busy: Set<string> }) {
 const board=useRef<HTMLDivElement>(null),drag=useRef<BoardDrag|null>(null),swallowClick=useRef<string|null>(null);
 const [allStates,setAllStates]=useState(false),[target,setTarget]=useState<string|null>(null),[ghost,setGhost]=useState<DragPreview|null>(null);
 const [fits,setFits]=useState(false);
 const all: (Status|null)[]=[...STATUSES,null];
 const states=all.filter(status=>allStates||CORE_BOARD_STATES.includes(status as Status)||list.some(app=>app.status===status));
 const targetRef=useRef<string|null>(null);
 // Use document scrolling vertically; the board owns only horizontal scrolling.
 // If every lane fits we can also keep column headings sticky under the masthead.
 useEffect(()=>{
   const el=board.current;if(!el)return;
   const header=document.querySelector<HTMLElement>(".app-header");
   const update=()=>{setFits(el.scrollWidth<=el.clientWidth+1);el.style.setProperty("--kanban-header-height",Math.ceil(header?.getBoundingClientRect().height??84)+"px");};
   const observer=new ResizeObserver(update);
   observer.observe(el);if(header)observer.observe(header);
   const lanes=el.querySelector(".kanban-lanes");if(lanes)observer.observe(lanes);
   update();return()=>observer.disconnect();
 },[states.length]);
 function setDropTarget(value:string|null){if(targetRef.current!==value){targetRef.current=value;setTarget(value);}}
 function columnAt(x:number,y:number){const el=document.elementFromPoint(x,y)?.closest<HTMLElement>("[data-board-status]");return el&&board.current?.contains(el)?el.dataset.boardStatus??null:null;}
 function preview(d:BoardDrag){
   setGhost({app:d.app,x:d.x-d.grabX,y:d.y-d.grabY,width:d.width});
   const key=columnAt(d.x,d.y);
   setDropTarget(key!==boardKey(d.app.status)?key:null);
 }
 function tick(){
   const d=drag.current,node=board.current;if(!d?.active||!node)return;
   const r=node.getBoundingClientRect(),edge=44;
   const vx=d.x<r.left+edge?-Math.min(16,(r.left+edge-d.x)*.44):d.x>r.right-edge?Math.min(16,(d.x-(r.right-edge))*.44):0;
   const header=document.querySelector<HTMLElement>(".app-header")?.getBoundingClientRect();
   const mobile=document.querySelector<HTMLElement>(".mobile-nav");
   const mobileBottom=mobile&&getComputedStyle(mobile).display!=="none"?Math.max(0,innerHeight-mobile.getBoundingClientRect().top):0;
   const top=Math.max(0,header?.bottom??0),bottom=innerHeight-mobileBottom;
   const vy=d.y<top+edge?-Math.min(18,(top+edge-d.y)*.4):d.y>bottom-edge?Math.min(18,(d.y-(bottom-edge))*.4):0;
   if(d.x>=r.left-24&&d.x<=r.right+24&&d.y>=r.top-24&&d.y<=r.bottom+24){if(vx)node.scrollLeft+=vx;}
   if(d.x>=r.left-24&&d.x<=r.right+24&&d.y>=top-24&&d.y<=bottom+24&&vy)window.scrollBy({top:vy,behavior:"instant"});
   const key=columnAt(d.x,d.y);setDropTarget(key!==boardKey(d.app.status)?key:null);
   d.frame=requestAnimationFrame(tick);
 }
 function begin(e:ReactPointerEvent<HTMLButtonElement>,app:ApplicationSummary,grip=false){
   if(e.button!==0||!e.isPrimary||busy.has(app.id)||drag.current||(!grip&&e.pointerType!=="mouse"))return;
   const card=e.currentTarget.closest<HTMLElement>(".kanban-card");if(!card)return;
   const r=card.getBoundingClientRect();
   drag.current={app,pointer:e.pointerId,handle:e.currentTarget,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,grabX:e.clientX-r.left,grabY:e.clientY-r.top,width:r.width,active:false,frame:0};
   e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:ReactPointerEvent<HTMLDivElement>){
   const d=drag.current;if(!d||d.pointer!==e.pointerId)return;d.x=e.clientX;d.y=e.clientY;
   if(!d.active&&Math.hypot(d.x-d.startX,d.y-d.startY)>=6){d.active=true;preview(d);d.frame=requestAnimationFrame(tick);}
   else if(d.active){e.preventDefault();preview(d);}
 }
 function finish(commit=false,x?:number,y?:number){
   const d=drag.current;if(!d)return;drag.current=null;cancelAnimationFrame(d.frame);
   if(d.handle.hasPointerCapture(d.pointer))d.handle.releasePointerCapture(d.pointer);
   const key=d.active&&commit?columnAt(x??d.x,y??d.y):null;
   setGhost(null);setDropTarget(null);
   if(d.active){swallowClick.current=d.app.id;window.setTimeout(()=>{if(swallowClick.current===d.app.id)swallowClick.current=null;},300);}
   if(key&&key!==boardKey(d.app.status)&&states.some(s=>boardKey(s)===key)&&!busy.has(d.app.id))change(d.app.id,key==="no-status"?null:key as Status);
 }
 useEffect(()=>{
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&drag.current){event.preventDefault();finish();}};
  const blur=()=>finish();
  window.addEventListener("keydown",escape);window.addEventListener("blur",blur);window.addEventListener("resize",blur);
  return()=>{window.removeEventListener("keydown",escape);window.removeEventListener("blur",blur);window.removeEventListener("resize",blur);const d=drag.current;drag.current=null;if(d){cancelAnimationFrame(d.frame);if(d.handle.hasPointerCapture(d.pointer))d.handle.releasePointerCapture(d.pointer);}};
 },[]);
 function openCard(event:ReactMouseEvent<HTMLButtonElement>,app:ApplicationSummary){if(swallowClick.current===app.id){event.preventDefault();swallowClick.current=null;return;}open(app.id);}
 return <div className="kanban-shell">
   <div className="kanban-toolbar"><div><strong>{tr("Le fasi della selezione")}</strong><small>{list.length} {tr("candidature · trascina una scheda per cambiarne lo stato")}</small></div><button type="button" className="button secondary kanban-toggle-states" aria-pressed={allStates} onClick={()=>setAllStates(v=>!v)} disabled={!!ghost}><Columns3 size={16}/>{allStates?tr("Stati principali"):tr("Tutti gli stati")}</button></div>
   <div ref={board} className={"board kanban-board"+(fits?" kanban-fits":"")+(ghost?" kanban-active-drag":"")} role="region" aria-label={tr("Kanban delle candidature")} tabIndex={0}
    onPointerMove={move}
    onPointerUp={e=>{if(drag.current?.pointer===e.pointerId)finish(true,e.clientX,e.clientY);}}
    onPointerCancel={e=>{if(drag.current?.pointer===e.pointerId)finish();}}
    onLostPointerCapture={e=>{if(drag.current?.pointer===e.pointerId)finish();}}>
    <div className="kanban-lanes">{states.map(status=>{
     const info=statusInfo(status),key=boardKey(status),group=list.filter(app=>app.status===status);
     return <section className={"board-column kanban-column tone-"+info.tone+(target===key?" drop-target":"")} key={key} data-board-status={key} aria-label={info.label}>
      <header className="board-head kanban-column-head"><span className="status-dot"/><h2 title={info.label}>{boardTitle(status)}</h2><span className="kanban-count">{group.length}</span></header>
      <div className="kanban-column-content">
      {group.map(app=><article key={app.id} data-kanban-id={app.id} className={"kanban-card tone-"+info.tone+(ghost?.app.id===app.id?" kanban-card-source":"")}>
       <button type="button" className="kanban-main" onPointerDown={e=>begin(e,app)} onClick={e=>openCard(e,app)} aria-label={app.company+", "+app.role}><BoardCardContent app={app}/></button>
       <button type="button" className="kanban-grip" title={tr("Trascina per cambiare stato")} aria-label={tr("Trascina ")+app.company} disabled={busy.has(app.id)} onPointerDown={e=>begin(e,app,true)}><GripVertical size={17}/></button>
       <div className="kanban-card-bottom"><Attachments app={app}/><BoardStatusPicker app={app} busy={busy.has(app.id)} change={change}/></div>
      </article>)}
      {!group.length&&<div className="board-empty kanban-empty">{target===key?tr("Rilascia qui"):tr("Nessuna candidatura")}</div>}

      </div>
     </section>;
    })}</div>
   </div>
   {ghost&&createPortal(<div aria-hidden="true" className={"kanban-floating-card tone-"+statusInfo(ghost.app.status).tone} style={{width:ghost.width,transform:`translate3d(${ghost.x}px,${ghost.y}px,0)`}}><div className="kanban-main"><BoardCardContent app={ghost.app}/></div><div className="kanban-card-bottom"><Attachments app={ghost.app}/><GripVertical size={17}/></div></div>,document.body)}
  </div>;
}

export function Applications({ apps, wall, preset, clearPreset, open, add, change, busy, navigation }: {
  navigation?: ReactNode; apps: ApplicationSummary[]; wall: string; preset: Preset | null; clearPreset: () => void;
  open: (id: string) => void; add: () => void; change: ChangeStatus; busy: Set<string>;
}) {
  const [view, setView] = useState<View>(() => {
    // This view mounts on client navigation (the initial SSR route is Overview).
    // Avoid painting cards first and then jumping to the saved list/kanban.
    if (typeof window !== "undefined") {
      try { const saved = window.localStorage.getItem("apply.view"); if (saved === "list" || saved === "kanban") return saved; } catch {}
    }
    return "cards";
  });
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(defaultFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState("recent");

  const setFilter = (key: keyof Filters, value: string) => setFilters((previous) => ({ ...previous, [key]: value }));
  const companies = useMemo(() => [...new Set(apps.map((app) => app.company))].sort(alphabetical), [apps]);
  const filterCount = Object.values(filters).filter(Boolean).length;
  const selected = useMemo(() => {
    const term = searchTerm(query);
    const list = apps.filter((app) => {
      if (preset && !matchesPreset(app, preset, wall)) return false;
      if (term && !searchTerm([app.company, app.role, app.department, app.city, app.country].filter(Boolean).join(" ")).includes(term)) return false;
      if (filters.company && app.company !== filters.company) return false;
      if (filters.status && (app.status ?? "none") !== filters.status) return false;
      if (filters.work && app.workMode !== filters.work) return false;
      const currency = filters.currency || ((filters.min || filters.max) ? "EUR" : "");
      if (currency && app.currency !== currency) return false;
      if (filters.min && (app.salaryMax ?? app.salaryMin ?? -1) < Number(filters.min)) return false;
      if (filters.max && (app.salaryMin ?? app.salaryMax ?? Infinity) > Number(filters.max)) return false;
      if (filters.from && (!app.appliedDate || app.appliedDate < filters.from)) return false;
      return !(filters.to && (!app.appliedDate || app.appliedDate > filters.to));
    });
    if (sort === "company") return list.sort((a, b) => alphabetical(a.company, b.company) || alphabetical(a.role, b.role));
    if (sort === "salary") return list.sort((a, b) => {
      const first = a.salaryMax ?? a.salaryMin;
      const second = b.salaryMax ?? b.salaryMin;
      if (first === null || second === null) return Number(second !== null) - Number(first !== null);
      return alphabetical(a.currency ?? "", b.currency ?? "") || second - first;
    });
    if (sort === "oldest") return list.sort((a, b) => (a.appliedDate ?? "9999").localeCompare(b.appliedDate ?? "9999") || a.createdAt - b.createdAt);
    return list.sort((a, b) => (b.appliedDate ?? "").localeCompare(a.appliedDate ?? "") || b.createdAt - a.createdAt);
  }, [apps, filters, preset, query, sort, wall]);

  function reset() { setFilters(defaultFilters); setQuery(""); clearPreset(); }
  return (
    <div className="view applications-view">
      <header className="applications-hero">
        <div className="applications-hero-main"><span className="applications-hero-icon"><BriefcaseBusiness size={30}/></span><div><h1>{tr("Candidature")}</h1><p>{tr("Il tuo percorso professionale, in un unico posto.")}</p></div></div>
        <div className="applications-hero-stats" aria-label={tr("Riepilogo candidature")}>
          <span><strong>{apps.length}</strong><small>{tr("Registrate")}</small></span>
          <span><strong>{apps.filter(a=>a.status && ACTIVE.includes(a.status)).length}</strong><small>{tr("In corso")}</small></span>
          <span><strong>{apps.filter(a=>a.status === "rejected").length}</strong><small>{tr("Rifiutate")}</small></span>
        </div>
      </header>
      {navigation}
      <div className="list-toolbar">
        <label className="search"><Search size={18} /><input placeholder={tr("Cerca azienda o posizione")} aria-label={tr("Cerca candidature")} value={query} onChange={(event) => setQuery(event.target.value)} />
          {query && <button type="button" className="icon-button" onClick={() => setQuery("")} aria-label={tr("Cancella ricerca")}><X size={15} /></button>}
        </label>
        <button type="button" className={"button secondary filter-toggle" + (filterOpen || filterCount ? " selected" : "")} aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)}><SlidersHorizontal size={16} />{tr("Filtri")}{filterCount > 0 && <span>{filterCount}</span>}</button>
        <Select aria-label={tr("Ordina candidature")} className="sort-control" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="recent">{tr("Più recenti")}</option><option value="oldest">{tr("Più vecchie")}</option><option value="company">{tr("Azienda A–Z")}</option><option value="salary">{tr("RAL per valuta")}</option>
        </Select>
        <div className="view-switch" role="group" aria-label={tr("Visualizzazione candidature")}>
          {views.map(({ id, title, icon: Icon }) => <button key={id} type="button" className={view === id ? "active" : ""} onClick={() => { setView(id); try{localStorage.setItem("apply.view", id);}catch{} }} aria-pressed={view === id} aria-label={title} title={title}><Icon size={17} /><span>{title}</span></button>)}
        </div>
      </div>
      {preset && <div className="filter-chips"><button type="button" onClick={clearPreset} className="chip">{metricLabels[preset]}<X size={14} /></button></div>}
      {filterOpen && <section className="surface filters" aria-label={tr("Filtri candidature")}>
        <div className="filters-head"><h2>{tr("Filtri")}</h2><button type="button" className="text-button" onClick={reset}>{tr("Azzera")}</button></div>
        <div className="filter-grid">
          <Field label={tr("Azienda")}><Select value={filters.company} onChange={(event) => setFilter("company", event.target.value)}><option value="">{tr("Tutte")}</option>{companies.map((company) => <option key={company}>{company}</option>)}</Select></Field>
          <Field label={tr("Stato")}><Select value={filters.status} onChange={(event) => setFilter("status", event.target.value)}><option value="">{tr("Tutti")}</option>{STATUSES.map((status) => <option key={status} value={status}>{STATUS[status].label}</option>)}<option value="none">{tr("Senza stato")}</option></Select></Field>
          <Field label={tr("Modalità")}><Select value={filters.work} onChange={(event) => setFilter("work", event.target.value)}><option value="">{tr("Tutte")}</option>{WORK_MODES.map((work) => <option key={work} value={work}>{WORK[work]}</option>)}</Select></Field>
          <Field label={tr("Valuta")}><Select value={filters.currency} onChange={(event) => setFilter("currency", event.target.value)}><option value="">{tr("Qualsiasi (EUR per soglie)")}</option>{[...new Set([...CURRENCY_CODES, ...apps.flatMap((app) => app.currency ?? [])])].map((currency) => <option key={currency}>{currency}</option>)}</Select></Field>
          <Field label={tr("RAL da")}><input type="number" min="0" placeholder={tr("Minima")} value={filters.min} onChange={(event) => setFilter("min", event.target.value)} /></Field>
          <Field label={tr("RAL fino a")}><input type="number" min="0" placeholder={tr("Massima")} value={filters.max} onChange={(event) => setFilter("max", event.target.value)} /></Field>
          <Field label={tr("Data da")}><input type="date" value={filters.from} onChange={(event) => setFilter("from", event.target.value)} /></Field>
          <Field label={tr("Data fino a")}><input type="date" value={filters.to} onChange={(event) => setFilter("to", event.target.value)} /></Field>
        </div>
      </section>}
      {selected.length ? view === "kanban" ? <Board list={selected} open={open} change={change} busy={busy} />
        : view === "list" ? <ApplicationList list={selected} open={open} change={change} busy={busy} />
        : <div className="application-grid">{selected.map((app) => <Card key={app.id} app={app} open={open} change={change} busy={busy.has(app.id)} />)}</div>
        : <section className="surface"><Empty icon={apps.length ? <Search size={23} /> : <BriefcaseBusiness size={23} />} title={apps.length ? tr("Nessuna candidatura trovata") : tr("Nessuna candidatura registrata")}
          action={apps.length ? <button className="button secondary" onClick={reset} type="button">{tr("Azzera ricerca e filtri")}</button> : <NewButton onClick={add} />} /></section>}
    </div>
  );
}
