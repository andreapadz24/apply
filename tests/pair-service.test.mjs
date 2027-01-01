import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{PairRoom} from '../server/pair-service.mjs';

const origin='https://demo-user.github.io';
function request({path='/v1',site=origin,room=crypto.randomUUID(),side='first'}={}){
 return new Request('https://example.test'+path,{headers:{origin:site,upgrade:'websocket','Sec-WebSocket-Protocol':'apply-v1, '+room+', '+side}});
}
test('reject unrelated origins and malformed session IDs before creating a room',async()=>{
 for(const bad of [{site:'https://example.test'},{site:origin+'.example.test'},{site:'http://127.0.0.1.evil:43721'},{path:'/v1?data=invalid'},{room:'unknown'},{side:'third'}]){
  assert.equal((await worker.fetch(request(bad),{})).status,403);
 }
 const id=crypto.randomUUID();
 const env={APPLY_PAGES_ORIGIN:origin,ROOMS:{idFromName:s=>s,get:key=>({fetch:()=>key})}};
 for(const site of [origin,'http://127.0.0.1:43721'])assert.equal(await worker.fetch(request({room:id,site}),env),id);
});

test('only bounded binary messages reach the opposite socket and excess traffic is stopped',()=>{
 const out=[];
 const source={readyState:1,close(code){this.code=code;},deserializeAttachment(){return this.data;},serializeAttachment(data){this.data=data;}};
 const destination={readyState:1,send:data=>out.push(data)};
 const room=new PairRoom({getWebSockets:()=>[source,destination]});
 for(const bad of ['plain',new ArrayBuffer(16),new ArrayBuffer(51001)]){
  room.webSocketMessage(source,bad);assert.equal(source.code,1008);delete source.code;
 }
 assert.equal(out.length,0);
 for(let i=0;i<60;i++)room.webSocketMessage(source,new ArrayBuffer(100));
 assert.equal(source.code,1008);assert.ok(out.length>0&&out.length<60);
});
