import {api} from './client';
import {mergeDeviceArchives,snapshotFingerprint,type DeviceArchive,type SyncFingerprint} from './device-sync';
import {linkStorage,type Link,type Checkpoint} from './remembered-device';
import type {AutoStatus} from './auto-sync';

type Copy={archive:DeviceArchive;acks:Record<string,string>};
type Snapshot={deviceId:string;generation:number;archive:DeviceArchive;baseline:SyncFingerprint|null};
type Head={rev:number;parts:number;id:string};
const chunk=1048576,limit=72*chunk;
const encoder=new TextEncoder();
const context=(link:Link,rev:number,id:string)=>encoder.encode(JSON.stringify(['apply-copy-v1',link.room,rev,id]));
const conflict=()=>{throw Error('conflict');};
const retry=()=>{throw Error('retry');};
const ordered=(fp:SyncFingerprint)=>JSON.stringify(Object.keys(fp).sort().map(t=>[t,Object.entries(fp[t]).sort(([a],[b])=>a<b?-1:a>b?1:0)]));

export async function encryptCopy(link:Link,rev:number,id:string,copy:Copy){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const plain=encoder.encode(JSON.stringify(copy));
 if(plain.length+28>limit)throw Error('full');
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(link,rev,id)},link.key,plain);
 const bytes=new Uint8Array(12+cipher.byteLength);
 bytes.set(iv);bytes.set(new Uint8Array(cipher),12);
 return bytes.buffer;
}
export async function decryptCopy(link:Link,rev:number,id:string,bytes:ArrayBuffer):Promise<Copy>{
 if(bytes.byteLength<29||bytes.byteLength>limit)return conflict();
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:context(link,rev,id)},link.key,bytes.slice(12));
 const copy=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));
 if(copy?.archive?.format!==1||!copy.acks)return conflict();
 return copy;
}

export async function combine(local:DeviceArchive,remote:DeviceArchive|null,base:SyncFingerprint|null){
 if(!base)return conflict();
 const archive=remote?(await mergeDeviceArchives(local,remote,base)).archive:local;
 if(!archive)return conflict();
 const fingerprint=await snapshotFingerprint(archive);
 const same=async(other:DeviceArchive)=>ordered(fingerprint)===ordered(await snapshotFingerprint(other));
 return {archive,base:fingerprint,apply:!!remote&&!await same(local),upload:!remote||!await same(remote)};
}

async function request(endpoint:string,link:Link,signal:AbortSignal,method='GET',path='',headers:Record<string,string>={},body?:ArrayBuffer){
 if(!link.cloud||!endpoint)throw Error('offline');
 const response=await fetch(endpoint.replace(/^ws/,'http')+'/v2'+path,{
  method,headers:{Authorization:'Bearer '+link.cloud,...headers},body,signal,
  credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'
 });
 if(response.status===410)throw Error('expired');
 if(response.status===409)return retry();
 if(response.status===413||response.status===507)throw Error('full');
 if(!response.ok)throw Error('offline');
 return response;
}
export async function revokeCopy(endpoint:string,link:Link){
 try{await request(endpoint,link,AbortSignal.timeout(15000),'DELETE');}
 catch(e){if(!(e instanceof Error&&e.message==='expired'))throw e;}
}

async function download(endpoint:string,link:Link,head:Head,signal:AbortSignal){
 const bytes=new Uint8Array(head.parts*chunk);
 let size=0;
 for(let i=0;i<head.parts;i++){
  const result=await request(endpoint,link,signal,'GET','/'+i,{'X-Revision':String(head.rev)});
  const part=await result.arrayBuffer();
  if(part.byteLength>chunk||i<head.parts-1&&part.byteLength!==chunk)return conflict();
  bytes.set(new Uint8Array(part),size);size+=part.byteLength;
 }
 try{return await decryptCopy(link,head.rev,head.id,bytes.buffer.slice(0,size));}
 catch{return conflict();}
}

// Each local checkpoint describes the last common archive. A pending upload
// may have succeeded even if iOS suspended the tab before the final response.
// Encrypted per-device acknowledgments let us recover that exact merge base.
async function reconcile(endpoint:string,link:Link,head:Head,signal:AbortSignal){
 const current=async()=>{
  if(signal.aborted||(await linkStorage())?.cloud!==link.cloud)return retry();
 };
 const save=async(checkpoint:Checkpoint)=>{
  await current();
  const next={...link,checkpoint};
  await linkStorage(next,link.room);
  link.checkpoint=checkpoint;
 };
 const snapshot=await api<Snapshot>('device-sync/snapshot?peer='+encodeURIComponent(link.peerId));
 if(snapshot.deviceId!==link.localId||!snapshot.baseline)return conflict();
 const prior=link.checkpoint;
 if(head.rev<(prior?.rev??0)||prior&&head.rev===prior.rev&&head.id!==prior.id)return conflict();
 const changed=head.rev!==(prior?.rev??0);
 const copy=changed?await download(endpoint,link,head,signal):null;
 const acks=copy?.acks??prior?.acks??{};
 const accepted=prior?.pending&&acks[link.localId]===prior.pending.id;
 const base=accepted?prior!.pending!.base:prior?.base??snapshot.baseline;
 const plan=await combine(snapshot.archive,copy?.archive??null,base);
 await current();
 if(signal.aborted)return retry();
 if(plan.apply){
  await api('device-sync/apply','POST',{archive:plan.archive,expectedGeneration:snapshot.generation,peer:link.peerId});
 }
 const checkpoint={rev:head.rev,id:head.id,base:plan.base,acks};
 if(plan.upload&&(!head.rev||changed||ordered(plan.base)!==ordered(base))){
  const id=crypto.randomUUID(),nextAcks={...acks,[link.localId]:id};
  const bytes=await encryptCopy(link,head.rev+1,id,{archive:plan.archive,acks:nextAcks});
  // Record the remote baseline first, so an interrupted upload is safe to retry.
  await save({...checkpoint,base:copy?await snapshotFingerprint(copy.archive):base,pending:{id,base:plan.base}});
  const parts=Math.ceil(bytes.byteLength/chunk);
  for(let i=0;i<parts;i++){
   await current();
   const response=await request(endpoint,link,signal,'PUT','/'+i,{
    'Content-Type':'application/octet-stream','X-Revision':String(head.rev),'X-Upload':id,'X-Parts':String(parts)
   },bytes.slice(i*chunk,(i+1)*chunk));
   if((await response.json()).rev!==head.rev+Number(i===parts-1))return retry();
  }
  await save({...checkpoint,id,rev:head.rev+1,acks:nextAcks});
 }else if(changed||prior?.pending)await save(checkpoint);
 if(plan.apply)return undefined;
 return snapshot.generation;
}

export function startCloud(endpoint:string,link:Link,report:(status:AutoStatus)=>void){
 let stopped=false,running=false,dirty=true,timer=0,lastCheck=0,generation:number|undefined;
 let active:AbortController|undefined;
 const status=(value:AutoStatus)=>{if(!stopped)report(value);};
 const schedule=(ms:number)=>{clearTimeout(timer);if(!stopped)timer=window.setTimeout(tick,ms);};
 const changed=()=>{dirty=true;status('uploading');if(!running)schedule(120);};
 async function tick(){
  if(stopped||running)return;
  running=true;dirty=false;
  let delay=2500;
  active=new AbortController();
  const timeout=window.setTimeout(()=>active?.abort(),180000);
  try{
   const identity=await api<{deviceId:string;generation:number}>('device-sync/identity');
   if(identity.deviceId!==link.localId)return conflict();
   if(generation===identity.generation&&Date.now()-lastCheck<12000){if(!dirty)status('saved');return;}
   if(generation!==identity.generation)status('uploading');
   const head:Head=await (await request(endpoint,link,active.signal)).json();
   if(!Number.isSafeInteger(head.rev)||head.rev<0||!Number.isInteger(head.parts)||head.parts>72||
      (head.rev===0?head.parts!==0||head.id!=='':head.parts<1||!/^[a-f0-9-]{36}$/.test(head.id)))return conflict();
   if(generation!==identity.generation||link.checkpoint?.rev!==head.rev||link.checkpoint?.id!==head.id){
    status('uploading');
    generation=await reconcile(endpoint,link,head,active.signal);
    if(generation===undefined||generation!==(await api<{generation:number}>('device-sync/identity')).generation){
     delay=100;return;
    }
   }
   lastCheck=Date.now();
   if(!dirty)status('saved');
  }catch(e){
   const reason=e instanceof Error?e.message:'';
   generation=undefined;
   if(reason==='conflict'||reason==='expired'||reason==='full'){status(reason);delay=-1;}
   else if(reason==='retry'){delay=600;status('uploading');}
   else{status('pending');delay=10000;}
  }finally{
   clearTimeout(timeout);running=false;
   if(delay>=0)schedule(dirty?100:delay);
   else window.removeEventListener('apply-local-change',changed);
  }
 }
 window.addEventListener('apply-local-change',changed);
 status('uploading');void tick();
 return ()=>{stopped=true;clearTimeout(timer);active?.abort();window.removeEventListener('apply-local-change',changed);};
}
