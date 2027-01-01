"use client";
import { tr } from "../../lib/apply/i18n";
import {useMemo,useState,useRef} from "react";
import {Check,ChevronLeft,ChevronRight,Grid2X2,Layers,PenLine,Plus,Search,Trash2,X} from "lucide-react";
import {skillCatalog,skillCount,findSkillCategory,searchSkillCategories,searchSkills,normalizeSkill,type SkillCategory} from "../../lib/apply/skill-catalog";
import type {CareerProfile} from "../../lib/apply/career-profile";
import {achievementIcon} from "./profile-icons";
import {Dialog} from "./elements";
import {SortableItems} from "./sortable";
import {GrowingText} from "./profile-controls";

type SkillGroup=CareerProfile["skills"][number];
const lineItems=(v:string)=>v.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
export function SkillCategoryIcon({title,category,size=23}:{title:string;category?:SkillCategory;size?:number}){
 const c=category??findSkillCategory(title);
 const Icon=c?achievementIcon(c.icon,0).Icon:Layers;
 return <span aria-hidden="true" className={"skill-category-icon skill-tone-"+(c?.tone??0)}><Icon size={size}/></span>;
}

export function SkillCatalogEditor({groups,onChange}:{groups:SkillGroup[];onChange:(groups:SkillGroup[])=>void}){
 const [editing,setEditing]=useState<number|null>(null);
 return <section className="skill-library-editor" aria-label={tr("Le tue competenze")}>
  <header className="editor-list-heading"><div><h4>{tr("Competenze")}</h4><small>{groups.length} {tr("categorie ·")+" "}{groups.reduce((n,g)=>n+g.items.length,0)} {tr("competenze")}</small></div><button type="button" className="button primary editor-compact-action" disabled={groups.length>=30} onClick={()=>setEditing(-1)}><Plus size={17}/> {tr("Aggiungi categoria")}</button></header>
  <SortableItems items={groups} onChange={onChange} name={s=>s.title} label={tr("Riordina competenze")} className="skill-edit-list" render={(group,i,handle)=><div className="skill-edit-record">{handle}<button type="button" className="skill-edit-open" onClick={()=>setEditing(i)} aria-label={tr("Modifica competenze ")+group.title}><SkillCategoryIcon title={findSkillCategory(group.title)?.title===group.title?tr(group.title):group.title}/><div className="skill-edit-copy"><strong>{findSkillCategory(group.title)?.title===group.title?tr(group.title):group.title}</strong><small>{group.items.length} {tr("competenze")}</small><div className="skill-edit-chips">{group.items.map((skill,j)=><span key={j}>{skill}</span>)}{!group.items.length&&<span className="muted">{tr("Aggiungi le tue competenze")}</span>}</div></div><PenLine size={17} className="skill-edit-pencil"/></button></div>}/>
  {!groups.length&&<p className="muted text-small">{tr("Aggiungi una categoria dal catalogo o creane una personalizzata.")}</p>}
  {editing!==null&&<SkillDialog key={editing} initial={editing>=0?groups[editing]:undefined} close={()=>setEditing(null)} save={group=>{onChange(editing<0?[...groups,group]:groups.map((g,i)=>i===editing?group:g));setEditing(null);}} remove={editing>=0?()=>{onChange(groups.filter((_,i)=>i!==editing));setEditing(null);}:undefined}/>}
 </section>;
}
function SkillDialog({initial,close,save,remove}:{initial?:SkillGroup;close:()=>void;save:(group:SkillGroup)=>void;remove?:()=>void}){
 const matched=initial?findSkillCategory(initial.title):undefined;
 const [title,setTitle]=useState(initial?.title??""),[raw,setRaw]=useState(initial?.items.join("\n")??"");
 const [categoryId,setCategoryId]=useState<string|undefined>(matched?.id);
 const [browse,setBrowse]=useState(!initial),[query,setQuery]=useState(""),[mode,setMode]=useState<"catalog"|"free">("free"),[confirmRemove,setConfirmRemove]=useState(false);
 const body=useRef<HTMLDivElement>(null);
 const items=useMemo(()=>lineItems(raw),[raw]);
 const selected=useMemo(()=>new Set(items.map(normalizeSkill)),[items]);
 const suggestions=useMemo(()=>searchSkills(query,query.trim()?undefined:categoryId),[query,categoryId]);
 const categories=useMemo(()=>searchSkillCategories(query),[query]);
 const active=skillCatalog.find(c=>c.id===categoryId);
 const error=title.trim().length===0?tr("Inserisci il nome della categoria."):items.length>60?tr("Massimo 60 competenze per categoria."):items.some(s=>s.length>250)?tr("Ogni competenza può avere al massimo 250 caratteri."):"";
 function scrollTop(){if(body.current)body.current.scrollTop=0;}
 function pickCategory(c?:SkillCategory){setCategoryId(c?.id);if(c)setTitle(c.title);setBrowse(false);setQuery("");setMode(c?"catalog":"free");scrollTop();}
 function editText(){setBrowse(false);setMode("free");setQuery("");scrollTop();}
 function browseSkills(){setMode("catalog");setQuery("");scrollTop();}
 function toggle(name:string){const key=normalizeSkill(name);setRaw(prev=>{const values=lineItems(prev);return selected.has(key)?values.filter(s=>normalizeSkill(s)!==key).join("\n"):values.length<60?[...values,name].join("\n"):prev;});}
 return <Dialog wide className={"skill-catalog-dialog"+(!browse&&mode==="free"?" skill-plain-dialog":"")} title={browse?tr("Scegli una categoria"):mode==="catalog"?tr("Scegli competenze"):initial?tr("Modifica competenze"):tr("Nuova categoria")} description={browse?tr("Scegli un’area professionale o creane una personalizzata."):mode==="catalog"?tr("Tocca una competenza per aggiungerla o rimuoverla."):tr("Modifica il nome e le competenze, una per riga.")} close={close}>
 <div className="dialog-body skill-catalog-body" ref={body}>
 {browse?<><div className="skill-catalog-intro"><span className="skill-category-icon skill-tone-0"><Grid2X2 size={26}/></span><div><strong>{skillCatalog.length} {tr("aree professionali")}</strong><p>{skillCount} {tr("competenze da esplorare, anche oltre il tuo settore.")}</p></div></div>
 <label className="profile-copy-search skill-search"><Search size={18}/><input aria-label={tr("Cerca categoria o competenza")} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr("Cerca Operations, marketing, analisi…")}/></label>
 <button type="button" className="skill-custom-card" onClick={()=>pickCategory()}><span className="skill-category-icon skill-tone-0"><PenLine size={22}/></span><span><strong>{tr("Categoria personalizzata")}</strong><small>{tr("Nome e competenze a testo libero")}</small></span><ChevronRight size={19}/></button>
 <div className="skill-category-grid">{categories.map(c=><button type="button" key={c.id} className="skill-category-option" onClick={()=>pickCategory(c)}><SkillCategoryIcon title={tr(c.title)} category={c}/><span><strong>{tr(c.title)}</strong><small>{tr(c.description)} · {c.items.length}</small></span><ChevronRight size={16}/></button>)}</div>{!categories.length&&<p className="muted">{tr("Nessuna categoria corrispondente. Puoi crearne una tu.")}</p>}
 </>:mode==="free"?<>
 <div className="skill-form-card">
  <div className="skill-editor-title"><SkillCategoryIcon title={title} category={active} size={26}/><label className="editor-input"><span>{tr("Categoria")}</span><input aria-label={tr("Nome categoria")} value={title} maxLength={160} placeholder={tr("Es. Product & AI")} onChange={e=>setTitle(e.target.value)}/></label><button type="button" className="button secondary skill-change-category" onClick={()=>{setBrowse(true);setQuery("");scrollTop();}} aria-label={tr("Scegli categoria")}><Grid2X2 size={18}/><span>{tr("Categorie")}</span></button></div>
  <div className="skill-text-heading"><label htmlFor="skill-plain-list">{tr("Competenze")+" "}<small>({items.length}/60)</small></label><button type="button" className="button secondary skill-browse-button" onClick={browseSkills}><Plus size={17}/> {tr("Dal catalogo")}</button></div>
  <label className="editor-input skill-free-input"><GrowingText id="skill-plain-list" aria-label={tr("Competenze testo libero")} value={raw} onChange={e=>setRaw(e.target.value)} rows={4} maxLength={15060} placeholder={tr("Es. Process improvement\nCustomer onboarding\nData analysis")}/></label>
 </div>
 {error&&title.trim()&&<p className="editor-error" role="alert">{error}</p>}
 </>:<>
 <div className="skill-picker-top"><SkillCategoryIcon title={title} category={active}/><div><strong>{title||tr("Competenze personalizzate")}</strong><small>{items.length} {tr("selezionate")}</small></div><button type="button" className="button secondary" onClick={editText}><PenLine size={17}/> {tr("Testo libero")}</button></div>
 <label className="profile-copy-search skill-search"><Search size={18}/><input aria-label={tr("Cerca competenza")} type="search" placeholder={tr("Cerca in tutte le aree…")} value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <p className="skill-suggestion-count">{suggestions.length} {tr("suggerimenti")}{!query.trim()&&active?" · "+tr(active.title):""}</p>
 <div className="skill-suggestion-grid">{suggestions.map(({name,category})=><button key={category.id+":"+name} type="button" className={"skill-suggestion"+(selected.has(normalizeSkill(name))?" active":"")} aria-pressed={selected.has(normalizeSkill(name))} disabled={!selected.has(normalizeSkill(name))&&items.length>=60} onClick={()=>toggle(name)}><span><strong>{name}</strong>{(!!query.trim()||!categoryId)&&<small>{tr(category.title)}</small>}</span>{selected.has(normalizeSkill(name))?<Check size={18}/>:<Plus size={18}/>}</button>)}</div>
 {!suggestions.length&&<p className="muted">{tr("Non trovi una competenza? Usa Testo libero.")}</p>}
 {error&&title.trim()&&<p className="editor-error" role="alert">{error}</p>}
 </>}
 </div>
 <footer className="dialog-footer skill-catalog-footer">{confirmRemove?<><span className="muted text-small">{tr("Rimuovere questa categoria dal profilo?")}</span><button type="button" className="button secondary" onClick={()=>setConfirmRemove(false)}>{tr("Annulla")}</button><button type="button" className="button primary" onClick={remove}>{tr("Rimuovi categoria")}</button></>:browse?<><span className="muted text-small">{tr("Il catalogo non aggiunge competenze automaticamente.")}</span><button type="button" className="button secondary" onClick={()=>initial||title? (editText()):close()}>{initial||title?<><ChevronLeft size={17}/> {tr("Indietro")}</>:tr("Annulla")}</button></>:<>{remove&&mode==="free"&&<button type="button" className="button secondary skill-remove-category" onClick={()=>setConfirmRemove(true)} aria-label={tr("Rimuovi categoria")}><Trash2 size={17}/></button>}<span className="muted text-small">{items.length} {tr("competenze selezionate")}</span><button type="button" className="button secondary" onClick={mode==="catalog"?editText:close}>{mode==="catalog"?tr("Torna alle competenze"):tr("Annulla")}</button><button type="button" className="button primary" disabled={!!error} onClick={()=>save({title:title.trim(),items})}><Check size={17}/> {tr("Fatto")}</button></>}</footer>
 </Dialog>;
}
