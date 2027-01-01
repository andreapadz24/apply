"use client";
import { tr } from "../../lib/apply/i18n";
import {useLayoutEffect,useRef,type TextareaHTMLAttributes,type ReactNode} from "react";
import {Plus,Trash2} from "lucide-react";
import type {CareerAnswerVersion} from "../../lib/apply/career-profile";
import {Select} from "./elements";
import {SortableItems} from "./sortable";

/** Natural height textareas with a ResizeObserver fallback, without internal scroll. */
export function GrowingText({value,...props}:TextareaHTMLAttributes<HTMLTextAreaElement>&{value:string}){
 const ref=useRef<HTMLTextAreaElement>(null);
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;let width=el.offsetWidth,frame=0;
  function fit(){if(!el||!el.offsetWidth)return;el.style.height="auto";const style=getComputedStyle(el);el.style.height=(el.scrollHeight+parseFloat(style.borderTopWidth||"0")+parseFloat(style.borderBottomWidth||"0"))+"px";}
  // A dialog starts hidden; fit after its width becomes measurable. Defer writes
  // out of the ResizeObserver delivery cycle to avoid resize-loop warnings.
  fit();const observer=new ResizeObserver(()=>{const w=el.offsetWidth;if(w!==width){width=w;cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);}});observer.observe(el);return()=>{observer.disconnect();cancelAnimationFrame(frame);};
 },[value]);
 return <textarea {...props} className={"profile-grow "+(props.className??"")} ref={ref} value={value} rows={props.rows??1}/>;
}
export function ProfileSelect({label,value,onChange,children}:{label:string;value:string;onChange:(s:string)=>void;children:ReactNode}){
 return <label className="editor-input"><span>{label}</span><Select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{children}</Select></label>;
}
export function AnswerVersions({versions,onChange}:{versions:CareerAnswerVersion[];onChange:(v:CareerAnswerVersion[])=>void}){
 return <div className="version-editor"><div className="version-editor-heading"><strong>{tr("Versioni alternative")}</strong><small>{tr("La risposta principale rimane la versione 1.")}</small></div>
 <SortableItems items={versions} onChange={onChange} name={(v,i)=>v.label||tr("Versione {0}",i+2)} label={tr("Riordina versioni alternative")} render={(v,i,handle)=><div className="version-editor-row sort-version">{handle}<span className="answer-version-number">{i+2}</span><div className="version-editor-inputs"><label className="editor-input"><span>{tr("Nome versione (facoltativo)")}</span><input aria-label={tr("Nome versione {0}",i+2)} value={v.label} placeholder={tr("Versione {0}",i+2)} maxLength={80} onChange={e=>onChange(versions.map((x,j)=>i===j?{...x,label:e.target.value}:x))}/></label><label className="editor-input"><span>{tr("Risposta alternativa")}</span><GrowingText aria-label={tr("Risposta versione {0}",i+2)} value={v.value} maxLength={6000} onChange={e=>onChange(versions.map((x,j)=>i===j?{...x,value:e.target.value}:x))}/></label></div><button type="button" className="editor-more" aria-label={tr("Rimuovi versione {0}",i+2)} onClick={()=>onChange(versions.filter((_,j)=>j!==i))}><Trash2 size={17}/></button></div>}/>
 <button type="button" className="button secondary editor-add" disabled={versions.length>=12} onClick={()=>onChange([...versions,{label:"",value:""}])}><Plus size={17}/> {tr("Aggiungi versione")}</button></div>;
}
