import {useState,useRef} from 'react';
import {Share2,Download,Upload,LockKeyhole,File as FileIcon,Check,Eye,EyeOff,RefreshCw,X} from 'lucide-react';
import {api,errorText} from '../../lib/apply/client';
import {tr,intlLocale} from '../../lib/apply/i18n';
import {encryptBackup,decryptBackup,backupPreferences,MAX_BACKUP_FILE,type Preferences} from '../../lib/apply/device-backup';
import {mergeDeviceArchives,upgradeBackupArchive,type DeviceArchive} from '../../lib/apply/device-sync';
import {ConnectionCounts,ConnectionNotice} from './connection-elements';
type Snapshot={deviceId:string;generation:number;archive:DeviceArchive};
type Plan={archive:DeviceArchive;generation:number;preferences:Preferences;existing:number;total:number};
const lastKey='apply.backupCreated';
function lastBackup(){try{return Number(localStorage.getItem(lastKey))||0;}catch{return 0;}}
type Operation='download'|'review'|'restore';
type Feedback={text:string;error?:boolean;imported?:boolean};

export function DeviceBackupSettings(){
 const [password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState<Operation|null>(null),[selectedName,setSelectedName]=useState(''),[feedback,setFeedback]=useState<Feedback|null>(null),[plan,setPlan]=useState<Plan|null>(null);
 const [last,setLast]=useState(lastBackup),[shareFile,setShareFile]=useState<File|null>(null),[usePreferences,setUsePreferences]=useState(false);
 const file=useRef<HTMLInputElement>(null),running=useRef(false);
 const validPassword=password.length>=12&&password.length<=512;
 const locking=Boolean(busy||plan||feedback?.imported);
 const run=async(operation:Operation,fn:()=>Promise<void>)=>{if(running.current)return;running.current=true;setBusy(operation);setFeedback(null);try{await fn();}catch(e){if(operation==='restore')setPlan(null);setFeedback({text:errorText(e),error:true});}finally{running.current=false;setBusy(null);}};
 function clearFile(){if(file.current)file.current.value='';setSelectedName('');setPlan(null);setFeedback(null);}
 async function download(){
  setShareFile(null);
  const snapshot=await api<Snapshot>('device-sync/snapshot');
  const preferences=backupPreferences(key=>localStorage.getItem(key)??(key==='apply.view'?'cards':key==='apply.theme'?'light':null));
  const encrypted=await encryptBackup({deviceId:snapshot.deviceId,archive:snapshot.archive,preferences},password);
  const now=new Date(),backup=new File([encrypted],'Apply-backup-'+now.toISOString().slice(0,10)+'.apply',{type:'application/octet-stream'});
  const url=URL.createObjectURL(backup),a=document.createElement('a');
  a.href=url;a.download=backup.name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  setPassword('');setVisible(false);setLast(now.getTime());
  try{localStorage.setItem(lastKey,String(now.getTime()));}catch{}
  // Sharing needs its own user gesture after encryption has finished.
  try{if(typeof navigator.share==='function'&&navigator.canShare?.({files:[backup]}))setShareFile(backup);}catch{}
  setFeedback({text:tr('Backup creato. Verifica il download prima di chiudere.')});
 }
 async function share(){
  if(!shareFile)return;
  try{await navigator.share({files:[shareFile]});}
  catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setFeedback({text:tr('Allega manualmente il file .apply scaricato.'),error:true});}
 }
 async function prepare(){
  const selected=file.current?.files?.[0];
  if(!selected)throw Error('Seleziona un backup Apply valido.');
  if(selected.size>MAX_BACKUP_FILE)throw Error('Archivio troppo grande.');
  const data=await decryptBackup(await selected.text(),password) as {deviceId?:string;archive?:DeviceArchive;preferences?:Record<string,unknown>};
  if(!data?.deviceId||!data.archive?.tables||!data.archive.files||data.archive.format!==1)throw Error('Password errata o backup non valido.');
  const local=await api<Snapshot>('device-sync/snapshot');
  const archive=upgradeBackupArchive(data.archive,local.archive);
  const m=await mergeDeviceArchives(local.archive,archive,null);
  if(!m.archive){setFeedback({text:tr('Modifiche incompatibili rilevate')+' · '+tr('Nessun dato è stato sovrascritto. Verifica le modifiche e riprova.'),error:true});return;}
  setUsePreferences(false);
  setPlan({archive,generation:local.generation,preferences:backupPreferences(key=>data.preferences?.[key]),existing:local.archive.tables.applications.length,total:m.archive.tables.applications.length});
  setPassword('');setVisible(false);
 }
 async function restore(){
  if(!plan)return;
  await api('device-sync/restore','POST',{archive:plan.archive,expectedGeneration:plan.generation});
  setPlan(null);setSelectedName('');if(file.current)file.current.value='';
  if(usePreferences){
   try{for(const [key,value] of Object.entries(plan.preferences))localStorage.setItem(key,value);}
   catch{setFeedback({text:tr('Backup importato. Alcune preferenze non sono state salvate.'),error:true,imported:true});return;}
  }
  setFeedback({text:tr('Backup importato. Ricarica Apply.'),imported:true});
 }
 return <div className="device-backup"><div className="settings-title-row"><span className="profile-section-icon"><LockKeyhole size={21}/></span><div><h3>{tr('Backup cifrato')}</h3><p>{tr('Trasferisci una copia protetta anche senza collegamento diretto.')}</p></div></div>
 <div className="connection-caption">{last>0&&Number.isFinite(last)?tr('Ultimo backup creato il {0}',new Date(last).toLocaleString(intlLocale())):tr('Nessun backup creato su questo dispositivo.')}{(!last||Date.now()-last>30*86400000)&&' '+tr('Conserva una copia aggiornata fuori dal dispositivo.')}</div>
 <div className="connection-backup-password"><div className="device-backup-label connection-field"><label htmlFor="apply-backup-password">{tr('Password del backup')}</label><div className="connection-password-wrap"><input id="apply-backup-password" type={visible?'text':'password'} autoComplete="off" maxLength={512} value={password} placeholder={tr('Almeno 12 caratteri')} disabled={locking} onChange={e=>{setShareFile(null);setPassword(e.target.value);setFeedback(null);}}/><button type="button" className="icon-button connection-password-toggle" aria-label={tr(visible?'Nascondi password':'Mostra password')} aria-pressed={visible} disabled={locking} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></div><p className="connection-caption">{tr('Conserva la password: non esiste un recupero da remoto.')}</p></div>
 <div className="connection-backup-grid">
 <div className="connection-backup-card"><span className="connection-device-icon"><Download size={22}/></span><strong>{tr('Esporta backup')}</strong><p>{tr('Salva candidature, profilo e documenti in un file protetto.')}</p><button className="button primary connection-wide" type="button" disabled={locking||!!selectedName||!validPassword} onClick={()=>void run('download',download)}>{busy==='download'?<RefreshCw size={17} className="spin"/>:<Download size={17}/>} {tr('Scarica backup')}</button>
 {shareFile?<button type="button" className="button secondary connection-wide" disabled={locking} onClick={()=>void share()}><Share2 size={17}/>{tr('Condividi backup')}</button>:<p>{tr('Allega manualmente il file .apply scaricato.')}</p>}</div>
 <div className="connection-backup-card"><span className="connection-device-icon"><Upload size={22}/></span><strong>{tr('Importa backup')}</strong><p>{tr('Controlla il contenuto prima di importare. I conflitti non vengono sovrascritti.')}</p><label className={'button secondary device-file-input connection-wide'+(locking?' disabled':'')}><Upload size={17}/>{tr('Scegli backup')}<input ref={file} type="file" accept=".apply,application/json" aria-label={tr('Scegli backup')} disabled={locking} onChange={e=>{setShareFile(null);setSelectedName(e.target.files?.[0]?.name??'');setPlan(null);setFeedback(null);}}/></label>
 {selectedName&&<div className="connection-selected-file"><FileIcon size={18}/><span className="device-backup-name">{selectedName}</span><button type="button" className="icon-button" disabled={locking} aria-label={tr('Rimuovi file')} onClick={clearFile}><X size={15}/></button></div>}
 {selectedName&&!plan&&<button className="button primary connection-wide" type="button" disabled={!!busy||!validPassword} onClick={()=>void run('review',prepare)}>{busy==='review'?<RefreshCw size={17} className="spin"/>:<Check size={17}/>} {tr('Controlla backup')}</button>}</div>
 </div>
 {plan&&<div className="connection-detail connection-backup-review"><div className="connection-step"><span className="connection-mini-icon"><Check size={18}/></span><div><strong>{tr('Anteprima del backup')}</strong><p>{tr('Candidature attuali {0} · Dopo il ripristino {1}',plan.existing,plan.total)}</p></div></div><ConnectionCounts positions={plan.archive.tables.applications?.length??0} documents={plan.archive.tables.document_versions?.length??0}/>
 <p className="connection-caption">{tr('Profili {0} · Risposte {1} · Eventi {2}',plan.archive.tables.career_profiles.length,plan.archive.tables.application_answers.length,plan.archive.tables.application_events.length)}</p>
 {Object.keys(plan.preferences).length>0&&<label><input type="checkbox" checked={usePreferences} disabled={!!busy} onChange={e=>setUsePreferences(e.target.checked)}/> {tr('Sostituisci le preferenze di lingua, tema e vista')}</label>}
 <button className="button primary connection-wide" type="button" disabled={!!busy} onClick={()=>void run('restore',restore)}>{busy==='restore'?<RefreshCw size={17} className="spin"/>:<Check size={17}/>} {tr('Importa senza sovrascrivere')}</button><button className="button secondary connection-wide" type="button" disabled={!!busy} onClick={()=>setPlan(null)}>{tr('Annulla')}</button></div>}
 {feedback&&<ConnectionNotice tone={feedback.error?'error':'success'}>{feedback.text}</ConnectionNotice>}{feedback?.imported&&<button type="button" className="button secondary connection-wide" onClick={()=>window.location.reload()}>{tr('Ricarica Apply')}</button>}
 </div>;
}
