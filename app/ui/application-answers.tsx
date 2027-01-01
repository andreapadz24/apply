"use client";
import {useState,type FormEvent,type ReactNode} from "react";
import {MessageSquareText,Plus,Copy,Check,PencilLine,Trash2,ClipboardCheck} from "lucide-react";
import {tr} from "../../lib/apply/i18n";
import {errorText} from "../../lib/apply/client";
import {ANSWER_LIMIT} from "../../lib/apply/answer-validation";
import type {ApplicationAnswer,AnswerState} from "../../lib/apply/model";
import type {Confirmation} from "./forms";
import {Dialog,Field,FormSubmit,Select,ErrorBox} from "./elements";
import {SortableItems} from "./sortable";

type Values={title:string;answer:string;state:AnswerState};
type Mutate=(path:string,method:string,body?:object)=>Promise<void>;
const stateLabel=(state:AnswerState)=>state==="submitted"?tr("Risposta inviata"):state==="draft"?tr("Bozza"):tr("Invio non verificato");
const blank:Values={title:"",answer:"",state:"draft"};

function AnswerEditor({entry,submitted,close,save}:{entry:ApplicationAnswer|null;submitted:boolean;close:()=>void;save:(value:Values)=>Promise<void>}){
 const [value,setValue]=useState<Values>(entry?{title:entry.title,answer:entry.answer,state:entry.state}:blank);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function commit(e:FormEvent){
  e.preventDefault();if(busy)return;
  if(!value.title.trim()||!value.answer.trim()){setError(tr("Inserisci una domanda e una risposta."));return;}
  setBusy(true);setError("");
  try{await save(value);close();}catch(e){setError(errorText(e));}finally{setBusy(false);}
 }
 return <Dialog title={entry?tr("Modifica risposta"):tr("Aggiungi risposta")} description={tr("Conserva la domanda e il testo esatto, senza riscriverlo.")} close={close} busy={busy} className="answer-dialog" wide>
  <form className="answer-form" onSubmit={commit}>
   {error&&<ErrorBox message={error}/>}
   <Field label={tr("Domanda o titolo")}><input required maxLength={500} value={value.title} disabled={busy} placeholder={tr("Es. Perché vuoi lavorare con noi?")} onChange={e=>setValue({...value,title:e.target.value})}/></Field>
   <Field label={tr("Risposta")}><textarea aria-label={tr("Risposta")} rows={7} required maxLength={20000} value={value.answer} disabled={busy} placeholder={tr("Incolla o scrivi il testo qui.")} onChange={e=>setValue({...value,answer:e.target.value})}/></Field>
   <Field label={tr("Stato della risposta")} hint={tr("Segna come inviata solo la risposta realmente utilizzata nella candidatura.")}>
    <Select value={value.state} disabled={busy} onChange={e=>setValue({...value,state:e.target.value as AnswerState})}>
     <option value="draft">{stateLabel("draft")}</option><option value="unknown">{stateLabel("unknown")}</option><option value="submitted" disabled={!submitted}>{stateLabel("submitted")}</option>
    </Select>
   </Field>
   <div className="dialog-actions"><button type="button" className="button secondary" onClick={close} disabled={busy}>{tr("Annulla")}</button><FormSubmit busy={busy}/></div>
  </form>
 </Dialog>;
}

export function ApplicationAnswers({answers,submitted,mutate,notify,confirm}:{answers:ApplicationAnswer[];submitted:boolean;mutate:Mutate;notify:(message:string,error?:boolean)=>void;confirm:(value:Confirmation)=>void}){
 const [editor,setEditor]=useState<ApplicationAnswer|null|undefined>(undefined);
 const [busy,setBusy]=useState(false),[optimistic,setOptimistic]=useState<ApplicationAnswer[]|null>(null),[copied,setCopied]=useState("");
 const items=optimistic??answers;
 async function reorder(next:ApplicationAnswer[]){
  if(busy||next.every((item,i)=>item.id===answers[i]?.id))return;
  setBusy(true);setOptimistic(next);
  try{await mutate("/answers/order","PUT",{ids:next.map(entry=>entry.id)});}catch(e){notify(errorText(e),true);}finally{setOptimistic(null);setBusy(false);}
 }
 function remove(entry:ApplicationAnswer){
  confirm({title:tr("Eliminare questa risposta?"),description:tr("Verrà eliminata solo la risposta salvata in questa candidatura."),label:tr("Elimina"),action:async()=>{await mutate("/answers/"+entry.id,"DELETE");notify(tr("Risposta eliminata."));}});
 }
 async function copy(entry:ApplicationAnswer){
  try{await navigator.clipboard.writeText(entry.answer);setCopied(entry.id);notify(tr("Risposta copiata."));window.setTimeout(()=>setCopied(id=>id===entry.id?"":id),1600);}catch{notify(tr("Non è stato possibile copiare la risposta."),true);}
 }
 function card(entry:ApplicationAnswer,_index:number,handle:ReactNode){
  const copiedNow=copied===entry.id;
  return <article className="answer-card">
   <div className="answer-card-head"><span className="answer-state" data-state={entry.state}>{entry.state==="submitted"&&<ClipboardCheck size={14}/>} {stateLabel(entry.state)}</span><div className="answer-card-actions">
    <button className="icon-button answer-copy" type="button" title={tr("Copia risposta")} aria-label={tr("Copia risposta")+": "+entry.title} onClick={()=>void copy(entry)}>{copiedNow?<Check size={17}/>:<Copy size={17}/>}</button>
    <button className="icon-button" disabled={busy} type="button" title={tr("Modifica risposta")} aria-label={tr("Modifica risposta")+": "+entry.title} onClick={()=>setEditor(entry)}><PencilLine size={17}/></button>
    <button className="icon-button danger-text" disabled={busy} type="button" title={tr("Elimina risposta")} aria-label={tr("Elimina risposta")+": "+entry.title} onClick={()=>remove(entry)}><Trash2 size={17}/></button>
    {handle}
   </div></div>
   <h3>{entry.title}</h3><div className="answer-text">{entry.answer}</div>
  </article>;
 }
 return <section className="surface overview-module module-purple module-full application-answers" aria-label={tr("Risposte alla candidatura")}>
  <header className="overview-module-head"><span className="overview-module-icon"><MessageSquareText size={27}/></span><div className="answer-heading"><h2>{tr("Risposte alla candidatura")}</h2><p>{tr("Ricorda quello che hai scritto, proprio come lo hai inviato.")}</p></div>
  {!!items.length&&<button type="button" className="button secondary answer-add" disabled={busy||items.length>=ANSWER_LIMIT} onClick={()=>setEditor(null)}><Plus size={17}/><span>{tr("Aggiungi risposta")}</span></button>}</header>
  <div className="overview-module-content">
   {items.length?<div className={busy?"answer-list-busy":""}><SortableItems items={items} onChange={next=>void reorder(next)} label={tr("Risposte alla candidatura")} name={entry=>entry.title} itemKey={entry=>entry.id} scrollWithin={false} render={card}/></div>:
   <button type="button" className="answer-empty" onClick={()=>setEditor(null)}><span className="answer-empty-icon"><Plus size={23}/></span><span><strong>{tr("Aggiungi la prima risposta")}</strong><small>{tr("Salva qui le domande dei recruiter e le risposte che hai dato.")}</small></span></button>}
  </div>
  {editor!==undefined&&<AnswerEditor entry={editor} submitted={submitted} close={()=>setEditor(undefined)} save={async value=>{await mutate(editor?"/answers/"+editor.id:"/answers",editor?"PATCH":"POST",value);notify(tr("Risposta salvata."));}}/>}
 </section>;
}
