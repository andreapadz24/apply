import type {DevicePeer} from './device-peer';
import {importSignalKey,makeGrant,openSignal,seal} from './remembered-device';

const lifetime=180000;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const expired='Invito scaduto o già usato. Crea un nuovo QR sul computer.';
const unavailable='Collegamento interrotto. Controlla Internet e crea un nuovo QR sul computer.';

export function makeInvite(){
 const {room,secret}=makeGrant();
 return ['APPLY2',room,Date.now()+lifetime,secret.slice(0,-1).replaceAll('+','-').replaceAll('/','_')].join(':');
}
export function parseInvite(code:string,now=Date.now()){
 const parts=code.split(':');
 const [version,room,time,key]=parts;
 if(parts.length!==4||version!=='APPLY2'||!uuid.test(room)||!/^\d{13}$/.test(time)||
    !/^[\w-]{42}[AEIMQUYcgkosw048]$/.test(key))throw Error('Codice di collegamento non valido.');
 const expires=Number(time);
 if(expires<=now||expires>now+lifetime)throw Error(expired);
 return {room,expires,secret:key.replaceAll('-','+').replaceAll('_','/')+'='};
}

type Callbacks={ready():void;connecting():void;failed(message:string):void};
// The QR secret is temporary. DevicePeer still requires fingerprint approval
// and mutual consent before exchanging a separate persistent enrollment grant.
export function pairOnce(endpoint:string,code:string,host:boolean,peer:Pick<DevicePeer,'start'|'accept'|'finish'>,
 callbacks:Callbacks,dial=(url:string,protocols:string[])=>new WebSocket(url,protocols)){
 const {room,expires,secret}=parseInvite(code);
 const socket=dial(endpoint+'/v1',['apply-v1',room,host?'first':'second']);
 socket.binaryType='arraybuffer';
 let closed=false,paired=false,challenge='',shown=false;
 const stop=()=>{
  if(closed)return;
  closed=true;
  clearTimeout(timer);
  socket.close();
 };
 const fail=(message=unavailable)=>{if(!closed){stop();callbacks.failed(message);}};
 const timer=setTimeout(()=>fail(expired),expires-Date.now());
 const active=()=>{
  if(Date.now()>=expires)fail(expired);
  return !closed;
 };
 const session=()=>`apply-quick-v1:${expires}:${challenge}`;
 async function receive(data:unknown){
  if(!active())return;
  if(data==='alone'){
   if(!host||paired||shown)return fail(expired);
   shown=true;
   callbacks.ready();
   return;
  }
  const key=await importSignalKey(secret);
  const link={key,room,initiator:host,localId:host?'host':'phone',peerId:host?'phone':'host'};
  if(!active())return;
  if(data==='paired'&&!paired){
   paired=true;
   callbacks.connecting();
   if(!host){
    const nonce=crypto.randomUUID();
    const hello=await seal(link,session(),nonce);
    challenge=nonce;
    if(active())socket.send(hello);
   }
   return;
  }
  if(!paired||!(data instanceof ArrayBuffer))return fail();
  const signal=await openSignal(link,session(),data);
  if(!active())return;
  if(host&&!challenge){
   if(!uuid.test(signal))return fail();
   challenge=signal;
   const offer=await peer.start();
   if(!active())return;
   const packet=await seal(link,session(),offer);
   if(active())socket.send(packet);
  }else if(host){
   await peer.finish(signal);
   stop();
  }else{
   const answer=await peer.accept(signal,true);
   if(!active())return;
   const packet=await seal(link,session(),answer);
   if(active())socket.send(packet);
   stop();
  }
 }
 // Serialize frames, including a disconnect immediately following the answer.
 let pending=Promise.resolve();
 socket.onmessage=e=>{pending=pending.then(()=>receive(e.data)).catch(()=>fail());};
 socket.onclose=()=>{pending=pending.then(()=>fail());};
 socket.onerror=()=>fail();
 return stop;
}
