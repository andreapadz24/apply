"use client";
import { moduleTitle } from "../../lib/apply/display-labels";
import { tr } from "../../lib/apply/i18n";
import {useEffect,useState,useRef,type FormEvent,type ReactNode} from "react";
import {BriefcaseBusiness,CalendarClock,Contact,Layers,Gift,MapPin,Target,Globe2,CalendarDays,ClipboardCheck,StickyNote,Sparkles,Plus,Trash2,Check,Eye,EyeOff,ImagePlus,LoaderCircle,FileText,Wallet} from "lucide-react";
import {type Application,type ApplicationDetail,type ApplicationInput,type ApplicationField,type WorkMode,APPLICATION_FIELDS,LOGO_LIMIT,WORK_MODES,WORK,formatMoment} from "../../lib/apply/model";
import {applicationPatch} from "../../lib/apply/validation";
import {defaultOverviewModules,parseOverviewModules,encodeOverviewModules,MODULE_ICONS,type OverviewModule} from "../../lib/apply/overview-layout";
import {Dialog,Field,Select,ErrorBox,CompanyLogo} from "./elements";
import {SalaryFields,IMAGE_FORMATS} from "./forms";
import {SortableItems} from "./sortable";
import {RasterPreview} from "./raster-preview";
import {GeoInput} from "./geo-input";

export type EditTarget = "position"|"salary"|"selection"|"contact"|"notes"|"overview"|"work"|string;
type Pane = "position"|"overview"|"selection"|"contact";
type Patch = Partial<ApplicationInput>;
type LogoChange = File|"remove"|null;
export const MODULE_GLYPHS = {briefcase:BriefcaseBusiness,gift:Gift,location:MapPin,target:Target,globe:Globe2,calendar:CalendarDays,checklist:ClipboardCheck,note:StickyNote,sparkles:Sparkles};
const names:Record<string,string>={get briefcase(){return tr("Valigetta");},get gift(){return tr("Regalo");},get location(){return tr("Posizione");},get target(){return tr("Obiettivo");},get globe(){return tr("Mondo");},get calendar(){return tr("Calendario");},get checklist(){return tr("Lista");},get note(){return tr("Nota");},get sparkles(){return tr("Stella");}};
const panes=[{id:"position",get label(){return tr("Posizione");},Icon:BriefcaseBusiness},{id:"overview",get label(){return tr("Panoramica");},Icon:Layers},{id:"selection",get label(){return tr("Selezione");},Icon:CalendarClock},{id:"contact",get label(){return tr("Contatti e note");},Icon:Contact}] as const;
function initialPane(target:EditTarget):Pane {return target==="position"?"position":target==="selection"?"selection":target==="contact"||target==="notes"?"contact":"overview";}
function initialModule(target:EditTarget){return target==="salary"?"compensation":target==="overview"?"role":target==="work"?"work":target.startsWith("custom-")?target:"role";}
function field(app:Application,change:(p:Patch)=>void,key:ApplicationField,label:string,opts:{wide?:boolean;multiline?:boolean;rows?:number;max?:number;placeholder?:string;type?:string}={}){
 const value=typeof app[key]==="string"?String(app[key]):"";
 const onChange=(v:string)=>change({[key]:v||((key==="company"||key==="role")?"":null)});
 return <Field label={label} wide={opts.wide}>{opts.multiline?<textarea rows={opts.rows??4} maxLength={opts.max??16000} placeholder={opts.placeholder} value={value} onChange={e=>onChange(e.target.value)}/>:<input type={opts.type??"text"} value={value} maxLength={opts.max??250} placeholder={opts.placeholder} required={key==="company"||key==="role"} onChange={e=>onChange(e.target.value)}/>}</Field>;
}
export function ApplicationEditor({app,target,close,save,saveLogo,registerGuard}:{app:Application;target:EditTarget;close:()=>void;save:(patch:Patch)=>Promise<ApplicationDetail>;saveLogo:(change:Exclude<LogoChange,null>)=>Promise<ApplicationDetail>;registerGuard:(handler:(()=>boolean)|null)=>void}){
 const [base,setBase]=useState(app);
 const [draft,setDraft]=useState(app);
 const [pane,setPane]=useState<Pane>(()=>initialPane(target));
 const [modules,setModules]=useState(()=>parseOverviewModules(app.overviewLayout));
 const [selected,setSelected]=useState(()=>initialModule(target));
 const [logo,setLogo]=useState<LogoChange>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[discard,setDiscard]=useState(false);
 const bodyRef=useRef<HTMLDivElement>(null);
 const origModules=JSON.stringify(parseOverviewModules(base.overviewLayout));
 const modulesChanged=JSON.stringify(modules)!==origModules;
 const dirty=modulesChanged||!!logo||APPLICATION_FIELDS.some(k=>k!=="overviewLayout"&&draft[k]!==base[k]);
 useEffect(()=>{registerGuard(()=>{if(!busy&&!dirty)return true;setError(tr("Salva o annulla le modifiche prima di uscire."));return false;});return()=>registerGuard(null);},[registerGuard,busy,dirty]);
 useEffect(()=>{if(!dirty)return;const fn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",fn);return()=>window.removeEventListener("beforeunload",fn);},[dirty]);
 function change(patch:Patch){setDraft(a=>({...a,...patch}));setError("");}
 function updateModule(id:string,patch:Partial<OverviewModule>){setModules(m=>m.map(x=>x.id===id?{...x,...patch}:x));setError("");}
 function selectPane(next:Pane){setPane(next);bodyRef.current?.scrollTo({top:0});}
 function requestClose(){if(busy)return;if(dirty){setDiscard(true);return;}close();}
 async function submit(event:FormEvent){
  event.preventDefault();if(busy)return;setError("");setDiscard(false);
  try{
   let patch=Object.fromEntries(APPLICATION_FIELDS.filter(k=>k!=="overviewLayout"&&draft[k]!==base[k]).map(k=>[k,draft[k]])) as Patch;
   if(modulesChanged)patch.overviewLayout=encodeOverviewModules(modules);
   const validation=applicationPatch.safeParse(patch);if(!validation.success)throw Error(validation.error.issues[0]?.message??tr("Controlla i campi."));
   patch=validation.data;
   const next={...base,...patch};if(next.salaryMin!=null&&next.salaryMax!=null&&next.salaryMin>next.salaryMax)throw Error(tr("La RAL minima non può superare quella massima."));
   if(!next.company.trim()||!next.role.trim())throw Error(tr("Azienda e posizione sono obbligatorie."));
   setBusy(true);
   if(Object.keys(patch).length){
    const result=await save(patch);setBase(result.application);setDraft(result.application);setModules(parseOverviewModules(result.application.overviewLayout));
   }
   if(logo){const result=await saveLogo(logo);setBase(result.application);setDraft(result.application);setLogo(null);}
   close();
  }catch(e){setError(e instanceof Error?e.message:tr("Salvataggio non riuscito."));}
  finally{setBusy(false);}
 }
 function newSection(){
  if(modules.length>=15)return;const id="custom-"+crypto.randomUUID();
  setModules(m=>[...m,{id,title:tr("Nuova sezione"),icon:"note",hidden:false,body:""}]);setSelected(id);
 }
 const current=modules.find(m=>m.id===selected)??modules[0];
 function moduleContent():ReactNode{
  if(current.id==="role")return <div className="form-grid">
   {field(draft,change,"jobUrl",tr("Link all’annuncio"),{type:"url",wide:true,max:2500,placeholder:"https://…"})}
   {field(draft,change,"jobDescription",tr("Descrizione del ruolo"),{wide:true,multiline:true,rows:8,max:240000,placeholder:tr("Descrizione, responsabilità e requisiti…")})}
  </div>;
  if(current.id==="compensation")return <div className="form-grid"><SalaryFields value={draft} change={change}/>
   {field(draft,change,"bonus",tr("Bonus / commissioni"),{max:2000})}{field(draft,change,"equity",tr("Equity / stock option"),{max:2000})}
   {field(draft,change,"benefits",tr("Benefit"),{wide:true,multiline:true,placeholder:tr("Ferie, welfare, formazione…")})}
   {field(draft,change,"compensationNotes",tr("Dettagli della retribuzione"),{wide:true,multiline:true,placeholder:tr("Indica cosa è incluso o da confermare.")})}
  </div>;
  if(current.id==="work")return <div className="form-grid">{field(draft,change,"workDetails",tr("Condizioni di lavoro"),{wide:true,multiline:true,rows:6,max:1000,placeholder:tr("Orari, presenza, trasferte, vincoli sul remoto…")})}</div>;
  return <Field label={tr("Contenuto")} wide><textarea rows={7} maxLength={8000} value={current.body??""} onChange={e=>updateModule(current.id,{body:e.target.value})} placeholder={tr("Aggiungi tutte le informazioni che ti interessano.")}/></Field>;
 }
 return <Dialog wide className="application-edit-dialog" title={tr("Modifica candidatura")} description={app.company+" · "+app.role} close={requestClose} busy={busy}>
  <form className="dialog-form application-edit-form" onSubmit={submit}>
   <nav className="application-edit-tabs" aria-label={tr("Sezioni modifica candidatura")}>{panes.map(({id,label,Icon})=><button type="button" className={pane===id?"active":""} aria-pressed={pane===id} key={id} onClick={()=>selectPane(id)} disabled={busy}><Icon size={20}/><span>{label}</span></button>)}</nav>
   <div className="dialog-body application-edit-body" ref={bodyRef}>
    <fieldset disabled={busy} className="application-edit-fields">
     {pane==="position"&&<><div className="edit-pane-title"><BriefcaseBusiness size={22}/><div><h3>{tr("Informazioni principali")}</h3><p>{tr("I dati che compaiono nel banner.")}</p></div></div><div className="form-grid">
      {field(draft,change,"company",tr("Azienda *"))}{field(draft,change,"role",tr("Posizione *"))}
      {field(draft,change,"department",tr("Dipartimento"))}{field(draft,change,"employmentType",tr("Tipologia di contratto"))}
      <Field label={tr("Paese")}><GeoInput label={tr("Paese")} kind="country" value={draft.country??""} onChange={v=>change({country:v||null})}/></Field><Field label={tr("Città")}><GeoInput label={tr("Città")} kind="city" country={draft.country??""} value={draft.city??""} onChange={v=>change({city:v||null})} onPick={r=>change({city:r.name,country:r.country})}/></Field>
      <Field label={tr("Modalità lavorativa")}><Select value={draft.workMode??""} onChange={e=>change({workMode:(e.target.value||null) as WorkMode|null})}><option value="">{tr("Non specificata")}</option>{WORK_MODES.map(w=><option key={w} value={w}>{WORK[w]}</option>)}</Select></Field>
      {field(draft,change,"appliedDate",tr("Data di candidatura"),{type:"date"})}
      {field(draft,change,"jobUrl",tr("Link all’annuncio"),{wide:true,type:"url",max:2500,placeholder:"https://…"})}
      <div className="wide application-logo-edit"><div className="edit-logo-preview">{logo instanceof File?<RasterPreview file={logo} alt={tr("Nuovo logo")} fallback={<CompanyLogo app={draft} large/>}/>:<CompanyLogo app={{...draft,hasLogo:logo==="remove"?false:draft.hasLogo}} large/>}</div><div>{field(draft,change,"logoDomain",tr("Dominio aziendale"),{placeholder:"azienda.it",max:600})}<div className="logo-actions"><label className="button secondary upload-trigger"><ImagePlus size={16}/> {tr("Cambia logo")}<input type="file" accept={IMAGE_FORMATS} aria-label={tr("Carica logo aziendale")} onChange={e=>{const f=e.target.files?.[0];if(f){if(f.size>LOGO_LIMIT)setError(tr("Il logo supera 2 MB."));else{setLogo(f);setError("");}}e.target.value="";}}/></label>{(draft.hasLogo||logo instanceof File)&&<button type="button" className="button secondary danger-text" onClick={()=>setLogo(draft.hasLogo?"remove":null)}><Trash2 size={16}/> {tr("Rimuovi logo")}</button>}{logo&&<button type="button" className="text-button" onClick={()=>setLogo(null)}>{tr("Annulla modifica logo")}</button>}</div></div></div>
     </div></>}
     {pane==="overview"&&<><div className="edit-pane-title"><Layers size={23}/><div><h3>{tr("Componi la panoramica")}</h3><p>{tr("Modifica, trascina, nascondi o aggiungi le sezioni che vuoi.")}</p></div></div>
      <div className="module-builder"><aside className="module-builder-nav">
        <SortableItems scrollWithin items={modules} onChange={setModules} label={tr("Ordine sezioni panoramica")} name={m=>moduleTitle(m)||tr("Sezione")} itemKey={m=>m.id} render={(m,_i,grip)=>{const Icon=MODULE_GLYPHS[m.icon];return <div className={"module-builder-row"+(current.id===m.id?" active":"")+(m.hidden?" hidden-module":"")}>{grip}<button type="button" className="module-builder-select" onClick={()=>setSelected(m.id)} aria-pressed={current.id===m.id}><Icon size={19}/><span>{moduleTitle(m)||tr("Senza titolo")}</span></button><button type="button" className="icon-button" title={m.hidden?tr("Mostra nella panoramica"):tr("Nascondi nella panoramica")} aria-label={(m.hidden?tr("Mostra "):tr("Nascondi "))+moduleTitle(m)} onClick={()=>updateModule(m.id,{hidden:!m.hidden})}>{m.hidden?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>;}}/>
        <button type="button" className="button secondary module-add" onClick={newSection} disabled={modules.length>=15}><Plus size={18}/> {tr("Aggiungi sezione")}</button>
        <button type="button" className="text-button module-reset" onClick={()=>{setModules(m=>[...defaultOverviewModules(),...m.filter(x=>x.id.startsWith("custom-"))]);setSelected("role");}}>{tr("Ripristina struttura base")}</button>
       </aside><section className="module-builder-panel" aria-label={tr("Modifica sezione")}>
        <div className="module-editor-fields"><Field label={tr("Titolo sezione")}><input maxLength={100} value={moduleTitle(current)} onChange={e=>updateModule(current.id,{title:e.target.value})}/></Field><Field label={tr("Icona")}><Select value={current.icon} onChange={e=>updateModule(current.id,{icon:e.target.value as OverviewModule["icon"]})}>{MODULE_ICONS.map(id=><option key={id} value={id}>{names[id]}</option>)}</Select></Field></div>
        {current.hidden&&<p className="hidden-module-notice"><EyeOff size={16}/> {tr("Nascosta nella panoramica. I dati restano salvati.")}</p>}
        {moduleContent()}
        {current.id.startsWith("custom-")&&<button type="button" className="button secondary danger-text" onClick={()=>{setModules(m=>m.filter(x=>x.id!==current.id));setSelected("role");}}><Trash2 size={16}/> {tr("Rimuovi sezione")}</button>}
       </section></div></>}
     {pane==="selection"&&<><div className="edit-pane-title"><CalendarClock size={23}/><div><h3>{tr("Processo di selezione")}</h3><p>{tr("Le prossime scadenze e le date della timeline.")}</p></div></div><div className="form-grid">
      {field(draft,change,"appliedDate",tr("Data candidatura"),{type:"date"})}<Field label={tr("Ultimo aggiornamento")}><span className="readonly-field">{base.lastUpdated?formatMoment(base.lastUpdated):"—"}</span></Field>
      {field(draft,change,"nextStep",tr("Prossimo passo"),{wide:true,max:1000,placeholder:tr("Cosa fare dopo…")})}{field(draft,change,"interviewAt",tr("Prossimo colloquio"),{type:"datetime-local"})}{field(draft,change,"followUpDate","Follow-up",{type:"date"})}
     </div></>}
     {pane==="contact"&&<><div className="edit-pane-title"><Contact size={23}/><div><h3>{tr("Contatti e note private")}</h3><p>{tr("Informazioni personali, fuori dalla panoramica.")}</p></div></div><div className="form-grid">
      {field(draft,change,"recruiterName",tr("Nome recruiter"))}{field(draft,change,"recruiterContact",tr("Email o LinkedIn"),{max:2500})}
      {field(draft,change,"notes",tr("Note personali"),{wide:true,multiline:true,rows:8,max:160000,placeholder:tr("Appunti per la candidatura…")})}
     </div></>}
    </fieldset>
   </div>
   {error&&<div className="application-editor-feedback"><ErrorBox message={error}/></div>}
   {discard&&<div className="application-editor-feedback edit-discard"><span>{tr("Scartare le modifiche non salvate?")}</span><button type="button" className="button secondary" onClick={()=>setDiscard(false)}>{tr("Continua a modificare")}</button><button type="button" className="button secondary danger-text" onClick={close}>{tr("Scarta")}</button></div>}
   <footer className="dialog-footer application-edit-footer"><span className="editor-draft-state">{dirty?tr("Modifiche da salvare"):<><Check size={16}/> {tr("Tutto salvato")}</>}</span><button type="button" className="button secondary" disabled={busy} onClick={requestClose}>{tr("Annulla")}</button><button type="submit" className="button primary" disabled={busy||!dirty}>{busy?<LoaderCircle size={16} className="spin"/>:<Check size={17}/>} {busy?tr("Salvataggio…"):tr("Salva modifiche")}</button></footer>
  </form>
 </Dialog>;
}
