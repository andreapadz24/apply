import {CloudSetup} from './cloud-setup';
import {mobileEdition} from '../../lib/apply/mobile-runtime';
import {PhoneSetup} from './phone-setup';
import {makeInvite,pairOnce,parseInvite} from '../../lib/apply/quick-pair';
import {endpoint,LinkedDevice,savePair,pairingEnabled} from './auto-sync';
import type {AutoStatus} from '../../lib/apply/auto-sync';
import {useEffect,useRef,useState} from 'react';
import {QrCode,Copy,Link2,X,ScanLine,RefreshCw,Check,LockKeyhole,ChevronRight,ImagePlus,CameraOff,FileText} from 'lucide-react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {decodePairingCode} from '../../lib/apply/pairing-code';
import {tr} from '../../lib/apply/i18n';
import {DevicePeer,type IceOptions,type PeerStatus} from '../../lib/apply/device-peer';
import {ConnectionCounts,ConnectionNotice,ConnectionProgress} from './connection-elements';

// The fixed mobile navigation can cover the bottom of an otherwise visible QR.
function centerPairingTarget(element:HTMLElement){
 element.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
}
const supported=()=>typeof window.RTCPeerConnection==='function';
const validCode=(value:string)=>(value.startsWith('APPLY1:')||value.startsWith('APPLY2:'))&&value.length<=50000;
function decodeFrame(canvas:HTMLCanvasElement,context:CanvasRenderingContext2D,image:CanvasImageSource,width:number,height:number,max=1280){
 if(!width||!height)return null;
 const scale=Math.min(1,max/Math.max(width,height));
 const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 context.drawImage(image,0,0,w,h);
 const pixels=context.getImageData(0,0,w,h);
 return jsQR(pixels.data,w,h,{inversionAttempts:'dontInvert'})?.data??null;
}
function ScanCode({onCode,close}:{onCode:(value:string)=>void;close:()=>void}){
 const [hint,setHint]=useState('');
 const video=useRef<HTMLVideoElement>(null),onCodeRef=useRef(onCode),[state,setState]=useState<'starting'|'scanning'|'unavailable'>('starting');
 useEffect(()=>{onCodeRef.current=onCode;},[onCode]);
 useEffect(()=>{
  let stream:MediaStream|undefined,frame=0,stopped=false,last=0,rejected='',started=0,opening:number|undefined;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  const stop=()=>{stopped=true;clearTimeout(opening);cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop());};
  const fail=()=>{if(stopped)return;stop();setState('unavailable');};
  const scan=(now:number)=>{const v=video.current;if(stopped||!v||!ctx)return;
   if(now-last>=160&&v.readyState>=2&&v.videoWidth){
    if(!started){clearTimeout(opening);started=now;}
    last=now;
    let result:string|null;
    try{result=decodeFrame(canvas,ctx,v,v.videoWidth,v.videoHeight);}catch{fail();return;}
    if(result&&result!==rejected){
     // A damaged or unrelated frame should not close the live camera.
     try{onCodeRef.current(result);stop();return;}
     catch(e){rejected=result;setHint(tr(e instanceof Error?e.message:'Codice di collegamento non valido.'));}
    }else if(!rejected&&now-started>5000){
     setHint(tr('Avvicina la fotocamera e tieni tutto il QR nel riquadro.'));
    }
   }
   frame=requestAnimationFrame(scan);
  };
  if(!navigator.mediaDevices?.getUserMedia||!ctx){setState('unavailable');return;}
  // Permission prompts and video.play() can remain pending indefinitely.
  opening=window.setTimeout(fail,20000);
  void navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false}).then(s=>{
   if(stopped){s.getTracks().forEach(t=>t.stop());return;}
   stream=s;if(video.current){video.current.srcObject=s;void video.current.play().then(()=>{if(!stopped){setState('scanning');frame=requestAnimationFrame(scan);}}).catch(fail);}
  }).catch(fail);
  return stop;
 },[]);
 return <div className="connection-camera">
 {state==='unavailable'?<ConnectionNotice tone="error"><strong>{tr('Fotocamera non disponibile')}</strong><p>{tr('Puoi aprire un’immagine del QR oppure usare il codice manualmente.')}</p></ConnectionNotice>:<div className="connection-camera-frame"><video ref={video} onLoadedMetadata={e=>centerPairingTarget(e.currentTarget)} playsInline muted autoPlay aria-label={tr('Scansiona QR')}/>{state==='scanning'?<span className="connection-camera-guide" aria-hidden="true"/>:<div className="connection-camera-loading"><RefreshCw size={22} className="spin"/><span>{tr('Apertura fotocamera…')}</span></div>}</div>}
 {state==='scanning'&&hint&&<ConnectionNotice>{hint}</ConnectionNotice>}
 <button type="button" className="button secondary connection-wide" onClick={close}>{state==='unavailable'?<CameraOff size={16}/>:<X size={16}/>} {tr('Chiudi fotocamera')}</button>
 </div>;
}
function ScanFallback({onCode,disabled}:{onCode:(value:string)=>void;disabled:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),input=useRef<HTMLInputElement>(null),live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 async function load(file:File){
  setError('');setBusy(true);let url:string|undefined;
  try{
   if(file.size>15*1024*1024||!/^image\/(png|jpeg|webp|gif|bmp)$/i.test(file.type))throw Error('invalid');
   url=URL.createObjectURL(file);const image=new Image();image.src=url;await image.decode();
   if(image.naturalWidth*image.naturalHeight>40_000_000)throw Error('invalid');
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
   const value=ctx?decodeFrame(canvas,ctx,image,image.naturalWidth,image.naturalHeight,2200):null;
   if(!value||!validCode(value))throw Error('invalid');
   if(live.current)onCode(value);
  }catch{if(live.current)setError(tr('QR Apply non trovato nell’immagine. Riprova con una foto nitida.'));}
  finally{if(url)URL.revokeObjectURL(url);if(live.current)setBusy(false);if(input.current)input.current.value='';}
 }
 return <div className="connection-image-fallback"><button type="button" className="button secondary connection-wide" disabled={busy||disabled} onClick={()=>input.current?.click()}>{busy?<RefreshCw size={16} className="spin"/>:<ImagePlus size={16}/>} {tr('Apri immagine QR')}</button><input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" aria-label={tr('Apri immagine QR')} disabled={busy||disabled} onChange={e=>{const f=e.currentTarget.files?.[0];if(f)void load(f);}}/>{error&&<ConnectionNotice tone="error">{error}</ConnectionNotice>}</div>;
}
type Mode='new'|'join'|null;
type RunGuard=()=>boolean;
const pairLabels=['Collega','Verifica','Sincronizza'];
export function DeviceSyncSettings({auto,registerLeave,notify}:{auto:AutoStatus|null;registerLeave?:(handler:(()=>Promise<boolean>)|null)=>void;notify?:(message:string,error?:boolean)=>void}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState<PeerStatus|null>(null),[mode,setMode]=useState<Mode>(null),[out,setOut]=useState(''),[input,setInput]=useState(''),[qr,setQr]=useState(''),[qrFailed,setQrFailed]=useState(false),[scan,setScan]=useState(false),[advanced,setAdvanced]=useState(false),[remote,setRemote]=useState(false),[turn,setTurn]=useState(''),[turnUser,setTurnUser]=useState(''),[turnPass,setTurnPass]=useState(''),[error,setError]=useState(''),[copied,setCopied]=useState(false),[textOpen,setTextOpen]=useState(false);
 const [quick,setQuick]=useState(false),cancelPair=useRef<(()=>void)|null>(null);
 const [remember,setRemember]=useState(false);
 const peer=useRef<DevicePeer|null>(null),operation=useRef(0),working=useRef(false),copyVersion=useRef(0);
 const ended=status?.phase==='done'||status?.phase==='error'||status?.phase==='conflict';
 useEffect(()=>{if(status?.phase!=='syncing')return;registerLeave?.(async()=>{notify?.(tr('Non chiudere Apply durante la sincronizzazione.'),true);return false;});const prevent=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',prevent);return()=>{registerLeave?.(null);window.removeEventListener('beforeunload',prevent);};},[status?.phase,registerLeave,notify]);
 useEffect(()=>()=>{operation.current++;copyVersion.current++;cancelPair.current?.();peer.current?.close();},[]);
 useEffect(()=>{let active=true;setQr('');setQrFailed(false);setCopied(false);setTextOpen(false);copyVersion.current++;if(out)void QRCode.toDataURL(out,{scale:6,margin:4,errorCorrectionLevel:out.startsWith('APPLY2:')?'Q':'L'}).then(data=>{if(active)setQr(data);}).catch(()=>{if(active){setQrFailed(true);setTextOpen(true);}});return()=>{active=false;};},[out]);
 const options=():IceOptions=>({remote,turnUrl:turn.trim()||undefined,turnUsername:turnUser.trim()||undefined,turnCredential:turnPass||undefined});
 const reset=()=>{cancelPair.current?.();cancelPair.current=null;setQuick(false);setRemember(false);operation.current++;copyVersion.current++;working.current=false;peer.current?.close();peer.current=null;setMode(null);setStatus(null);setOut('');setInput('');setError('');setScan(false);setBusy(false);setCopied(false);setTurnPass('');setTextOpen(false);};
 const run=async(fn:(current:RunGuard)=>Promise<void>)=>{if(working.current)return;working.current=true;const id=operation.current;const current=()=>operation.current===id;setBusy(true);setError('');try{await fn(current);}catch(e){if(current())setError(tr(e instanceof Error?e.message:'Sincronizzazione interrotta. Riprova.'));}finally{if(current()){working.current=false;setBusy(false);}}};
 const newPeer=(direct=false)=>{if(!supported())throw Error('Collegamento non supportato da questo browser.');peer.current?.close();const id=operation.current;let next:DevicePeer;next=new DevicePeer(direct?{}:options(),s=>{if(operation.current===id&&peer.current===next){if(s.phase==='error'||s.phase==='verify')cancelPair.current?.();setStatus(s);if(s.phase!=='waiting'){setOut('');setScan(false);setError('');setInput('');}}});peer.current=next;return next;};
 const quickPair=(invitation?:string)=>void run(async current=>{
  const host=invitation===undefined;
  setQuick(true);setRemember(true);setMode(host?'new':'join');setScan(false);
  setStatus({phase:'waiting'});
  const failed=(message:string)=>{
   if(!current())return;
   peer.current?.close();setOut('');setStatus({phase:'error',message});
  };
  try{
   const code=invitation??makeInvite();
   cancelPair.current=pairOnce(endpoint,code,host,newPeer(true),{
    ready(){if(current())setOut(code);},
    connecting(){if(current()){setOut('');setStatus({phase:'connecting'});}},
    failed
   });
  }catch(e){failed(e instanceof Error&&e.name==='Error'?e.message:'Sincronizzazione interrotta. Riprova.');}
 });
 const create=()=>run(async current=>{setMode('new');setStatus({phase:'waiting'});const next=newPeer();try{const code=await next.start();if(current()&&peer.current===next)setOut(code);}catch(e){next.close();if(current())setStatus(null);throw e;}});
 const join=(value:string)=>run(async current=>{setScan(false);setMode('join');setStatus({phase:'waiting'});const next=newPeer();try{const code=await next.accept(value.trim());if(current()&&peer.current===next){setOut(code);setInput('');}}catch(e){next.close();if(current())setStatus(null);throw e;}});
 const finish=(value:string)=>run(async current=>{setScan(false);if(!peer.current)throw Error('Codice di collegamento non valido.');await peer.current.finish(value.trim());if(current())setInput('');});
 const startScan=()=>{setMode('join');setError('');if(!supported()){setError(tr('Collegamento non supportato da questo browser.'));return;}setScan(true);};
 const copyCode=async()=>{const id=++copyVersion.current;try{if(!navigator.clipboard?.writeText)throw Error('clipboard');await navigator.clipboard.writeText(out);if(id===copyVersion.current)setCopied(true);}catch{if(id===copyVersion.current)setTextOpen(true);}};
 const manualInput=(accept:(value:string)=>void,label:string)=><details className="connection-technical"><summary>{tr('Usa un codice manualmente')}</summary><textarea className="connection-code" aria-label={tr('Codice di collegamento')} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={tr('Incolla il codice dell’altro dispositivo')} value={input} onChange={e=>setInput(e.target.value.replace(/\s/g,'').slice(0,50001))} rows={3} disabled={busy}/><button type="button" className="button secondary connection-wide" disabled={!input.trim()||busy} onClick={()=>accept(input)}>{tr(label)}</button></details>;
 const qrBlock=<div className="connection-qr-card">{qr?<img className="connection-qr-image" src={qr} onLoad={e=>centerPairingTarget(e.currentTarget)} alt={tr('QR di collegamento')}/>:qrFailed?<ConnectionNotice tone="error">{tr('Il codice è troppo lungo per il QR. Usa il codice testuale.')}</ConnectionNotice>:<div className="connection-qr-placeholder" role="status"><RefreshCw size={24} className="spin"/><span>{tr('Preparazione del QR…')}</span></div>}
 {mode==='new'&&<button className="button primary connection-wide" type="button" onClick={()=>{setError('');setScan(true);}} disabled={busy}><ScanLine size={17}/>{tr('Scansiona risposta')}</button>}
 <button type="button" className={'button secondary connection-copy-code'+(copied?' connection-copied':'')} onClick={()=>void copyCode()}>{copied?<Check size={16}/>:<Copy size={16}/>} {tr(copied?'Copiato':'Copia codice')}</button><details className="connection-technical connection-qr-fallback" open={textOpen} onToggle={e=>setTextOpen(e.currentTarget.open)}><summary>{tr('Mostra codice testuale')}</summary><textarea className="connection-code" readOnly value={out} rows={3} aria-label={tr('Codice generato')} onFocus={e=>e.currentTarget.select()}/></details></div>;
 const step=status?.phase==='verify'||status?.phase==='exchange'?1:status?.phase==='review'||status?.phase==='syncing'||status?.phase==='done'||status?.phase==='conflict'?2:0;
 const scanOptions=(accept:(value:string)=>void)=> <><div className="connection-scan-options">{scan?<ScanCode onCode={value=>{
  if(quick)parseInvite(value);
  else if(mode==='new')peer.current!.checkAnswer(value);
  else decodePairingCode(value,'offer');
  accept(value);
 }} close={()=>setScan(false)}/>:mode==='new'?null:<button className="button primary connection-wide" type="button" onClick={()=>{setError('');setScan(true);}} disabled={busy}><ScanLine size={17}/>{tr('Apri fotocamera')}</button>}<ScanFallback disabled={busy} onCode={accept}/></div>{!quick&&manualInput(accept,mode==='join'?'Genera risposta':'Completa collegamento')}</>;
 useEffect(()=>{
  if(status?.phase!=='done'||!remember||!peer.current)return;
  const current=peer.current;
  void current.remembered().then(async link=>{
   if(peer.current!==current)return;
   if(!link){setError(tr('Per ricordare il collegamento, attiva la sincronizzazione automatica su entrambi i dispositivi.'));return;}
   await savePair(link);
   if(peer.current===current)reset();
  }).catch(()=>setError(tr('Collegamento non salvato. Ripeti la procedura.')));
 },[status?.phase,remember]);
 const manual=<><div className="connection-explanation"><span className="connection-mini-icon"><LockKeyhole size={17}/></span><p>{tr('Apri Apply su entrambi i dispositivi. Il collegamento è diretto, senza un server centrale.')}</p></div>
 <div className="connection-device-grid"><button type="button" className="connection-device-choice" aria-label={tr('Mostra QR')} onClick={create} disabled={busy}><span className="connection-device-icon"><QrCode size={25}/></span><strong>{tr('Mostra QR')}</strong><span>{tr('Genera un invito su questo dispositivo.')}</span><ChevronRight size={17} className="connection-device-chevron"/></button><button type="button" className="connection-device-choice" aria-label={tr('Scansiona QR')} onClick={startScan} disabled={busy}><span className="connection-device-icon"><ScanLine size={25}/></span><strong>{tr('Scansiona QR')}</strong><span>{tr('Apri la fotocamera e inquadra l’altro dispositivo.')}</span><ChevronRight size={17} className="connection-device-chevron"/></button></div>
 <p className="connection-caption connection-wifi-hint">{tr('Consigliato: entrambi sulla stessa rete Wi-Fi. Puoi iniziare da qualsiasi dispositivo.')}</p>
 <details className="connection-technical connection-network-settings" open={advanced} onToggle={e=>setAdvanced(e.currentTarget.open)}><summary>{tr('Impostazioni di rete facoltative')}</summary><p>{tr('Per iniziare, usa preferibilmente la stessa rete Wi-Fi. Non verrà inviato nulla finché non confermi entrambi i dispositivi.')}</p><label className="device-check connection-network-toggle"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/><span>{tr('Prova il collegamento da reti diverse (STUN Google).')}</span></label><p>{tr('Su alcune reti mobili serve un relay TURN. Non è incluso un servizio relay.')}</p><p>{tr('La sincronizzazione trasferisce anche i documenti: su rete mobile usa dati, solo quando la avvii.')}</p><div className="connection-network-fields"><label className="connection-field"><span>{tr('Indirizzo relay')}</span><input placeholder="turns:relay.example:5349" value={turn} onChange={e=>setTurn(e.target.value)}/></label><label className="connection-field"><span>{tr('Nome utente relay')}</span><input value={turnUser} onChange={e=>setTurnUser(e.target.value)}/></label><label className="connection-field"><span>{tr('Password relay')}</span><input type="password" autoComplete="off" value={turnPass} onChange={e=>setTurnPass(e.target.value)}/></label></div></details></>;
 const [configure,setConfigure]=useState(false);
 const allowCancel=status?.phase!=='syncing';
 return <section className="surface settings-panel connection-panel"><div className="settings-title-row"><span className="profile-section-icon"><Link2 size={24}/></span><div><h2>{tr('Sincronizza dispositivi')}</h2></div></div>
 {!mobileEdition&&!mode&&!auto&&!pairingEnabled&&configure?<CloudSetup close={()=>setConfigure(false)}/>:<>
 {!mode&&auto&&<LinkedDevice status={auto}/>}
 {!mobileEdition&&!mode&&!auto&&<PhoneSetup configure={()=>setConfigure(true)} automatic={pairingEnabled} begin={()=>pairingEnabled?quickPair():create()}/>}
 {!mode&&!auto&&(pairingEnabled?<><div className="connection-explanation"><span className="connection-mini-icon"><LockKeyhole size={17}/></span><p>{tr('Per iniziare, apri Apply su computer e telefono. Collegali alla stessa rete Wi-Fi con Internet.')}</p></div>
 <div className="connection-device-grid">
  <button type="button" className="connection-device-choice" aria-label={tr('Mostra il QR')} onClick={()=>quickPair()} disabled={busy}><span className="connection-device-icon"><QrCode size={25}/></span><strong>{tr('Mostra il QR')}</strong><span>{tr('Sul computer')}</span><ChevronRight size={17} className="connection-device-chevron"/></button>
  <button type="button" className="connection-device-choice" aria-label={tr('Scansiona il QR')} onClick={()=>{setQuick(true);startScan();}} disabled={busy}><span className="connection-device-icon"><ScanLine size={25}/></span><strong>{tr('Scansiona il QR')}</strong><span>{tr('Sul telefono')}</span><ChevronRight size={17} className="connection-device-chevron"/></button>
 </div>
 <p className="connection-caption">{tr('Il primo scambio avviene direttamente. Dopo la conferma, Cloudflare conserva una copia cifrata e vede gli indirizzi IP.')}</p>
 <details className="connection-technical"><summary>{tr('Collegamento manuale con due QR')}</summary>{manual}</details></>:manual)}
 </>}
 {mode&&<div className="connection-detail connection-pairing-workflow">
 <ConnectionProgress labels={pairLabels} step={step} complete={status?.phase==='done'}/>
 {mode==='join'&&!out&&!ended&&!busy&&(!status||!quick&&status.phase==='waiting')&&supported()&&<><div className="connection-step"><span className="connection-mini-icon"><ScanLine size={18}/></span><div><strong>{tr('Inquadra il QR dell’altro dispositivo')}</strong><p>{tr('Il codice verrà letto automaticamente.')}</p></div></div>{scanOptions(quick?quickPair:join)}</>}
 {quick&&status?.phase==='waiting'&&(out?<div className="connection-qr-card">
  <strong>{tr('Sul telefono apri Connessioni e premi «Scansiona il QR». Inquadra questo codice entro 3 minuti.')}</strong>
  {qr?<img className="connection-qr-image" src={qr} onLoad={e=>centerPairingTarget(e.currentTarget)} alt={tr('QR di collegamento')}/>:qrFailed?<ConnectionNotice tone="error">{tr('Sincronizzazione interrotta. Riprova.')}</ConnectionNotice>:<ConnectionNotice tone="loading">{tr('Preparazione del QR…')}</ConnectionNotice>}
 </div>:<ConnectionNotice tone="loading">{mode==='new'?tr('Preparazione del QR…'):tr('Connessione in corso…')}</ConnectionNotice>)}
 {!quick&&mode==='new'&&!out&&busy&&status?.phase==='waiting'&&<ConnectionNotice tone="loading">{tr('Preparazione del QR…')}</ConnectionNotice>}
 {!quick&&mode==='join'&&busy&&status?.phase==='waiting'&&<ConnectionNotice tone="loading">{tr('Preparazione del QR di risposta…')}</ConnectionNotice>}
 {!quick&&out&&status?.phase==='waiting'&&<>
  <div className="connection-step"><span className="connection-mini-icon"><QrCode size={18}/></span><div>
   {mode==='new'?<>
    <strong>{scan?tr('Inquadra il QR di risposta'):tr('Mostra questo QR all’altro dispositivo')}</strong>
    <p>{scan?tr('Inquadra il nuovo QR comparso sul secondo dispositivo.'):tr('Sul secondo dispositivo premi Scansiona QR. Quando compare un nuovo QR, premi qui Scansiona risposta entro 3 minuti.')}</p>
   </>:<>
    <strong>{tr('Invito letto. Ecco il QR di risposta.')}</strong>
    <p>{tr('Sul primo dispositivo premi Scansiona risposta e inquadra questo QR. I due codici lunghi sono diversi.')}</p>
   </>}
  </div></div>
  {!scan&&qrBlock}
  {mode==='new'&&scanOptions(finish)}
 </>}
 {status?.phase==='connecting'&&<ConnectionNotice tone="loading">{quick?tr('Connessione in corso…'):tr('Risposta letta. Connessione in corso…')}</ConnectionNotice>}
 {status?.phase==='verify'&&<><div className="connection-step"><span className="connection-mini-icon"><LockKeyhole size={18}/></span><div><strong>{tr('Il codice è uguale sui due schermi?')}</strong><p>{tr('Se è identico, premi «Conferma collegamento» su entrambi. Altrimenti annulla.')}</p></div></div><div className="device-verification">{status.verification}</div><button className="button primary connection-wide" type="button" disabled={busy} onClick={()=>void run(async()=>peer.current!.approve())}><Check size={17}/>{tr('Conferma collegamento')}</button></>}
 {status?.phase==='exchange'&&<ConnectionNotice tone="loading"><strong>{tr('Confronto dei dati in corso…')}</strong><p>{tr('Conferma anche sull’altro dispositivo e lascia aperto Apply su entrambi.')}</p></ConnectionNotice>}
 {status?.phase==='review'&&<><div className="connection-step"><span className="connection-mini-icon"><FileText size={18}/></span><div><strong>{tr('Anteprima sincronizzazione')}</strong><p>{quick?tr('Premi «Sincronizza e ricorda» su entrambi. Dalla prossima volta potrai usarli anche in momenti diversi.'):tr('Conferma su entrambi i dispositivi per applicare le modifiche.')}</p></div></div><ConnectionCounts positions={status.positions??0} documents={status.documents??0}/>
 {quick?<><p className="connection-caption">{tr('Cloudflare conserva una copia cifrata per 30 giorni dall’ultimo invio. Solo i dispositivi collegati possono leggerla.')}</p><p className="connection-caption">{tr('Dalle prossime aperture, modifiche ed eliminazioni si sincronizzeranno automaticamente, documenti inclusi. Usa solo dispositivi personali.')}</p></>:pairingEnabled&&<><label className="device-check connection-network-toggle"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/><span>{tr('Sincronizza automaticamente alle prossime aperture')}</span></label>
 <p className="connection-caption">{tr('Seleziona su entrambi. Le modifiche e le eliminazioni, inclusi i documenti, si sincronizzeranno senza chiedere conferma. Solo per dispositivi personali.')}</p>
 <p className="connection-caption">{tr('Il servizio di collegamento vede gli indirizzi IP e inoltra messaggi cifrati. I dati passano direttamente tra i dispositivi.')}</p></>}
 <button className="button primary connection-wide" type="button" disabled={busy} onClick={()=>void run(async()=>peer.current!.confirm(remember,quick))}><RefreshCw size={17}/>{quick?tr('Sincronizza e ricorda'):tr('Sincronizza')}</button></>}
 {status?.phase==='syncing'&&<ConnectionNotice tone="loading"><strong>{tr('Attendi la conferma di entrambi i dispositivi…')}</strong><p>{tr('Non chiudere Apply durante la sincronizzazione.')}</p></ConnectionNotice>}
 {status?.phase==='conflict'&&<ConnectionNotice tone="error"><strong>{tr('Modifiche incompatibili rilevate')}</strong><p>{tr('Nessun dato è stato sovrascritto. Verifica le modifiche e riprova.')}</p>{!!status.conflicts?.length&&<p>{tr('Conflitti: {0}',status.conflicts.length)}</p>}</ConnectionNotice>}
 {status?.phase==='done'&&<><ConnectionNotice tone="success"><strong>{tr('Sincronizzazione completata')}</strong><p>{tr('Ricarica Apply per vedere le modifiche.')}</p></ConnectionNotice><button type="button" className="button primary connection-wide" onClick={()=>window.location.reload()}>{tr('Ricarica Apply')}</button></>}
 {status?.phase==='error'&&<ConnectionNotice tone="error"><strong>{tr(status.message??'Sincronizzazione interrotta. Riprova.')}</strong>{quick&&status.interrupted&&<p>{tr('Premi «Nuovo collegamento» e crea un nuovo QR. Tieni Apply aperto su entrambi fino alla conferma finale.')}</p>}</ConnectionNotice>}{error&&<ConnectionNotice tone="error">{error}</ConnectionNotice>}
 {busy&&mode!=='new'&&status?.phase!=='waiting'&&<ConnectionNotice tone="loading">{tr('Attendi…')}</ConnectionNotice>}
 {allowCancel&&<button type="button" className="button secondary connection-wide" onClick={reset}>{ended?<RefreshCw size={15}/>:<X size={15}/>} {tr(ended?'Nuovo collegamento':'Annulla collegamento')}</button>}
 </div>}
 </section>;
}
