import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const entry=fileURLToPath(new URL('../lib/apply/remembered-device.ts',import.meta.url));
const {outputFiles}=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});
const {makeGrant,acceptGrant,seal,openSignal}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const a=crypto.randomUUID(),b=crypto.randomUUID();

test('pairing secrets are distinct, non-exportable and bound to the two identities',async()=>{
 const grant=makeGrant();
 const pc=await acceptGrant(grant,a,b,true);
 const phone=await acceptGrant(grant,b,a,false);
 assert.equal(pc.room,phone.room);
 assert.notEqual(makeGrant().room,pc.room);
 assert.equal(pc.peerId,phone.localId);
 assert.equal(pc.key.extractable,false);
 await assert.rejects(crypto.subtle.exportKey('raw',phone.key));
 await assert.rejects(acceptGrant({...grant,secret:'bad'},b,a,false));
 await assert.rejects(acceptGrant(grant,a,a,true));
});

test('signaling authenticates both direction and fresh session, with no plaintext in transit',async()=>{
 const grant=makeGrant();
 const pc=await acceptGrant(grant,a,b,true),phone=await acceptGrant(grant,b,a,false);
 const session=crypto.randomUUID(),msg='APPLY1:fixture';
 const packet=await seal(pc,session,msg);
 assert.equal(new TextDecoder().decode(packet).includes(msg),false);
 assert.equal(await openSignal(phone,session,packet),msg);
 await assert.rejects(openSignal(phone,crypto.randomUUID(),packet));
 await assert.rejects(openSignal(pc,session,packet));
 await assert.rejects(openSignal(await acceptGrant(makeGrant(),b,a,false),session,packet));
 new Uint8Array(packet)[15]^=1;
 await assert.rejects(openSignal(phone,session,packet));
});
