import {api} from './client';
import {DevicePeer,type PeerStatus} from './device-peer';
import {openSignal,seal,type Link} from './remembered-device';

export type AutoStatus='waiting'|'connecting'|'syncing'|'synced'|'conflict'|'offline'|'other-tab'|'saved'|'uploading'|'pending'|'expired'|'full'|'consent';
type Report=(status:AutoStatus)=>void;

// The rendezvous socket only carries challenges, connection descriptions and
// change notifications. DevicePeer transfers the archive on the direct channel.
export function connectPair(link:Link,socket:WebSocket,report:Report,upgrade?:(token:string)=>void){
 let closed=false,peer:DevicePeer|undefined,challenge='',session='',confirmed=false;
 let sent=0,received=0,generation:number|undefined,checking=false;
 let timer:ReturnType<typeof setTimeout>|undefined;
 let incoming=Promise.resolve(),outgoing=Promise.resolve();
 let status:AutoStatus='waiting';
 const update=(next:AutoStatus)=>{if(!closed){status=next;report(link.requested&&['waiting','synced'].includes(next)?'consent':next);}};
 const reset=()=>{
  clearTimeout(timer);peer?.close();peer=undefined;challenge=session='';confirmed=false;
  generation=undefined;sent=received=0;
 };
 const stop=()=>{if(closed)return;closed=true;reset();clearInterval(poll);clearInterval(ping);socket.close();};
 const fail=()=>{update('offline');stop();};
 const arm=()=>{clearTimeout(timer);timer=setTimeout(fail,45000);};
 const send=(text:string,hello=false)=>{
  const epoch=challenge;
  const bound=hello?'intro':session;
  const payload=hello?text:JSON.stringify([++sent,text]);
  outgoing=outgoing.then(async()=>{
   const packet=await seal(link,bound,payload);
   if(!closed&&challenge===epoch)socket.send(packet);
  }).catch(fail);
  return outgoing;
 };
 function onPeer(current:DevicePeer,event:PeerStatus){
  if(closed||peer!==current)return;
  switch(event.phase){
   case 'error':fail();break;
   case 'conflict':clearTimeout(timer);update('conflict');break;
   case 'exchange':case 'syncing':clearTimeout(timer);update('syncing');break;
   case 'done':
    if(current.cloudAccess&&upgrade){clearTimeout(timer);upgrade(current.cloudAccess);return;}
    generation=current.syncedGeneration;
    clearTimeout(timer);update('synced');break;
  }
 }
 async function start(offer?:string){
  if(closed||!confirmed||status==='conflict'||status==='syncing')return;
  peer?.close();update('connecting');arm();
  const current=new DevicePeer({},event=>onPeer(current,event),link);
  peer=current;
  const description=offer?await current.accept(offer):await current.start();
  if(!closed&&peer===current)await send(description);
 }
 async function receive(data:unknown){
  if(closed)return;
  if(status==='conflict')return;
  if(data==='alone'){reset();update('waiting');return;}
  if(data==='paired'){
   reset();challenge=crypto.randomUUID();update('connecting');arm();
   await send(challenge,true);return;
  }
  if(!challenge||!(data instanceof ArrayBuffer))throw Error('Missing challenge');
  const message=await openSignal(link,session||'intro',data);
  if(closed)return;
  if(!session){
   if(!/^[a-f0-9-]{36}$/.test(message))throw Error('Invalid challenge');
   session=link.initiator?challenge+message:message+challenge;
   await send('join');return;
  }
  const [sequence,value]=JSON.parse(message);
  if(sequence!==++received||typeof value!=='string')throw Error('Invalid sequence');
  if(!confirmed){
   if(value!=='join')throw Error('Invalid handshake');
   confirmed=true;
   if(link.initiator)await start();
   return;
  }
  if(value==='changed'&&link.initiator){
   if(status==='synced')await start();
  }else if(!link.initiator&&value.startsWith('APPLY1:'))await start(value);
  else if(link.initiator&&peer&&status==='connecting')await peer.finish(value);
  else throw Error('Unexpected signal');
 }
 // Only poll the small local generation counter while a peer is present.
 const poll=setInterval(async()=>{
  if(closed||checking||status!=='synced'||generation===undefined)return;
  checking=true;
  try{
   const current=await api<{generation:number;deviceId:string}>('device-sync/identity');
   if(current.deviceId!==link.localId)throw Error('Archive changed');
   if(closed||status!=='synced'||current.generation===generation)return;
   if(link.initiator)await start();
   else{update('connecting');arm();await send('changed');}
  }catch{fail();}finally{checking=false;}
 },6000);
 let awaiting=false;
 const ping=setInterval(()=>{
  if(awaiting||socket.readyState!==1){fail();return;}
  awaiting=true;socket.send('ping');
 },30000);
 socket.binaryType='arraybuffer';
 socket.onmessage=event=>{
  if(event.data==='pong'){awaiting=false;return;}
  incoming=incoming.then(()=>receive(event.data)).catch(fail);
 };
 socket.onerror=fail;
 update('waiting');
 return stop;
}
