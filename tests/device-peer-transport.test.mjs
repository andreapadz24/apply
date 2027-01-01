import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';

// Only the browser's network transport and clock are substituted. Exercise
// the production peer's event handlers and public notifications unchanged.
const bundled=await build({entryPoints:[fileURLToPath(new URL('../lib/apply/device-peer.ts',import.meta.url))],bundle:true,format:'esm',platform:'node',write:false});
const {DevicePeer}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'));
function fixture(t){
  const originalRTC=globalThis.RTCPeerConnection,originalWindow=globalThis.window;
  let pc;
  class FakeRTC{
    constructor(){pc=this;this.connectionState='new';}
    change(state){this.connectionState=state;this.onconnectionstatechange?.();}
    close(){this.change('closed');}
  }
  globalThis.RTCPeerConnection=FakeRTC;
  globalThis.window={setTimeout:(...args)=>setTimeout(...args)};
  t.mock.timers.enable({apis:['setTimeout']});
  const states=[],peer=new DevicePeer({},s=>states.push(s));
  t.after(()=>{peer.close();globalThis.RTCPeerConnection=originalRTC;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;});
  return {pc,peer,states};
}

test('a short mobile network handoff can recover without cancelling the pairing',t=>{
  const {pc,states}=fixture(t);
  pc.change('connected');pc.change('disconnected');
  t.mock.timers.tick(5000);
  assert.equal(states.some(s=>s.phase==='error'),false);
  pc.change('connected');t.mock.timers.tick(60000);
  assert.equal(states.some(s=>s.phase==='error'),false);
});

test('a prolonged network disconnection reports failure instead of leaving sync waiting forever',t=>{
  const {pc,states}=fixture(t);
  pc.change('connected');pc.change('disconnected');
  t.mock.timers.tick(60000);
  assert.equal(states.at(-1)?.phase,'error');
  assert.match(states.at(-1)?.message,/interrotto/);
  assert.equal(states.at(-1)?.interrupted,true);
  assert.equal(states.at(-1)?.remoteFailed,false);
});

test('an unfinished incoming transfer times out rather than retaining a partial archive indefinitely',async t=>{
  const {pc,states}=fixture(t);
  const channel={close(){this.onclose?.();}};
  pc.ondatachannel({channel});
  channel.onmessage({data:'APPLY:4000'});
  await Promise.resolve();await Promise.resolve();
  t.mock.timers.tick(120000);
  assert.equal(states.at(-1)?.phase,'error');
  assert.match(states.at(-1)?.message,/interrotta|interrotto/);
});

test('malformed or corrupted QR payloads produce a localized validation error before RTC negotiation',async t=>{
  const {peer,states}=fixture(t);
  await assert.rejects(()=>peer.accept('APPLY1:not-valid-compressed-data'),/Codice di collegamento non valido/);
  assert.deepEqual(states,[]);
});

const sdp='v=0\r\na=candidate:fixture\r\n';
const legacyCode=(type,nonce=crypto.randomUUID(),body=sdp)=>'APPLY1:'+gzipSync(JSON.stringify({nonce,description:{type,sdp:body}})).toString('base64url');
function negotiation(pc){
  pc.iceGatheringState='complete';
  pc.createDataChannel=()=>pc.channel={readyState:'connecting',close(){}};
  pc.createOffer=async()=>({type:'offer',sdp});
  pc.createAnswer=async()=>({type:'answer',sdp});
  pc.setLocalDescription=async desc=>{pc.localDescription={...desc,toJSON:()=>desc};};
  pc.setRemoteDescription=async desc=>{pc.remoteDescription=desc;};
}

test('a beta.6 invitation works with wrapped text and without browser compression streams',async t=>{
  const {peer,pc}=fixture(t);negotiation(pc);
  const original=[globalThis.CompressionStream,globalThis.DecompressionStream];
  t.after(()=>{[globalThis.CompressionStream,globalThis.DecompressionStream]=original;});
  globalThis.CompressionStream=globalThis.DecompressionStream=undefined;
  const nonce=crypto.randomUUID();
  const reply=await peer.accept(legacyCode('offer',nonce).replace(/.{40}/g,'$&\r\n'));
  const signal=JSON.parse(gunzipSync(Buffer.from(reply.slice(7),'base64url')));
  assert.deepEqual(signal,{nonce,description:{type:'answer',sdp}});
});

test('wrong QR direction and stale answers are distinct and retryable',async t=>{
  const {peer,pc,states}=fixture(t);negotiation(pc);
  await assert.rejects(peer.accept(legacyCode('answer')),/invito/);
  const invite=await peer.start();
  await assert.rejects(peer.finish(invite),/risposta/);
  await assert.rejects(peer.finish(legacyCode('answer')),/altro invito/);
  assert.equal(pc.remoteDescription,undefined);
  const {nonce}=JSON.parse(gunzipSync(Buffer.from(invite.slice(7),'base64url')));
  await peer.finish(legacyCode('answer',nonce));
  assert.equal(pc.remoteDescription.type,'answer');
  t.mock.timers.tick(31000);
  assert.match(states.at(-1)?.message,/rete/);
});

test('a damaged or oversized invitation never reaches WebRTC',async t=>{
  const {peer,pc}=fixture(t);negotiation(pc);
  const bytes=Buffer.from(legacyCode('offer').slice(7),'base64url');
  bytes[bytes.length-8]^=1;
  for(const payload of [bytes,bytes.subarray(0,-8)])await assert.rejects(peer.accept('APPLY1:'+payload.toString('base64url')),/non valido/);
  await assert.rejects(peer.accept(legacyCode('offer',crypto.randomUUID(),sdp+'x'.repeat(200000))),/troppo grande/);
  assert.equal(pc.remoteDescription,undefined);
});

test('a missing return scan expires the invitation',async t=>{
  const {peer,pc,states}=fixture(t);negotiation(pc);
  await peer.start();
  t.mock.timers.tick(180001);
  assert.equal(states.at(-1)?.phase,'error');
  assert.match(states.at(-1)?.message,/scaduto/);
});

test('an already open incoming channel waits for the answer and verifies exactly once',async t=>{
  const {peer,pc,states}=fixture(t);negotiation(pc);
  const channel={readyState:'open',close(){}};
  pc.ondatachannel({channel});
  t.mock.timers.tick(250);
  assert.deepEqual(states,[]);
  const verified=new Promise(resolve=>{
    const notify=peer.notify;
    peer.notify=s=>{notify(s);resolve(s);};
  });
  await peer.accept(legacyCode('offer'));
  channel.onopen();
  assert.equal((await verified).phase,'verify');
  t.mock.timers.tick(200000);
  assert.deepEqual(states.map(s=>s.phase),['verify']);
});

test('one-sided final confirmation expires without applying any archive',async t=>{
  const {peer,states}=fixture(t);
  // A reviewed plan exists, but the other peer never confirms. Exercise the
  // production confirm(), timer and interrupt() with no network/API effects.
  peer.reviewed=true;peer.plan={format:1,tables:{},files:{}};
  peer.digest='a'.repeat(64);peer.peerDigest=peer.digest;
  peer.send=async()=>{};
  await peer.confirm();
  assert.equal(states.at(-1)?.phase,'syncing');
  t.mock.timers.tick(119000);
  assert.equal(states.at(-1)?.phase,'syncing');
  t.mock.timers.tick(2000);
  assert.equal(states.at(-1)?.phase,'error');
  assert.match(states.at(-1)?.message,/Nessun aggiornamento/);
  assert.equal(peer.applying,false);
});

test('remembering needs both approvals, a completed exchange and matching identities',async t=>{
  const {peer}=fixture(t);
  peer.initiator=true;peer.localId=crypto.randomUUID();peer.peerId=crypto.randomUUID();
  peer.reviewed=true;peer.plan={format:1,tables:{},files:{}};
  peer.digest=peer.peerDigest='b'.repeat(64);
  let ready;peer.send=async message=>{ready=message;};
  await peer.confirm(true);
  assert.ok(ready.grant?.room);
  assert.equal(await peer.remembered(),null);
  peer.localResult=peer.peerResult=true;
  assert.equal(await peer.remembered(),null);
  peer.approved=true;peer.applying=true;
  await peer.message({type:'ready',remember:true,digest:peer.digest});
  const link=await peer.remembered();
  assert.equal(link.peerId,peer.peerId);
  assert.equal(link.key.extractable,false);
  peer.close();
  assert.equal(await peer.remembered(),null);
});

test('automatic sync stops if the two histories disagree, even for disjoint records',async t=>{
 const {peer,states}=fixture(t);
 peer.trusted={localId:crypto.randomUUID(),peerId:crypto.randomUUID()};
 peer.local={archive:{format:1,tables:{},files:{}},baseline:{applications:{}}};
 peer.remote={...peer.local,baseline:null};
 peer.send=async()=>{};
 await peer.compute();
 assert.equal(states.at(-1)?.phase,'conflict');
 assert.equal(peer.ready,false);
});

test('automatic sync never accepts a different peer or unauthenticated hello',async t=>{
 const {peer}=fixture(t);
 const id=crypto.randomUUID();peer.trusted={localId:crypto.randomUUID(),peerId:id};
 await assert.rejects(peer.message({type:'hello',id}));
 await assert.rejects(peer.message({type:'hello',id:crypto.randomUUID()}));
 assert.equal(peer.sent,false);
});
