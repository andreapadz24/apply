import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const entry=fileURLToPath(new URL('../lib/apply/auto-sync.ts',import.meta.url));
const {outputFiles}=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});
const {connectPair}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('a forged handshake closes the session and prevents later frames starting WebRTC',async t=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const a=crypto.randomUUID(),b=crypto.randomUUID(),room=crypto.randomUUID();
 const link={key,room,localId:a,peerId:b,initiator:true};
 let started=0,stopped=0;
 const original=globalThis.RTCPeerConnection;
 globalThis.RTCPeerConnection=class{
   createDataChannel(){return {close(){}};}
   async createOffer(){started++;throw Error('End test');}
   close(){stopped++;}
 };
 t.after(()=>{globalThis.RTCPeerConnection=original;});
 const socket=()=>({send(data){this.out=data;},close(){this.closed=true;},readyState:1});
 const first=socket(),second=socket();
 const close1=connectPair(link,first,()=>{}),close2=connectPair({...link,localId:b,peerId:a,initiator:false},second,()=>{});
 t.after(()=>{close1();close2();});
 first.onmessage({data:'paired'});second.onmessage({data:'paired'});
 for(let i=0;i<50&&!second.out;i++)await new Promise(r=>setTimeout(r,5));
 assert.ok(second.out instanceof ArrayBuffer);
 const forged=second.out.slice(0);new Uint8Array(forged)[12]^=1;
 first.onmessage({data:forged});
 await new Promise(r=>setTimeout(r,40));
 assert.equal(started,0);assert.equal(first.closed,true);
 first.onmessage?.({data:second.out});
 await new Promise(r=>setTimeout(r,20));
 assert.equal(started,0);assert.equal(stopped,0);
});
