import {sqlite,transaction} from "./local-storage";
import {ApplyError,readApplication} from "../lib/apply/storage";
import {ANSWER_LIMIT} from "../lib/apply/answer-validation";
import type {ApplicationAnswer,AnswerState} from "../lib/apply/model";

type AnswerInput={title:string;answer:string;state:AnswerState};
type AnswerMutation={type:"add";value:AnswerInput}|{type:"edit";id:string;value:AnswerInput}|{type:"delete";id:string}|{type:"reorder";ids:string[]};

const stamp=()=>new Date().toISOString();
function application(owner:string,appId:string,expected:number){
 const item=sqlite.prepare("SELECT revision,ever_sent,applied_date FROM applications WHERE owner_id=? AND id=?").get(owner,appId);
 if(!item)throw new ApplyError(404,"Candidatura non trovata.");
 if(item.revision!==expected)throw new ApplyError(409,"La candidatura è cambiata. Riaprila prima di riprovare.");
 return item;
}
const entries=(owner:string,appId:string)=>sqlite.prepare("SELECT id,title,answer,state,origin,position,created_at AS createdAt,updated_at AS updatedAt FROM application_answers WHERE owner_id=? AND application_id=? ORDER BY position,id").all(owner,appId) as ApplicationAnswer[];
function validateState(item:ReturnType<typeof application>,state:AnswerState){
 if(state==="submitted"&&!item.ever_sent&&!item.applied_date)throw new ApplyError(409,"Conferma prima l'invio della candidatura.");
}
function ensureCapacity(count:number){
 if(count>ANSWER_LIMIT)throw new ApplyError(400,"Puoi salvare fino a 100 risposte per candidatura.");
}
function bump(owner:string,appId:string,expected:number){
 // Do not change last_updated: editing archived answers is not a recruiter update.
 if(!sqlite.prepare("UPDATE applications SET revision=revision+1 WHERE owner_id=? AND id=? AND revision=?").run(owner,appId,expected).changes)throw new ApplyError(409,"La candidatura è cambiata. Riaprila prima di riprovare.");
}
function insert(owner:string,appId:string,value:AnswerInput,position:number,origin:ApplicationAnswer["origin"]){
 const id=crypto.randomUUID(),now=stamp();
 sqlite.prepare("INSERT INTO application_answers(id,owner_id,application_id,title,answer,state,origin,position,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id,owner,appId,value.title,value.answer,value.state,origin,position,now,now);
 return id;
}
export async function mutateAnswer(owner:string,appId:string,expected:number,mutation:AnswerMutation){
 transaction(()=>{
  const item=application(owner,appId,expected),current=entries(owner,appId);
  if(mutation.type==="add"){
   validateState(item,mutation.value.state);ensureCapacity(current.length+1);
   insert(owner,appId,mutation.value,current.length,"manual");
  }else if(mutation.type==="reorder"){
   if(mutation.ids.length!==current.length||new Set(mutation.ids).size!==current.length||mutation.ids.some(id=>!current.some(entry=>entry.id===id)))throw new ApplyError(400,"L'ordine delle risposte non è valido.");
   if(mutation.ids.every((id,i)=>id===current[i].id))return;
   const update=sqlite.prepare("UPDATE application_answers SET position=? WHERE owner_id=? AND application_id=? AND id=?");
   mutation.ids.forEach((id,index)=>update.run(index,owner,appId,id));
  }else{
   const existing=current.find(entry=>entry.id===mutation.id);
   if(!existing)throw new ApplyError(404,"Risposta non trovata.");
   if(mutation.type==="edit"){
    validateState(item,mutation.value.state);
    const v=mutation.value;
    if(v.title===existing.title&&v.answer===existing.answer&&v.state===existing.state)return;
    sqlite.prepare("UPDATE application_answers SET title=?,answer=?,state=?,origin='manual',updated_at=? WHERE owner_id=? AND application_id=? AND id=?").run(v.title,v.answer,v.state,stamp(),owner,appId,mutation.id);
   }else{
    sqlite.prepare("DELETE FROM application_answers WHERE owner_id=? AND application_id=? AND id=?").run(owner,appId,mutation.id);
    // Compact the positions for the next append and preserve order.
    const update=sqlite.prepare("UPDATE application_answers SET position=? WHERE owner_id=? AND application_id=? AND id=?");
    current.filter(entry=>entry.id!==mutation.id).forEach((entry,index)=>update.run(index,owner,appId,entry.id));
   }
  }
  bump(owner,appId,expected);
 });
 return readApplication(owner,appId);
}

const questionKey=(v:string)=>v.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
// Caller owns the transaction, authorization, exact evidence check and audit/idempotency.
export function appendVerifiedAnswers(owner:string,appId:string,expected:number,values:Array<{title:string;answer:string}>){
 const item=application(owner,appId,expected);validateState(item,"submitted");
 const current=entries(owner,appId),seen=new Set(current.map(entry=>questionKey(entry.title)));
 ensureCapacity(current.length+values.length);
 for(const value of values){
  const key=questionKey(value.title);
  if(seen.has(key))throw new ApplyError(409,"An answer with this question already exists. Review it manually; no answer was overwritten or duplicated.");
  seen.add(key);
 }
 const answerIds=values.map((v,index)=>insert(owner,appId,{...v,state:"submitted"},current.length+index,"agent"));
 bump(owner,appId,expected);
 return answerIds;
}
