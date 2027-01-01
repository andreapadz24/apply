import {useEffect,useState} from 'react';
import {Link2Off,RefreshCw} from 'lucide-react';
import {tr} from '../../lib/apply/i18n';
import {startCloud,revokeCopy} from '../../lib/apply/cloud-sync';
import {connectPair,type AutoStatus} from '../../lib/apply/auto-sync';
import {linkStorage,type Link} from '../../lib/apply/remembered-device';
import {syncMessage} from './sync-status';
import {ConnectionNotice} from './connection-elements';

declare const __APPLY_PAIR_SERVICE__:string;
export const endpoint=typeof __APPLY_PAIR_SERVICE__==='string'?__APPLY_PAIR_SERVICE__:'';
export const pairingEnabled=!!endpoint;
const event='apply-link-change';
export async function savePair(link:Link|null,replaceRoom?:string){
 await linkStorage(link,replaceRoom);
 window.dispatchEvent(new Event(event));
 if(typeof BroadcastChannel==='function'){
  const channel=new BroadcastChannel(event);channel.postMessage('refresh');channel.close();
 }
}

export function useAutoSync(){
 const [status,setStatus]=useState<AutoStatus|null>(null);
 useEffect(()=>{
  let token=0,cancel:(()=>void)|undefined,closed=false,retry=0;
  let previous:AutoStatus|null=null;
  const report=(value:AutoStatus|null)=>{
   if(previous===value&&value==='saved')return;
   previous=value;setStatus(value);
   if(value==='synced'||value==='saved')window.dispatchEvent(new Event('apply-synced'));
  };
  const disconnect=()=>{token++;cancel?.();cancel=undefined;clearTimeout(retry);};
  const refresh=async()=>{
   disconnect();
   if(closed)return;
   const epoch=token;
   const active=()=>!closed&&token===epoch;
   try{
    const link=await linkStorage();
    if(!active())return;
    if(!link){report(null);return;}
    if(!pairingEnabled||document.visibilityState==='hidden'||!navigator.onLine){report(link.cloud?'pending':'offline');return;}
    const run=async()=>{
     if(!active())return;
     if(link.cloud){
      await new Promise<void>(resolve=>{
       const stop=startCloud(endpoint,link,s=>{if(active())report(s);});
       cancel=()=>{stop();resolve();};
      });
      return;
     }
     const ws=new WebSocket(endpoint+'/v1',['apply-v1',link.room,link.initiator?'first':'second']);
     await new Promise<void>(resolve=>{
      let done=false;
      const stop=connectPair(link,ws,s=>{if(active())report(s);},cloud=>{
       if(active())void savePair({...link,requested:false,cloud},link.room).catch(()=>report('offline'));
      });
      const finish=()=>{if(done)return;done=true;stop();resolve();};
      cancel=finish;ws.onclose=finish;
     });
     if(active()){report('offline');retry=window.setTimeout(refresh,10000);}
    };
    if(navigator.locks){
     await navigator.locks.request(event,{ifAvailable:true},async lock=>{
      if(!active())return;
      if(lock)await run();
      else{report('other-tab');retry=window.setTimeout(refresh,8000);}
     });
    }else await run();
   }catch{if(active()&&previous!==null){report('offline');retry=window.setTimeout(refresh,15000);}}
  };
  const wake=()=>{if(!navigator.onLine||previous!=='syncing'&&previous!=='uploading'||document.visibilityState==='visible'&&!cancel)void refresh();};
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(event):null;
  if(channel)channel.onmessage=refresh;
  const events=['pageshow','online','offline'];
  for(const name of events)window.addEventListener(name,wake);
  window.addEventListener('pagehide',disconnect);
  window.addEventListener(event,refresh);
  document.addEventListener('visibilitychange',wake);
  void refresh();
  return ()=>{
   closed=true;disconnect();channel?.close();
   for(const name of events)window.removeEventListener(name,wake);
   window.removeEventListener('pagehide',disconnect);
   window.removeEventListener(event,refresh);
   document.removeEventListener('visibilitychange',wake);
  };
 },[]);
 return status;
}

export function LinkedDevice({status}:{status:AutoStatus}){
 const [confirm,setConfirm]=useState(false),[error,setError]=useState(false);
 const [link,setLink]=useState<Link|null>(null),[changing,setChanging]=useState(false);
 useEffect(()=>{let active=true;void linkStorage().then(value=>{if(active)setLink(value);}).catch(()=>setError(true));return()=>{active=false;};},[status]);
 const {title,detail}=syncMessage(status);
 const busy=changing||status==='syncing'||status==='uploading';
 return <div className="connection-detail">
  <ConnectionNotice tone={['synced','saved'].includes(status)?'success':['conflict','full','expired','pending'].includes(status)?'error':busy||status==='connecting'?'loading':'info'}>
   <strong>{title}</strong>
   <p>{detail}</p>
  </ConnectionNotice>
  {link&&!link.cloud&&!link.requested&&<>
   <p className="connection-caption">{tr('Puoi usare telefono e computer in momenti diversi. Attiva il cloud su entrambi una sola volta. Cloudflare conserva una copia cifrata con i documenti per 30 giorni dall’ultimo invio.')}</p>
   <button className="button primary connection-wide" disabled={busy} onClick={async()=>{
    setChanging(true);
    try{await savePair({...link,requested:true},link.room);setLink({...link,requested:true});}catch{setError(true);}finally{setChanging(false);}
   }}>{tr('Attiva sincronizzazione cloud')}</button>
  </>}
  {link?.cloud&&<p className="connection-caption">{tr('Cloudflare conserva la copia cifrata per 30 giorni dall’ultimo invio. Scollega con Internet per eliminarla.')}</p>}
  {['offline','conflict','waiting','pending','full'].includes(status)&&<button className="button secondary connection-wide" onClick={()=>window.dispatchEvent(new Event(event))}><RefreshCw size={16}/>{tr('Riprova')}</button>}
  {confirm&&<p>{link?.cloud?tr('Se scolleghi i dispositivi, la copia nel cloud verrà eliminata. I dati restano su entrambi. Per ricollegarli servirà un nuovo QR.'):tr('Per ricollegarli serviranno i QR. I dati restano su entrambi i dispositivi.')}</p>}
  <button className="button secondary connection-wide" disabled={busy} onClick={async()=>{
   if(!confirm){setConfirm(true);return;}
   setChanging(true);
   try{const current=await linkStorage();if(current?.cloud)await revokeCopy(endpoint,current);await savePair(null);}catch{setError(true);}finally{setChanging(false);}
  }}><Link2Off size={16}/>{confirm?tr('Conferma scollegamento'):tr('Scollega dispositivo')}</button>
  {confirm&&<button className="button secondary connection-wide" onClick={()=>setConfirm(false)}>{tr('Annulla')}</button>}
  {error&&<ConnectionNotice tone="error">{tr('Scollegamento non riuscito. Riprova.')}</ConnectionNotice>}
 </div>;
}
