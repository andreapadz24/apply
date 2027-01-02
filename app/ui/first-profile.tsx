import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowRight,Camera,UserRound} from "lucide-react";
import {tr} from "../../lib/apply/i18n";
import {api,errorText} from "../../lib/apply/client";
import {canonicalFields} from "../../lib/apply/profile-edit";
import type {CareerProfileState} from "../../lib/apply/career-profile";
import {preparePhoto} from "./profile-photo";
import {Brand} from "./elements";

export function FirstProfile({initial,done}:{initial:CareerProfileState;done:(value:CareerProfileState)=>void}){
 const [photo,setPhoto]=useState<File>(),preview=useRef<HTMLCanvasElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[current,setCurrent]=useState(initial);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(!photo)return;
  let active=true;
  const fail=()=>{if(active){setPhoto(undefined);setError(tr("Foto non leggibile."));}};
  if(!["image/jpeg","image/png","image/webp"].includes(photo.type)){fail();return;}
  void createImageBitmap(photo).then(bitmap=>{
   try{
    if(!active)return;
    const side=Math.min(bitmap.width,bitmap.height);
    preview.current?.getContext("2d")?.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,128,128);
   }finally{bitmap.close();}
  }).catch(fail);
  return ()=>{active=false;};
 },[photo]);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const form=new FormData(e.currentTarget);
  const value=(key:string)=>String(form.get(key)??"").trim();
  const firstName=value("firstName"),lastName=value("lastName"),fullName=[firstName,lastName].filter(Boolean).join(" ");
  const headline=value("headline"),profileSummary=value("summary"),linkedin=value("linkedin");
  if(!firstName||!lastName){setError(tr("Inserisci nome e cognome oppure scegli Più tardi."));return;}
  setBusy(true);setError("");
  try{
   const upload=photo?await preparePhoto(photo):null;
   const profile={...current.profile,name:fullName,headline,summary:profileSummary,linkedin,
    applicationGroups:canonicalFields(current.profile,{firstName,lastName,fullName,headline,profileSummary,linkedin})};
   const saved=await api<CareerProfileState>("profile","PUT",{profile,revision:current.revision});
   setCurrent(saved);
   done(upload?await api<CareerProfileState>("profile/photo","PUT",upload):saved);
  }catch(err){setError(errorText(err));}finally{setBusy(false);}
 }
 return <main className="login-page first-profile"><form className="login-card first-form" onSubmit={save}>
  <Brand/>
  <h1>{tr("Come ti chiami?")}</h1>
  <p>{tr("Per iniziare bastano nome e cognome. Puoi completare il profilo quando vuoi.")}</p>
  <fieldset disabled={busy}>
   <div className="first-photo">
    <span>{photo?<canvas ref={preview} width={128} height={128} role="img" aria-label={tr("Foto di profilo")}/>:<UserRound size={28}/>}</span>
    <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={input} onChange={e=>{const file=e.target.files?.[0];if(file){setError("");setPhoto(file);}e.target.value="";}}/>
    <button className="button secondary" type="button" onClick={()=>input.current?.click()}><Camera size={16}/>{photo?tr("Cambia foto"):tr("Carica foto")}</button>
    {photo&&<button type="button" className="first-skip" onClick={()=>setPhoto(undefined)}>{tr("Rimuovi")}</button>}
   </div>
   <div className="first-names">
    <label>{tr("Nome")}<input name="firstName" autoComplete="given-name" maxLength={120} required/></label>
    <label>{tr("Cognome")}<input name="lastName" autoComplete="family-name" maxLength={120} required/></label>
   </div>
   <label>{tr("Titolo professionale")}<input name="headline" autoComplete="organization-title" maxLength={400} placeholder={tr("Es. Operations Manager")}/></label>
   <label>LinkedIn<input name="linkedin" type="url" maxLength={600} placeholder="https://www.linkedin.com/in/…"/></label>
   <label>{tr("Presentazione")}<textarea name="summary" maxLength={6000} rows={2} placeholder={tr("Una breve descrizione del tuo percorso.")}/></label>
   {error&&<div role="alert">{error}</div>}
   <div className="first-controls">
    <button type="button" className="first-skip" onClick={()=>done(current)}>{tr("Più tardi")}</button>
    <button className="button primary" type="submit">{busy?tr("Salvataggio…"):tr("Salva e continua")}<ArrowRight size={16}/></button>
   </div>
  </fieldset>
 </form></main>;
}
