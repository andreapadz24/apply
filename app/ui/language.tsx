import {useEffect,useRef,useState} from "react";
import {Check} from "lucide-react";
import {LOCALES,language,saveLanguage,tr,type Locale} from "../../lib/apply/i18n";
import {mobileEdition} from "../../lib/apply/mobile-runtime";

let pending=Promise.resolve(true);
export function chooseLanguage(locale:Locale){
 const stored=saveLanguage(locale);
 if(mobileEdition)return Promise.resolve(stored);
 // Serialize rapid changes so a slower earlier write cannot win on disk.
 pending=pending.then(async()=>{
  try{
   const response=await fetch("/api/language",{method:"PUT",credentials:"same-origin",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({language:locale})});
   return response.ok&&(stored||saveLanguage(locale,true));
  }catch{return false;}
 });
 return pending;
}
export function Flag({locale}:{locale:Locale}){
 return <svg className="locale-flag" aria-hidden="true" viewBox="0 0 30 20">
  {locale==="en"?<>
   <path fill="#123572" d="M0 0h30v20H0z"/>
   <path stroke="white" strokeWidth="4" d="M0 0l30 20M0 20L30 0"/>
   <path stroke="#c8102e" strokeWidth="1.7" d="M0 0l30 20M0 20L30 0"/>
   <path stroke="white" strokeWidth="7" d="M15 0v20M0 10h30"/>
   <path stroke="#c8102e" strokeWidth="4" d="M15 0v20M0 10h30"/>
  </>:locale==="de"?<>
   <path fill="#222" d="M0 0h30v20H0z"/><path fill="#dd0000" d="M0 6.66h30V20H0z"/><path fill="#ffce00" d="M0 13.33h30V20H0z"/>
  </>:locale==="es"?<>
   <path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/><path fill="#a91d2b" d="M7 8h4v3a2 2 0 0 1-4 0z"/>
  </>:<>
   <path fill={locale==="it"?"#009246":"#002395"} d="M0 0h10v20H0z"/><path fill="white" d="M10 0h10v20H10z"/><path fill={locale==="it"?"#ce2b37":"#ed2939"} d="M20 0h10v20H20z"/>
  </>}
 </svg>;
}
export function LanguageButton({notify}:{notify:(message:string,failure?:boolean)=>void}){
 const [open,setOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null),toggle=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:Event)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);toggle.current?.focus();}};
  document.addEventListener("pointerdown",outside);document.addEventListener("focusin",outside);document.addEventListener("keydown",key);
  return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);document.removeEventListener("keydown",key);};
 },[open]);
 return <div ref={root} className="locale-quick">
  <button type="button" ref={toggle} className="icon-button locale-toggle" aria-expanded={open} aria-label={tr("Cambia lingua")+" · "+LOCALES.find(l=>l.id===language)?.name} title={tr("Cambia lingua")} onClick={()=>setOpen(!open)}><Flag locale={language}/></button>
  {open&&<div className="locale-list" role="group" aria-label={tr("Lingua")}>{LOCALES.map(l=><button type="button" key={l.id} lang={l.id} aria-pressed={language===l.id} onClick={async()=>{
   setOpen(false);toggle.current?.focus();
   if(!await chooseLanguage(l.id))notify(tr("Impossibile salvare la lingua. Riprova."),true);
  }}><Flag locale={l.id}/>{l.name}{l.id===language&&<Check size={16}/>}</button>)}</div>}
 </div>;
}
