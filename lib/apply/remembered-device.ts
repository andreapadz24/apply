import type {SyncFingerprint} from './device-sync';
// Only the explicitly approved WebRTC channel carries the enrollment grant.
// Store the imported key separately from archives, exports and user preferences.
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const encoder=new TextEncoder();
export type Grant={room:string;secret:string};
export type Checkpoint={rev:number;id:string;acks:Record<string,string>;base:SyncFingerprint;pending?:{id:string;base:SyncFingerprint}};
export type Link={room:string;key:CryptoKey;localId:string;peerId:string;initiator:boolean;requested?:boolean;cloud?:string;checkpoint?:Checkpoint};

export function makeGrant():Grant{
 const secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
 return {room:crypto.randomUUID(),secret};
}

export async function acceptGrant(grant:Grant,localId:string,peerId:string,initiator:boolean):Promise<Link>{
 if(!uuid.test(localId)||!uuid.test(peerId)||localId===peerId||!uuid.test(grant?.room)||
    typeof grant.secret!=='string'||!/^[a-zA-Z0-9+/]{43}=$/.test(grant.secret))throw Error('Invalid link');
 return {room:grant.room,key:await importSignalKey(grant.secret),localId,peerId,initiator};
}

export async function importSignalKey(secret:string){
 const bytes=Uint8Array.from(atob(secret),c=>c.charCodeAt(0));
 return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
}

function context(link:Link,session:string,sending:boolean){
 const {room,localId,peerId}=link;
 return encoder.encode(JSON.stringify(['apply-link-v1',room,session,...(sending?[localId,peerId]:[peerId,localId])]));
}
export async function seal(link:Link,session:string,message:string){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(link,session,true)},link.key,encoder.encode(message));
 const packet=new Uint8Array(12+ciphertext.byteLength);
 packet.set(iv);packet.set(new Uint8Array(ciphertext),12);
 return packet.buffer;
}
export async function openSignal(link:Link,session:string,packet:ArrayBuffer){
 if(!(packet instanceof ArrayBuffer)||packet.byteLength<29||packet.byteLength>51000)throw Error('Invalid envelope');
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12),additionalData:context(link,session,false)},link.key,packet.slice(12));
 return new TextDecoder('utf-8',{fatal:true}).decode(plain);
}

// An existing enrollment must never follow an installer to a different cloud.
declare const __APPLY_PAIR_SERVICE__:string;
const trustDatabase='apply-trust-v1:'+(typeof __APPLY_PAIR_SERVICE__==='string'?__APPLY_PAIR_SERVICE__:'');
const storeName='devices';
export async function linkStorage(value?:Link|null,replaceRoom?:string):Promise<Link|null>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open(trustDatabase,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(storeName);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>resolve(request.result);
 });
 try{
  return await new Promise<Link|null>((resolve,reject)=>{
   const tx=db.transaction(storeName,value===undefined?'readonly':'readwrite');
   const store=tx.objectStore(storeName);
   if(replaceRoom&&value){
    const previous=store.get('active');
    previous.onsuccess=()=>{
     if(previous.result?.room!==replaceRoom||value.room!==replaceRoom||previous.result.cloud&&previous.result.cloud!==value.cloud){tx.abort();return;}
     store.put(value,'active');
    };
    tx.oncomplete=()=>resolve(value);
    tx.onabort=()=>reject(tx.error);
    return;
   }
   if(value===null)store.delete('active');
   else if(value!==undefined)store.add(value,'active');
   const read=store.get('active');
   tx.oncomplete=()=>resolve(read.result??null);
   tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close();}
}
