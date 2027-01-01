import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker,{PairRoom} from '../server/pair-service.mjs';

const origin='https://demo-user.github.io';
const token=()=>crypto.randomUUID().replaceAll('-','').repeat(2);
function setup(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 let alarm;
 const storage={sql:{exec(sql,...params){
  return db.prepare(sql).all(...params.map(p=>p instanceof ArrayBuffer?new Uint8Array(p):p));
 }},transactionSync:fn=>fn(),setAlarm:async when=>{alarm=when;},getAlarm:async()=>alarm};
 const room=new PairRoom({storage});
 const env={APPLY_PAGES_ORIGIN:origin,ROOMS:{idFromName:s=>s,get:()=>room}};
 const key=token();
 const request=(method='GET',suffix='',headers={},body)=>worker.fetch(new Request('https://example.test/v2'+suffix,{
  method,headers:{origin,authorization:'Bearer '+key,...headers},body
 }),env);
 const put=(revision,id=crypto.randomUUID(),index=0,parts=1,data=new Uint8Array(50))=>request('PUT','/'+index,{
  'X-Revision':String(revision),'X-Upload':id,'X-Parts':String(parts),'content-type':'application/octet-stream'
 },data);
 return {request,put,room};
}
test('cloud service rejects untrusted origins, missing capability, malformed and oversized writes',async t=>{
 const {request,put}=setup(t);
 assert.equal((await request('OPTIONS')).status,204);
 for(const headers of [{origin:'https://example.com'},{authorization:''}])assert.equal((await request('GET','',headers)).status,403);
 assert.equal((await request('GET','?token=bad')).status,403);
 assert.equal((await put(0,'wrong')).status,400);
 assert.equal((await put(0,crypto.randomUUID(),0,1,new Uint8Array(1048577))).status,413);
 assert.equal((await request()).headers.get('Access-Control-Allow-Origin'),origin);
});
test('only complete writes advance a revision, stale writers cannot overwrite or read another pair',async t=>{
 const {request,put}=setup(t);
 const data=new Uint8Array(50).fill(8);
 assert.equal((await put(0,crypto.randomUUID(),0,1,data)).status,200);
 assert.equal((await put(0)).status,409);
 const id=crypto.randomUUID();
 assert.equal((await put(1,id,0,2,new Uint8Array(1048576))).status,200);
 assert.equal((await (await request()).json()).rev,1);
 assert.deepEqual(new Uint8Array(await (await request('GET','/0',{'X-Revision':'1'})).arrayBuffer()),data);
 assert.equal((await (await request('GET','',{authorization:'Bearer '+token()})).json()).rev,0);
 assert.equal((await put(1,crypto.randomUUID(),1,2)).status,409);
 assert.equal((await put(1,id,1,2)).status,200);
 assert.equal((await (await request()).json()).rev,2);
 assert.equal((await request('GET','/0',{'X-Revision':'1'})).status,409);
 assert.equal((await request('DELETE')).status,200);
 assert.equal((await request()).status,410);
 assert.equal((await put(0)).status,410);
});
test('expired ciphertext cannot be fetched or revived by a stale peer',async t=>{
 const {request,put,room}=setup(t);
 await put(0);
 t.mock.method(Date,'now',()=>new Date().getTime()+31*86400000);
 assert.equal((await request()).status,410);
 await room.alarm();
 assert.equal((await put(1)).status,410);
});
