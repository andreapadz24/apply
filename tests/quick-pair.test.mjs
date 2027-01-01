import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const entry=fileURLToPath(new URL('../lib/apply/quick-pair.ts',import.meta.url));
const {outputFiles}=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});
const {makeInvite,parseInvite,pairOnce}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('short QR has a strict format and a three minute lifetime',()=>{
 const code=makeInvite();
 assert.ok(code.length<110);
 assert.throws(()=>parseInvite(code+'x'));
 assert.throws(()=>parseInvite('APPLY1:old'));
 const {expires}=parseInvite(code);
 assert.throws(()=>parseInvite(code,expires));
 assert.throws(()=>parseInvite(code,expires-181000));
});

function setup(t){
 const code=makeInvite(),events=[],sockets=[],packets=[],stops=[];
 const peer={
  async start(){events.push('offer');return 'private offer';},
  async accept(offer){events.push(offer);return 'private answer';},
  async finish(answer){events.push(answer);}
 };
 function connect(initiator,invite=code){
  const stop=pairOnce('wss://test.invalid',invite,initiator,peer,{
   ready(){events.push('ready');},connecting(){},failed(){events.push('failed');}
  },(url,protocols)=>{
   assert.equal(url,'wss://test.invalid/v1');
   assert.ok(!protocols.join().includes(code.split(':').at(-1)));
   const socket={closed:false,close(){this.closed=true;},send(data){
    packets.push(data);
    sockets[initiator?1:0].onmessage({data});
   }};
   sockets.push(socket);return socket;
  });
  stops.push(stop);t.after(stop);
  return sockets.at(-1);
 }
 const host=connect(true);
 host.onmessage({data:'alone'});
 const join=invite=>{
  const phone=connect(false,invite);
  host.onmessage({data:'paired'});phone.onmessage({data:'paired'});
  return phone;
 };
 return {events,packets,host,code,join,connect,cancel:stops[0]};
}
async function until(done){
 for(let i=0;i<200&&!done();i++)await new Promise(r=>setTimeout(r,5));
 assert.ok(done());
}
test('one scan returns the answer automatically, with no plaintext, approval or replay',async t=>{
 const {events,packets,host,join}=setup(t);
 const phone=join();
 await until(()=>host.closed&&phone.closed);
 host.onmessage({data:packets.at(-1)});
 phone.onmessage({data:packets[1]});
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(events,['ready','offer','private offer','private answer']);
 assert.equal(packets.length,3);
 assert.ok(packets.every(p=>p instanceof ArrayBuffer&&!Buffer.from(p).includes('private')));
});
test('a different secret cannot initiate WebRTC',async t=>{
 const {events,code,join}=setup(t);
 join(code.slice(0,code.lastIndexOf(':')+1)+makeInvite().split(':').at(-1));
 await until(()=>events.includes('failed'));
 assert.ok(!events.includes('offer'));
});
test('a stale QR with no waiting computer fails immediately',async t=>{
 const {events,connect}=setup(t);
 const phone=connect(false);
 phone.onmessage({data:'alone'});
 await until(()=>phone.closed);
 assert.ok(events.includes('failed'));
});

test('cancel discards queued and subsequent events',async t=>{
 const {cancel,events,host}=setup(t);
 cancel();
 host.onmessage({data:'paired'});
 host.onclose();
 await new Promise(r=>setImmediate(r));
 assert.ok(host.closed);
 assert.deepEqual(events,[]);
});
