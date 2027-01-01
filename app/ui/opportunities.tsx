"use client";
import { tr } from "../../lib/apply/i18n";
import {useState} from "react";
import {Archive, ArrowDownToLine, BriefcaseBusiness, CheckCircle2, CircleDollarSign, ExternalLink, FileText, ListChecks, LayoutGrid, Laptop, House, Building2, Info, X, Search, Target, RotateCcw, Plus} from "lucide-react";
import {formatSalary, opportunityRank, type ApplicationSummary} from "../../lib/apply/model";
import {CompanyLogo, LocationLine, Empty} from "./elements";
import {safeHttpUrl} from "../../lib/apply/validation";

export function CareerSwitcher({current, pending, submitted, openPending, openSubmitted}:{current:"pending"|"submitted";pending:number;submitted:number;openPending:()=>void;openSubmitted:()=>void}){
 return <div className="career-switcher" role="group" aria-label={tr("Stato del percorso")}><button type="button" className={current==="pending"?"active":""} aria-pressed={current==="pending"} onClick={openPending}><Target size={19}/>{tr("Da candidare")+" "}<span>{pending}</span></button><button type="button" className={current==="submitted"?"active":""} aria-pressed={current==="submitted"} onClick={openSubmitted}><BriefcaseBusiness size={19}/>{tr("Candidature")+" "}<span>{submitted}</span></button></div>;
}
const modes=[{id:"all",get label(){return tr("Tutte");},icon:LayoutGrid,tone:"purple"},{id:"remote",get label(){return tr("Da remoto");},icon:Laptop,tone:"green"},{id:"hybrid",get label(){return tr("Ibrido");},icon:House,tone:"blue"},{id:"onsite",get label(){return tr("In presenza");},icon:Building2,tone:"orange"}] as const;
const groups=[{name:"Priorità alta",tone:"green",min:1,max:10},{name:"Interessanti",tone:"blue",min:11,max:25},{name:"Altre opportunità",tone:"gray",min:26,max:Infinity}];
export function Opportunities({apps, busy, onOpen, markSent, archive, restore, add, submitted, openSubmitted}:{apps:ApplicationSummary[];busy:Set<string>;onOpen:(id:string)=>void;markSent:(id:string)=>void;archive:(id:string)=>void;restore:(id:string)=>void;add:()=>void;submitted:number;openSubmitted:()=>void}){
 const [query,setQuery]=useState("");const [filter,setFilter]=useState("all");const [archived,setArchived]=useState(false);
 const pending=apps.filter(a=>a.status!=="withdrawn");const closed=apps.filter(a=>a.status==="withdrawn");const pool=archived?closed:pending;const visible=pool.filter(a=>(filter==="all"||a.workMode===filter)&&[a.company,a.role,a.city,a.country].filter(Boolean).join(" ").toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>opportunityRank(a)-opportunityRank(b)||b.createdAt-a.createdAt);
 return <div className="view opportunities-view">
  <header className="applications-hero opportunities-hero"><div className="applications-hero-main"><span className="applications-hero-icon"><Target size={31}/></span><div><h1>{tr("Da candidare")}</h1><p>{tr("Le opportunità da valutare, una alla volta.")}</p></div></div><div className="applications-hero-stats"><span><strong>{pending.length}</strong><small>{tr("Da valutare")}</small></span><span><strong>{pending.filter(a=>a.workMode==="remote").length}</strong><small>{tr("Da remoto")}</small></span><span><strong>{closed.length}</strong><small>{tr("Archiviate")}</small></span></div></header>
  <CareerSwitcher current="pending" pending={pending.length} submitted={submitted} openPending={()=>{}} openSubmitted={openSubmitted}/>
  <div className="list-toolbar opportunity-tools"><label className="search"><Search size={18}/><input aria-label={tr("Cerca opportunità")} placeholder={tr("Cerca azienda o posizione")} value={query} onChange={(e)=>setQuery(e.target.value)}/>{query&&<button type="button" className="icon-button" onClick={()=>setQuery("")} aria-label={tr("Cancella ricerca")}><X size={15}/></button>}</label>
   <button type="button" className="button secondary" onClick={add}><Plus size={18}/>{tr("Aggiungi")}</button>
  </div>
  <div className="opportunity-filter-grid" role="group" aria-label={tr("Filtri opportunità")}>
   {modes.map(({id,label,icon:Icon,tone})=><button type="button" className={"opportunity-filter-block filter-block-"+tone+(filter===id?" active":"")} key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}><span className="opportunity-filter-icon"><Icon size={22} aria-hidden="true"/></span><span className="opportunity-filter-text"><strong>{pool.filter(a=>id==="all"||a.workMode===id).length}</strong><span>{label}</span></span></button>)}
   <button type="button" className={"opportunity-filter-block filter-block-gray"+(archived?" active":"")} aria-pressed={archived} onClick={()=>{setArchived(v=>!v);setFilter("all")}}><span className="opportunity-filter-icon"><Archive size={22} aria-hidden="true"/></span><span className="opportunity-filter-text"><strong>{closed.length}</strong><span>{tr("Archiviate")}</span></span></button>
  </div>
  <div className="opportunity-note"><Info size={16} aria-hidden="true"/><span>{tr("La modalità è quella indicata nell’annuncio. Nei dettagli trovi le condizioni del lavoro a distanza e del contratto.")}</span></div>
  {!visible.length?<section className="surface profile-card"><Empty icon={<ListChecks size={28}/>} title={archived?tr("Nessuna opportunità archiviata"):tr("Nessuna opportunità da mostrare")} description={tr("Puoi aggiungere nuove posizioni oppure modificare i filtri.")} action={<button className="button secondary" onClick={()=>{setQuery("");setFilter("all");setArchived(false)}}>{tr("Azzera filtri")}</button>}/></section>:
  groups.map(g=>{const batch=visible.filter(a=>opportunityRank(a)>=g.min&&opportunityRank(a)<=g.max);if(!batch.length)return null;return <section className={"opportunity-group opportunity-group-"+g.tone} key={g.name}><div className="opportunity-group-head"><span className="opportunity-group-icon"><Target size={19} aria-hidden="true"/></span><h2>{archived && g.name==="Altre opportunità"?tr("Archiviate"):tr(g.name)}</h2><span className="opportunity-group-count">{batch.length}</span></div><div className="application-grid opportunity-grid">{batch.map(a=>{let rank=opportunityRank(a);const url=safeHttpUrl(a.jobUrl);const why=a.nextStep?.replace(/^Priorità \d+ · /,"");const isArchived=a.status==="withdrawn";return <article className="application-card career-card opportunity-card surface" key={a.id}>
    <button className="application-card-main opportunity-card-main" type="button" onClick={()=>onOpen(a.id)} aria-label={tr("Dettagli: {0}, {1}",a.company,a.role)}>
     <span className="opportunity-card-top"><span className="application-card-company opportunity-company"><CompanyLogo app={a}/><span><strong>{a.company}</strong>{isArchived&&<small>{tr("Archiviata")}</small>}</span></span>{rank<999&&<span className="opportunity-rank" aria-label={tr("Priorità ")+rank}>#{String(rank).padStart(2,"0")}</span>}</span>
     <strong className="application-card-role opportunity-role">{a.role}</strong>
     <span className="card-data opportunity-data">
       <span className="opportunity-data-line opportunity-data-pay"><CircleDollarSign size={17} aria-hidden="true"/><span>{formatSalary(a)}</span></span>
       {a.compensationNotes&&<small className="opportunity-detail-note" title={a.compensationNotes}>{a.compensationNotes}</small>}
       <span className="card-location"><LocationLine app={a}/></span>
       <span className="opportunity-data-line opportunity-data-mode">{a.workMode==="remote"?<Laptop size={17}/>:a.workMode==="hybrid"?<House size={17}/>:<Building2 size={17}/>}<span>{a.workMode==="remote"?tr("Da remoto"):a.workMode==="hybrid"?tr("Ibrido"):a.workMode==="onsite"?tr("In presenza"):tr("Modalità non indicata")}</span></span>
       {a.workDetails&&<small className="opportunity-detail-note" title={a.workDetails}>{a.workDetails}</small>}
       {(a.bonus||a.equity)&&<small className="opportunity-detail-note" title={[a.bonus&&tr("Bonus: {0}",a.bonus),a.equity].filter(Boolean).join(" · ")}>{[a.bonus&&tr("Bonus: {0}",a.bonus),a.equity].filter(Boolean).join(" · ")}</small>}
     </span>
     {why&&<span className="opportunity-fit-compact" title={why}><Target size={17} aria-hidden="true"/><span>{why}</span></span>}
     <span className="opportunity-open-hint"><FileText size={16} aria-hidden="true"/>{tr("Vedi dettagli")}</span>
    </button>
    <div className="application-card-foot opportunity-card-footer">{url&&<a href={url} target="_blank" rel="noopener noreferrer" className="text-button opportunity-announcement"><ExternalLink size={16}/>{tr("Annuncio")}</a>}{isArchived?<button className="text-button" type="button" disabled={busy.has(a.id)} onClick={()=>restore(a.id)}><RotateCcw size={15}/>{tr("Ripristina")}</button>:<><button className="text-button opportunity-mark" type="button" disabled={busy.has(a.id)} onClick={()=>markSent(a.id)}><CheckCircle2 size={17}/>{tr("Segna inviata")}</button><button className="text-button" type="button" disabled={busy.has(a.id)} onClick={()=>archive(a.id)}><Archive size={16}/>{tr("Archivia")}</button></>}</div>
   </article>})}</div></section>})}
 </div>
}
