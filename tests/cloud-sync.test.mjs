import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const entry=fileURLToPath(new URL('../lib/apply/cloud-sync.ts',import.meta.url));
const {outputFiles}=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false});
const {encryptCopy,decryptCopy,combine}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('authenticated ciphertext binds the version, upload and pair and hides documents',async()=>{
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const link={key,room:crypto.randomUUID()},id=crypto.randomUUID();
 const copy={archive:{format:1,tables:{},files:{'private.pdf':{data:'synthetic-canary',mime:'application/pdf'}}},acks:{}};
 const bytes=await encryptCopy(link,1,id,copy);
 assert.ok(!Buffer.from(bytes).includes('synthetic-canary'));
 assert.deepEqual(await decryptCopy(link,1,id,bytes),copy);
 await assert.rejects(decryptCopy(link,2,id,bytes));
 await assert.rejects(decryptCopy(link,1,crypto.randomUUID(),bytes));
 await assert.rejects(decryptCopy({...link,room:crypto.randomUUID()},1,id,bytes));
 new Uint8Array(bytes)[14]^=1;
 await assert.rejects(decryptCopy(link,1,id,bytes));
});

const archive=(...ids)=>({format:1,tables:{applications:ids.map(([id,role])=>({id,role}))},files:Object.create(null)});
test('independent edits merge, deletions propagate and incompatible edits stop',async()=>{
 const initial=await combine(archive(['a','one']),null,{});
 const local=archive(['a','two']),remote=archive(['a','one'],['b','other']);
 const merged=await combine(local,remote,initial.base);
 assert.deepEqual(merged.archive,archive(['a','two'],['b','other']));
 assert.deepEqual((await combine(archive(),remote,initial.base)).archive,archive(['b','other']));
 await assert.rejects(combine(local,archive(['a','three']),initial.base),/conflict/);
 await assert.rejects(combine(local,remote,null),/conflict/);
});
