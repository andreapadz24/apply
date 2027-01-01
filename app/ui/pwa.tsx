import {desktopDownload,personalProject} from '../../lib/apply/mobile-runtime';
import {useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw,Download,X} from 'lucide-react';
import {tr} from '../../lib/apply/i18n';
import {appUrl,mobileEdition} from '../../lib/apply/mobile-runtime';
import {availableUpdate,currentBuild,parseBuild,type BuildInfo} from '../../lib/apply/pwa-update';
import {shouldShowAppleInstallAdvice} from '../../lib/apply/pwa-install';
import {deadline,waitForVerifiedController} from '../../lib/apply/pwa-startup';
let initial:Promise<void>|undefined;
export function registerPwa():Promise<void>{
 if(!mobileEdition)return Promise.resolve();
 return initial??=(async()=>{
  if(!window.isSecureContext||!('serviceWorker' in navigator))throw Error('Browser does not support local Apply');
  const registration=await deadline(navigator.serviceWorker.register(appUrl('sw.js'),{
   scope:appUrl(''),updateViaCache:'none'
  }),30000,'Apply installation timed out');
  await waitForVerifiedController(navigator.serviceWorker,registration);
  try{void navigator.storage?.persist?.().catch(()=>{});}catch{}
 })().catch(e=>{initial=undefined;throw e;});
}
export function usePwaUpdate(){
 const [next,setNext]=useState<BuildInfo|null>(null),[checking,setChecking]=useState(false),[checked,setChecked]=useState(false),[failed,setFailed]=useState(false),running=useRef(false),mounted=useRef(false);
 const check=useCallback(async(manual=false)=>{if(!mobileEdition||running.current||!currentBuild.build)return;running.current=true;if(manual&&mounted.current){setChecking(true);setFailed(false);}try{const response=await fetch(appUrl('version.json'),{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('version unavailable');const info=parseBuild(await response.json());if(!info)throw Error('invalid version');if(mounted.current){setNext(availableUpdate(info));setChecked(true);setFailed(false);}try{const reg=await navigator.serviceWorker.getRegistration(appUrl(''));void reg?.update().catch(()=>{});}catch{}}catch{if(manual&&mounted.current){setFailed(true);setChecked(true);}}finally{running.current=false;if(mounted.current)setChecking(false);}},[]);
 useEffect(()=>{mounted.current=true;const visible=()=>{if(document.visibilityState==='visible')void check();};visible();document.addEventListener('visibilitychange',visible);window.addEventListener('focus',visible);const timer=window.setInterval(visible,300000);return()=>{mounted.current=false;clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',visible);};},[check]);return {next,checking,checked,failed,check};
}
export type PwaUpdate=ReturnType<typeof usePwaUpdate>;
export async function activateUpdate(){
 const reg=await navigator.serviceWorker.getRegistration(appUrl(''));if(!reg)throw Error('Missing local app');await deadline(reg.update(),30000,'Update download pending');
 if(!reg.waiting&&reg.installing)await new Promise<void>((resolve,reject)=>{const worker=reg.installing!;const done=()=>{if(worker.state==='installed'||worker.state==='activated'){clearTimeout(timer);worker.removeEventListener('statechange',done);resolve();}else if(worker.state==='redundant'){clearTimeout(timer);worker.removeEventListener('statechange',done);reject(Error('Update installation failed'));}};const timer=window.setTimeout(()=>{worker.removeEventListener('statechange',done);reject(Error('Update download pending'));},45000);worker.addEventListener('statechange',done);done();});
 const waiting=reg.waiting;if(waiting){await new Promise<void>((resolve,reject)=>{const updated=()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',updated);resolve();};const timer=window.setTimeout(()=>{navigator.serviceWorker.removeEventListener('controllerchange',updated);reject(Error('Update activation pending'));},15000);navigator.serviceWorker.addEventListener('controllerchange',updated);waiting.postMessage({type:'APPLY_UPDATE'});});}else if(reg.installing)throw Error('Update download pending');
 window.location.reload();
}
export function PwaUpdateSettings({update,apply}:{update:PwaUpdate;apply:()=>Promise<void>}){return <section className="surface settings-panel"><div className="settings-title-row"><span className="profile-section-icon"><RefreshCw size={24}/></span><div><h2>{tr('Versione e aggiornamenti')}</h2><p>{tr('Aggiorna Apply senza perdere i tuoi dati.')}</p></div></div><div className="settings-line"><div><strong>{tr('Versione {0}',currentBuild.version)}</strong><p role="status">{!mobileEdition?(personalProject?tr('Aggiorna il fork e scarica il pacchetto da Apply personal.'):tr('Scarica le nuove release dal repository ufficiale.')):update.failed?tr('Controllo non riuscito. Riprova.'):update.next?tr('È disponibile un aggiornamento.'):update.checked?tr('Sei già aggiornato.'):tr('Controlla se è disponibile una nuova versione.')}</p></div>{mobileEdition?<button type="button" className="button secondary" disabled={update.checking} onClick={()=>update.next?void apply():void update.check(true)}><RefreshCw size={16} className={update.checking?'spin':''}/>{update.next?tr('Aggiorna'):tr('Controlla aggiornamenti')}</button>:<a className="button secondary" href={desktopDownload} target="_blank" rel="noreferrer">{tr('Scarica aggiornamenti')}</a>}</div>{mobileEdition&&currentBuild.version.includes('-beta.')&&<p className="connection-caption">{tr('Beta · Usa solo dati fittizi. Su GitHub Pages altri progetti condividono la stessa origine.')}</p>}{mobileEdition&&<div className="pwa-install-help"><strong>{tr('Installa Apply sul telefono')}</strong><p>{tr('Su iPhone: Condividi → Aggiungi alla schermata Home → Apri come app web. Su Android: menu del browser → Installa app.')}</p><p>{tr('Installa prima di inserire i dati: Safari e l’app installata possono avere archivi separati. Se hai già dei dati, esporta e importa un backup cifrato.')}</p></div>}</section>;}
export function PwaUpdateBanner({next,apply}:{next:BuildInfo|null;apply:()=>Promise<void>}){const [dismissed,setDismissed]=useState(''),[working,setWorking]=useState(false);if(!mobileEdition||!next||dismissed===next.build)return null;return <aside className="pwa-update-banner" role="status" aria-live="polite"><span className="pwa-update-icon"><Download size={20}/></span><div className="pwa-update-content"><strong>{tr('Nuova versione disponibile')}</strong><span>{tr('Aggiorna quando hai finito di lavorare.')}</span></div><button type="button" className="button primary" disabled={working} onClick={async()=>{setWorking(true);try{await apply();}finally{setWorking(false);}}}>{tr('Aggiorna')}</button><button type="button" className="icon-button" aria-label={tr('Chiudi notifica')} onClick={()=>setDismissed(next.build)}><X size={17}/></button></aside>;}

const installAdviceKey='apply.apple-install-advice-dismissed';
export function PwaInstallAdvice({updateAvailable}:{updateAvailable:boolean}){
 const [show,setShow]=useState(()=>{if(typeof window==='undefined'||!mobileEdition)return false;let dismissed=false;try{dismissed=localStorage.getItem(installAdviceKey)==='1';}catch{}const standalone=matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;return shouldShowAppleInstallAdvice({mobileEdition,standalone,dismissed,platform:navigator.platform,userAgent:navigator.userAgent,maxTouchPoints:navigator.maxTouchPoints});});
 const dismiss=()=>{setShow(false);try{localStorage.setItem(installAdviceKey,'1');}catch{}};
 if(!show||updateAvailable)return null;
 return <aside className="pwa-update-banner pwa-install-banner" role="status"><span className="pwa-update-icon"><Download size={20}/></span><div className="pwa-update-content"><strong>{tr('Installa Apply prima di iniziare')}</strong><span>{tr('Su iPhone o iPad: Condividi → Aggiungi alla schermata Home → Apri come app web. I dati di Safari possono restare separati.')}</span><a href="#impostazioni" onClick={dismiss}>{tr('Hai già dei dati? Usa il backup cifrato.')}</a></div><button type="button" className="icon-button" aria-label={tr('Chiudi notifica')} onClick={dismiss}><X size={17}/></button></aside>;
}
