import { tr, language, LOCALES, savedLanguage, subscribeLanguage, currentLanguage, translateFor, type Locale } from "../lib/apply/i18n";
import { z } from "zod/v4";
import {createRoot} from "react-dom/client";
import {useEffect,useLayoutEffect,useState,useSyncExternalStore} from "react";
import {FirstProfile} from "./ui/first-profile";
import {chooseLanguage,Flag} from "./ui/language";
import {ApplyApp} from "./ui/apply-app";
import {Brand} from "./ui/elements";
import {StartupShell} from "./ui/startup-shell";
import {api,errorText} from "../lib/apply/client";
import type {Workspace} from "../lib/apply/model";
import type {CareerProfileState} from "../lib/apply/career-profile";
import "./globals.css";
import {registerPwa} from "./ui/pwa";
import {deadline} from "../lib/apply/pwa-startup";
import {mobileEdition} from "../lib/apply/mobile-runtime";
import {currentBuild} from "../lib/apply/pwa-update";

function LanguageSetup({onReady}:{onReady:()=>void}){
 const [choice,setChoice]=useState<Locale>(language),[error,setError]=useState(false);
 const t=(key:string)=>translateFor(choice,key);
 return <main className="login-page"><section className="login-card language-card"><Brand/><h1>{t("Scegli la tua lingua")}</h1><p>{t("Puoi cambiare lingua in qualsiasi momento nelle impostazioni.")}</p><div className="language-options" role="group" aria-label={t("Lingua")}>{LOCALES.map(l=><button type="button" className={choice===l.id?"active":""} aria-pressed={choice===l.id} key={l.id} lang={l.id} onClick={()=>setChoice(l.id)}><Flag locale={l.id}/>{l.name}</button>)}</div><button className="button primary" onClick={async()=>{if(await chooseLanguage(choice))onReady();else setError(true);}}>{t("Continua")}</button>{mobileEdition&&currentBuild.version.includes("-beta.")&&<p className="workspace-advice">{t("Beta · Usa solo dati fittizi. Su GitHub Pages altri progetti condividono la stessa origine.")}</p>}{error&&<p role="alert">{t("Impossibile salvare la lingua. Riprova.")}</p>}</section></main>;
}
function Bootstrap({first}:{first:boolean}){
 const [showProfile,setShowProfile]=useState(first);
 const [result,setResult]=useState<{workspace:Workspace;career:CareerProfileState}|null>(null),[error,setError]=useState("");
 const start=()=>{
  setError("");
  void registerPwa()
   .catch(()=>{throw Error("Impossibile completare l’installazione. Controlla la connessione e riprova. I tuoi dati non verranno cancellati.");})
   .then(()=>deadline(Promise.all([api<Workspace>("workspace"),api<CareerProfileState>("profile")]),30000,"Impossibile aprire l’archivio sul dispositivo. Riprova."))
   .then(([workspace,career])=>setResult({workspace,career}),e=>setError(errorText(e)));
 };
 useEffect(start,[]);
 if(!result)return <StartupShell error={error} retry={start}/>;
 if(showProfile&&result.career.revision===0&&!result.career.photoUpdatedAt&&!result.career.profile.name&&!result.workspace.applications.length&&!result.workspace.documents.length)
  return <FirstProfile initial={result.career} done={career=>{setResult({...result,career});setShowProfile(false);}}/>;
 return <ApplyApp initial={result.workspace} careerInitial={result.career} profile={{name:tr("Il tuo spazio locale"),email:""}} timestamp={Date.now()}/>;
}
try{const theme=localStorage.getItem("apply.theme");document.documentElement.dataset.theme=theme==="dark"||theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}catch{}
z.config(z.locales[language]());
document.documentElement.lang=language;
document.querySelector('meta[name="description"]')?.setAttribute("content",tr("Apply - le tue candidature e i documenti, sul tuo computer."));
function Root(){
 const [first]=useState(()=>!savedLanguage());
 const [selected,setSelected]=useState(!first);
 useEffect(()=>{
  if(!mobileEdition&&!first&&document.querySelector('meta[name="apply-language"]')?.getAttribute("content")!==language)void chooseLanguage(language);
 },[first]);
 const locale=useSyncExternalStore(subscribeLanguage,currentLanguage,currentLanguage);
 useLayoutEffect(()=>{document.documentElement.lang=locale;z.config(z.locales[locale]());document.querySelector('meta[name="description"]')?.setAttribute("content",tr("Apply - le tue candidature e i documenti, sul tuo computer."));},[locale]);
 if(mobileEdition&&window.top!==window.self)return <main className="login-page"><section className="login-card"><Brand/><h1>{tr("Apri Apply in una scheda separata")}</h1></section></main>;
 return selected?<Bootstrap first={first}/>:<LanguageSetup onReady={()=>setSelected(true)}/>;
}
createRoot(document.getElementById("root")!).render(<Root/>);
