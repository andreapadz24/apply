"use client";
import {appUrl} from "../../lib/apply/mobile-runtime";

import { tr, intlLocale } from "../../lib/apply/i18n";

import { useEffect, useState } from "react";
import { ArrowDownToLine, Copy, Check, PenLine, Plus, Eye, FolderOpen, FileUp, FileCheck2, BriefcaseBusiness, CheckCircle2, Code2, FileText, Globe2, GraduationCap, Link, Mail, MapPin, Phone, ShieldCheck, Zap, ExternalLink, ChevronDown, PencilLine, ClipboardList, Award, Layers, Wrench, CalendarDays, CircleDot, Terminal, BarChart3, Languages, Workflow } from "lucide-react";
import type { CareerProfile, CareerCopyField } from "../../lib/apply/career-profile";
import {fileLabel,fileSize,type Profile,type DocumentVersion,type DocumentDetail} from "../../lib/apply/model";
import { api, docFile } from "../../lib/apply/client";
import { CompanyLogo } from "./elements";
import { cleanDomain, safeHttpUrl } from "../../lib/apply/validation";
import { ProfileCopy, copyText } from "./profile-copy";
import { ToolIcon } from "./tool-catalog";
import { proficiencyLabel } from "../../lib/apply/display-labels";
import { findSkillCategory } from "../../lib/apply/skill-catalog";
import { SkillCategoryIcon } from "./skill-catalog";
import { achievementIcon } from "./profile-icons";
import { SocialIcon,socialPlatform } from "./social-links";
import { careerMonth, careerPeriod } from "../../lib/apply/profile-edit";

const educationStatus:Record<string,string>={get in_progress(){return tr("In corso");},get completed(){return tr("Completata");},get planned(){return tr("Pianificata");},get paused(){return tr("In pausa");},get other(){return tr("Altro");}};
function monthLabel(value:string){if(!/^\d{4}-\d{2}$/.test(value))return value;const [y,m]=value.split("-").map(Number);return new Intl.DateTimeFormat(intlLocale(),{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(y,m-1,1)));}


export function ProfileView({ career, photoUpdatedAt, account, settings, docs, upload, open, onEdit, coverUpload, coverWrite, extraUpload }: { career: CareerProfile | null; photoUpdatedAt:string|null; account: Profile; settings: (tab?:string,group?:string) => void; docs: DocumentVersion[]; upload: () => void; open: (id: string) => void; onEdit:(id:string,patch:Partial<CareerCopyField>)=>Promise<void>;coverUpload:()=>void;coverWrite:()=>void;extraUpload:()=>void }) {
  if (!career) return <div className="view profile-view"><header className="page-heading"><div><h1>{tr("Profilo")}</h1></div></header><section className="surface profile-card"><h2>{tr("Account personale")}</h2><p>{account.name}</p><p>{account.email}</p><button className="button secondary" onClick={()=>settings("identity")}>{tr("Impostazioni")}</button></section></div>;
  const master=career.masterDocId?docs.find(d=>d.id===career.masterDocId&&d.kind==="cv"):undefined;
  const masterCover=career.masterCoverDocId?docs.find(d=>d.id===career.masterCoverDocId&&d.kind==="cover"):undefined;
  const linkedInUrl=safeHttpUrl(career.linkedin);
  const links=(career.socialLinks??[]).filter((l,i,a)=>safeHttpUrl(l.url)&&safeHttpUrl(l.url)!==linkedInUrl&&a.findIndex(v=>safeHttpUrl(v.url)===safeHttpUrl(l.url))===i);
  const initials=career.name.trim().split(/\s+/).slice(0,2).map(p=>p.charAt(0)).join("").toUpperCase()||"?";
  const allFields=career.applicationGroups.flatMap(g=>g.fields); const filledFields=allFields.filter(f=>f.value.trim()).length;
  return <div className="view profile-view profile-vertical">
    <header className="page-heading profile-heading"><div><h1>{tr("Il mio profilo")}</h1><p>{tr("Informazioni, documenti ed esperienza in un unico posto.")}</p></div><div className="profile-heading-actions"><span className="profile-private"><ShieldCheck size={17} /> {tr("Privato")}</span>{master?<a className="button primary profile-top-download" href={docFile(master.id,true)}><ArrowDownToLine size={19}/> {tr("Scarica CV")}</a>:<button type="button" className="button primary profile-top-download" onClick={upload}><FileText size={19}/> {tr("Carica CV")}</button>}</div></header>
    <section className="profile-hero profile-hero-vertical profile-hero-personal" aria-label={tr("Informazioni personali")}>
      <div className="profile-hero-decoration" aria-hidden="true"/>
      <div className="profile-hero-layout"><div className="profile-hero-personal-main"><div className="profile-identity">
        <div className="profile-avatar" aria-label={tr("Foto profilo")}>{photoUpdatedAt?<img src={appUrl("api/profile/photo")+"?v="+encodeURIComponent(photoUpdatedAt)} alt={tr("Foto di profilo")}/>:initials}</div>
        <div className="profile-identity-text"><p className="profile-eyebrow">{tr("IL MIO PERCORSO")}</p><h2>{career.name||tr("Il tuo nome")}</h2><p className="profile-headline">{career.headline||tr("Aggiungi il tuo titolo professionale")}</p></div>
      </div>
      <p className="profile-summary">{career.summary}</p>
      <div className="profile-hero-bottom"><div className="profile-pills">{career.location&&<span><MapPin size={16}/>{career.location}</span>}{career.availability.map(t => <span key={t}>{t}</span>)}</div><div className="profile-links">
        {career.email&&<a href={"mailto:" + career.email} aria-label={tr("Email")}><Mail size={18}/><span>{career.email}</span></a>}
        {career.phone&&<a href={"tel:" + career.phone.replace(/\s/g,"")} aria-label={tr("Telefono")}><Phone size={18}/><span>{career.phone}</span></a>}
        {linkedInUrl&&<a className="profile-linkedin-contact" href={linkedInUrl} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn"><SocialIcon platform="linkedin"/><span>LinkedIn</span></a>}
      </div><div className="profile-social-rail"><span className="profile-social-title">{tr("LINK PROFESSIONALI")}</span><div className="profile-social-items">{links.map(l=><a key={l.id} className="profile-social-link" href={l.url} target="_blank" rel="noopener noreferrer" title={l.label||socialPlatform(l.platform)[1]}><SocialIcon platform={l.platform} custom={l.icon}/><span>{l.label||socialPlatform(l.platform)[1]}</span></a>)}<button type="button" className="profile-social-add" aria-label={tr("Gestisci social")} title={tr("Gestisci social")} onClick={()=>settings("identity")}><Plus size={18}/></button></div></div></div></div>
      <aside className="profile-hero-aside profile-hero-compact"><span className="profile-hero-aside-eyebrow">{tr("IL TUO PROFILO")}</span><div className="profile-hero-tile-grid"><div className="profile-hero-stat"><ClipboardList size={23}/><div><strong>{filledFields}<small>/{allFields.length}</small></strong><span>{tr("Dati pronti")}</span></div></div><div className="profile-hero-stat"><BriefcaseBusiness size={23}/><div><strong>{career.experience.length}</strong><span>{tr("Esperienze")}</span></div></div><div className="profile-hero-stat"><FileText size={23}/><div><strong className="profile-hero-stat-text">{master?tr("CV pronto"):tr("CV da caricare")}</strong><span>{tr("Curriculum")}</span></div></div><div className="profile-hero-stat"><PenLine size={23}/><div><strong className="profile-hero-stat-text">{masterCover?tr("Pronta"):tr("Da creare")}</strong><span>{tr("Cover letter")}</span></div></div></div><button type="button" className="profile-hero-edit" onClick={()=>settings("identity")}><PencilLine size={17}/> {tr("Modifica banner")}</button></aside></div>
    </section>
    <ProfileCopy groups={career.applicationGroups} onEdit={onEdit} openEditor={group=>settings("fields",group)}/>
    <ProfileDocuments master={master} cover={masterCover} docs={docs} upload={upload} coverUpload={coverUpload} write={coverWrite} extraUpload={extraUpload} open={open} manage={()=>settings("cv")}/>
    <section className="surface profile-card profile-career" aria-labelledby="profile-experience-title">
      <div className="profile-section-title"><span className="profile-section-icon"><BriefcaseBusiness size={24}/></span><div><h2 id="profile-experience-title">{tr("Esperienza professionale")}</h2><p>{tr("Il percorso e quello che hai costruito.")}</p></div></div>
      <div className="profile-results-strip" aria-label={tr("Risultati principali")}>{career.achievements.map((a,i)=>{const Icon=achievementIcon(a.icon,i).Icon;return <div className={"profile-result-mini mini-"+a.tone} style={a.color?{"--user-color":a.color} as React.CSSProperties:undefined} key={a.label+"-"+i}><span className="profile-mini-icon"><Icon size={25}/></span><div className="profile-mini-copy"><strong>{a.value}</strong><h3>{a.label}</h3><p>{a.note}</p></div></div>;})}</div>
      <div className="profile-career-timeline">{career.experience.map((e,i)=> <article key={e.company+"-"+i} className={"profile-career-entry entry-"+e.tone}>
        <div className="profile-career-rail"><CompanyLogo large app={{id:"experience-"+e.company,company:e.company,logoDomain:e.logoDomain?cleanDomain(e.logoDomain):null,hasLogo:false,lastUpdated:null}}/></div>
        <div className="profile-career-content"><div className="profile-career-heading"><div><p className="profile-career-company">{e.company}</p><h3>{e.role}</h3></div><span className="profile-period">{careerPeriod(e)}</span></div><p className="profile-role-context">{e.context}</p>
        <ul className="profile-role-points">{e.details.slice(0,2).map(d=><li key={d}>{d}</li>)}</ul>
        {e.details.length>2&&<details className="profile-role-details"><summary>{tr("Mostra tutte le attività")+" "}<span>{e.details.length-2}</span> <ChevronDown size={16}/></summary><ul className="profile-role-points">{e.details.slice(2).map(d=><li key={d}>{d}</li>)}</ul></details>}
        {e.url && safeHttpUrl(e.url) && <a className="profile-external" href={e.url} target="_blank" rel="noopener noreferrer">{tr("Visita il sito")+" "}<ExternalLink size={15}/></a>}</div>
      </article>)}</div>
    </section>
    <section className="surface profile-card profile-skills-card" aria-label={tr("Competenze e strumenti")}>
      <div className="profile-section-title"><span className="profile-section-icon"><Zap size={24}/></span><div><h2>{tr("Competenze e strumenti")}</h2><p>{tr("Le capacità che uso nel lavoro.")}</p></div><button type="button" className="profile-pencil skill-profile-pencil" aria-label={tr("Modifica competenze e strumenti")} title={tr("Modifica competenze e strumenti")} onClick={()=>settings("skills")}><PencilLine size={17}/></button></div>
      <div className="skill-tile-grid">{career.skills.map((g,i)=>{return <article className={"skill-tile skill-tile-"+(i%4)} key={g.title+"-"+i}><SkillCategoryIcon title={g.title}/><div><h3>{findSkillCategory(g.title)?.title===g.title?tr(g.title):g.title}</h3><span>{g.items.length} {tr("competenze")}</span></div><div className="profile-chips">{g.items.map((v,j)=><span key={j}>{v}</span>)}</div></article>})}</div>
      {career.tools.length>0&&<div className="profile-tools-section"><div className="profile-compact-heading"><span className="profile-compact-icon"><Wrench size={20}/></span><div><h3>{tr("Strumenti")}</h3><p>{career.tools.length} {tr("strumenti utilizzati")}</p></div><button type="button" className="profile-pencil" aria-label={tr("Modifica strumenti")} title={tr("Modifica strumenti")} onClick={()=>settings("skills")}><PencilLine size={16}/></button></div><div className="profile-tools-grid">{career.tools.map((v,j)=><div className="profile-tool-tile" key={j}><ToolIcon name={v} custom={career.toolIcons?.[v]}/><strong>{v}</strong></div>)}</div></div>}
    </section>
    <div className="profile-study-language">
      <section className="surface profile-card profile-education-card" aria-label={tr("Formazione")}><div className="profile-section-title"><span className="profile-section-icon"><GraduationCap size={24}/></span><div><h2>{tr("Formazione")}</h2><p>{tr("Università, corsi e certificazioni.")}</p></div></div>
        <div className="profile-education-list">{[career.education,...(career.additionalEducation??[])].filter(e=>e.institution||e.degree||e.status).map((e,i)=><article className="profile-edu-tile" key={i}><span className="profile-edu-icon"><GraduationCap size={26}/></span><div><p>{e.institution}</p><h3>{e.degree}</h3>{(e.progress||e.status)&&<span className="profile-edu-status"><CircleDot size={13}/>{e.progress?educationStatus[e.progress]:e.status}</span>}{(e.startMonth||e.endMonth)&&<div className="profile-edu-dates"><CalendarDays size={16}/>{e.startMonth?monthLabel(e.startMonth):tr("Inizio non indicato")}{e.endMonth?" · "+(e.progress==="completed"?tr("Fine "):tr("Prevista "))+monthLabel(e.endMonth):""}</div>}{e.status&&e.progress&&<p className="profile-edu-note">{e.status}</p>}</div></article>)}</div>
      </section>
      <section className="surface profile-card profile-languages-card" aria-label={tr("Lingue")}><div className="profile-section-title"><span className="profile-section-icon"><Globe2 size={24}/></span><div><h2>{tr("Lingue")}</h2><p>{tr("Livelli e certificazioni.")}</p></div></div>
      <div className="profile-language-list">{career.languages.map((l,i)=><article className={"profile-language-tile language-tile-"+(i%3)} key={l.label+"-"+i}><span className="profile-language-icon"><Languages size={24}/></span><div><h3>{l.label}</h3><p>{l.note||tr("Livello dichiarato")}</p></div><span className="profile-language-level">{proficiencyLabel(l.level)}</span></article>)}</div></section>
    </div>
  </div>;
}

function ProfileDocuments({master,cover,docs,upload,coverUpload,write,extraUpload,open,manage}:{master?:DocumentVersion;cover?:DocumentVersion;docs:DocumentVersion[];upload:()=>void;coverUpload:()=>void;write:()=>void;extraUpload:()=>void;open:(id:string)=>void;manage:()=>void}){
 const [body,setBody]=useState("");const [copied,setCopied]=useState(false);
 useEffect(()=>{setBody("");setCopied(false);if(!cover?.written)return;let active=true;void api<DocumentDetail>("documents/"+encodeURIComponent(cover.id)).then(d=>{if(active)setBody(d.body??"");}).catch(()=>{});return()=>{active=false;};},[cover?.id,cover?.written]);
 const count=(kind:"cv"|"cover")=>docs.filter(d=>d.kind===kind).length;const additionalDocs=docs.filter(d=>d.kind==="other");
 function tile(doc:DocumentVersion|undefined,kind:"cv"|"cover"){
   const isCover=kind==="cover",title=isCover?tr("Cover letter"):tr("CV master");
   return <article className={"profile-document-tile "+(isCover?"profile-document-cover":"profile-document-cv")} aria-label={title}>
    <div className="profile-document-tile-head"><span className="profile-document-illustration">{isCover?<PenLine size={28}/>:<FileText size={28}/>}</span><div className="profile-document-tile-heading"><h3>{title}</h3><span>{count(kind)} {count(kind)===1?tr("versione"):tr("versioni")}</span></div>{doc&&<span className="profile-document-ready"><CheckCircle2 size={14}/> {tr("Pronto")}</span>}</div>
    <div className="profile-document-info">{doc?<><strong title={doc.originalName}>{doc.originalName}</strong><small>{fileLabel(doc)} · {fileSize(doc.size)} {tr("· Privato")}</small>{isCover&&body&&<p className="profile-document-excerpt">{body}</p>}</>:<><strong>{isCover?tr("Nessuna cover letter selezionata"):tr("Nessun curriculum selezionato")}</strong><small>{isCover?tr("Carica, scrivi o scegli una versione."):tr("Carica o scegli il tuo CV di riferimento.")}</small></>}</div>
    <div className="profile-document-actions">{doc?<><button type="button" className="doc-tile-preview" onClick={()=>open(doc.id)}><Eye size={18}/> {tr("Anteprima")}</button><a className="doc-tile-icon" href={docFile(doc.id,true)} aria-label={tr("Scarica {0}",title)} title={tr("Scarica {0}",title)}><ArrowDownToLine size={19}/></a>{isCover&&body&&<button type="button" className="doc-tile-icon" aria-label={tr("Copia testo cover letter")} title={tr("Copia testo")} onClick={async()=>setCopied(await copyText(body))}>{copied?<Check size={19}/>:<Copy size={19}/>}</button>}<button type="button" className="doc-tile-icon" aria-label={tr("Gestisci versioni {0}",title)} title={tr("Gestisci versioni")} onClick={manage}><FolderOpen size={19}/></button></>:<><button type="button" className="doc-tile-preview" onClick={isCover?coverUpload:upload}><FileUp size={18}/> {tr("Carica")}</button>{isCover&&<button type="button" className="doc-tile-icon" aria-label={tr("Scrivi lettera")} title={tr("Scrivi lettera")} onClick={write}><PenLine size={19}/></button>}<button type="button" className="doc-tile-icon" aria-label={tr("Gestisci versioni {0}",title)} title={tr("Gestisci versioni")} onClick={manage}><FolderOpen size={19}/></button></>}</div>
   </article>;
 }
 return <section className="surface profile-card profile-documents-card" aria-label={tr("Documenti di riferimento")}><div className="profile-documents-head"><div className="profile-section-title"><span className="profile-section-icon"><FolderOpen size={24}/></span><div><h2>{tr("Documenti di riferimento")}</h2><p>{tr("Curriculum, cover letter e allegati, sempre a portata di mano.")}</p></div></div><button type="button" className="button secondary" onClick={manage}><FolderOpen size={17}/> {tr("Gestisci versioni")}</button></div><div className="profile-documents-grid">{tile(master,"cv")}{tile(cover,"cover")}</div><div className="profile-extras"><div className="profile-extras-head"><span className="profile-document-illustration"><FolderOpen size={27}/></span><div><h3>{tr("Documenti aggiuntivi")}</h3><p>{additionalDocs.length} {additionalDocs.length===1?tr("file nell’archivio"):tr("file nell’archivio")} {tr("· Certificati, portfolio e altri allegati.")}</p></div><button className="button secondary" type="button" onClick={extraUpload}><FileUp size={17}/> {tr("Carica file")}</button></div>
 {additionalDocs.length?<div className="profile-extras-list">{additionalDocs.map(d=><div key={d.id} className="profile-extra-row"><button type="button" className="profile-extra-open" onClick={()=>open(d.id)}><FileText size={21}/><span><strong>{d.name}</strong><small>{d.originalName} · {fileSize(d.size)}</small></span></button><button className="doc-tile-icon" type="button" onClick={()=>open(d.id)} aria-label={tr("Anteprima ")+d.name}><Eye size={18}/></button><a className="doc-tile-icon" href={docFile(d.id,true)} aria-label={tr("Scarica ")+d.name}><ArrowDownToLine size={18}/></a></div>)}</div>:<p className="profile-extra-empty">{tr("Nessun documento aggiuntivo. Puoi caricarne uno e utilizzarlo nelle candidature.")}</p>}</div></section>;
}
