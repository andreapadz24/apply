import {useEffect,useState} from "react";
import {Link2,LockKeyhole,RefreshCw,Sparkles,Unlink} from "lucide-react";
import {tr} from "../../lib/apply/i18n";
import {ConnectionNotice} from "./connection-elements";

type Client="dot"|"codex"|"claude"|"claude-code"|"gemini";
type Status={state:"ready"|"configured"|"conflict"|"error";write?:boolean;tools?:number};
type Action="connect"|"disconnect"|"status";
declare global{
 interface Window{applyDesktop?:{agent:(action:Action,client:Client,write?:boolean,expected?:boolean|null)=>Promise<Status>}}
}
export function automatic(client:string):client is Client{
 return !!window.applyDesktop&&["dot","codex","claude","claude-code","gemini"].includes(client);
}
export function AssistantConnect({client,name,manual}:{client:Client;name:string;manual:()=>void}){
 const [status,setStatus]=useState<Status>(),[write,setWrite]=useState(false),[busy,setBusy]=useState(true);
 const [removed,setRemoved]=useState(false);
 const dot=client==="dot",shared=dot||client==="codex",label=shared?"Codex":name;
 const saved=status?.state==="configured",changed=saved&&write!==status.write;
 const failed=status?.state==="error"||status?.state==="conflict";
 async function run(action:Action){
  setBusy(true);
  try{
   const next=await window.applyDesktop!.agent(action,client,write,status?.write??null);
   setStatus(next);
   setWrite(next.write===true);
   setRemoved(action==="disconnect"&&next.state==="ready");
  }catch{setStatus({state:"error"});}
  finally{setBusy(false);}
 }
 useEffect(()=>{void run("status");},[]);
 return <>
  <p className="connection-caption">{shared?tr("Dot usa Codex sul computer. Le due opzioni condividono permessi e collegamento."):tr("Installa prima {0} sul computer. Apply configura il collegamento per il tuo utente.",label)}</p>
  {busy&&<ConnectionNotice tone="loading">{tr("Attendi…")}</ConnectionNotice>}
  {!busy&&failed&&<>
   <ConnectionNotice tone="error">{status.state==="conflict"?tr("Non posso aggiornare le impostazioni in sicurezza. Chiudi l’assistente e riprova. Se esiste già una voce apply diversa, controllala manualmente."):tr("Il server MCP non risponde. Riavvia Apply e riprova.")}</ConnectionNotice>
   <button type="button" className="button secondary connection-wide" onClick={()=>void run("status")}><RefreshCw size={16}/>{tr("Riprova")}</button>
  </>}
  {status&&!failed&&<>
   {removed&&<ConnectionNotice>{tr("Configurazione rimossa. Chiudi e riapri {0} per interrompere le sessioni attive.",label)}</ConnectionNotice>}
   {saved&&<>
    <ConnectionNotice tone="success">{status.tools?tr("{0} configurato. Apply ha risposto con {1} strumenti.",label,status.tools):tr("Configurazione salvata per {0}.",label)}</ConnectionNotice>
    <div className="connection-step"><span className="connection-mini-icon"><RefreshCw size={18}/></span><div>
     <strong>{tr("Riavvia {0} e apri una nuova conversazione.",label)}</strong>
     {dot&&<p>{tr("In ChatGPT apri Dot → Computers → Your computer → Allow access. Conferma solo se vuoi dare a Dot accesso al computer. Poi chiedigli di usare Apply in un’attività Codex locale.")}</p>}
     {client==="gemini"&&<p>{tr("Gemini disattiva MCP nelle cartelle non attendibili. Aprilo in un progetto di cui ti fidi.")}</p>}
     <p>{tr("Chiedi all’assistente «Quante candidature ho in Apply?» per verificare l’accesso.")}</p>
    </div></div>
   </>}
   <div className="connection-mode" role="group" aria-label={tr("Permessi agente")}>
    <button type="button" disabled={busy} className={!write?"active":""} aria-pressed={!write} onClick={()=>setWrite(false)}><LockKeyhole size={17}/><span>{tr("Solo lettura")}</span></button>
    <button type="button" disabled={busy} className={write?"active":""} aria-pressed={write} onClick={()=>setWrite(true)}><Sparkles size={17}/><span>{tr("Gestisci candidature")}</span></button>
   </div>
   <p className="connection-caption">{write?tr("Consenti anche modifiche a candidature, profilo e documenti."):tr("L’assistente può leggere i dati di Apply senza modificarli.")}</p>
   <button type="button" disabled={busy} className="button primary connection-wide" onClick={()=>void run("connect")}>
    {saved?<RefreshCw size={17}/>:<Link2 size={17}/>}{changed?tr("Aggiorna permessi"):saved?tr("Verifica configurazione"):tr("Collega")}
   </button>
   {saved&&<button type="button" disabled={busy} className="button secondary connection-wide" onClick={()=>void run("disconnect")}><Unlink size={16}/>{tr("Scollega")}</button>}
  </>}
  <button type="button" disabled={busy} className="button secondary connection-wide" onClick={manual}>{tr("Configurazione manuale")}</button>
 </>;
}
