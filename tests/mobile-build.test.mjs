import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {existsSync} from 'node:fs';
const root=new URL('../dist/mobile/',import.meta.url),read=n=>readFile(new URL(n,root));
test('mobile static build has a version, installable manifest and no hosted account dependencies',{skip:!existsSync(new URL('version.json',root))},async()=>{
 const v=JSON.parse(await read('version.json'));assert.match(v.build,/^[a-f0-9]{64}$/);const m=JSON.parse(await read('manifest.webmanifest'));assert.equal(m.display,'standalone');assert.equal(m.start_url,'./');assert.equal(m.scope,'./');for(const i of m.icons){const b=await read(i.src);const n=Number(i.sizes.split('x')[0]);assert.equal(b.readUInt32BE(16),n);assert.equal(b.readUInt32BE(20),n);}const sw=String(await read('sw.js'));assert.ok(sw.includes(v.build));assert.doesNotMatch(sw,/supabase|node:sqlite|node:fs|auth\/login|service_role/);const wasm=await read('sql-wasm-browser.wasm');assert.equal(wasm.subarray(0,4).toString('hex'),'0061736d');const app=String(await read('app.js'));assert.ok(app.includes(v.build));assert.match(String(await read('index.html')),/<link rel="manifest" href="\.\/manifest\.webmanifest">/);
});
test('updates compare validated build IDs, not user data',async()=>{const {availableUpdate}=await import('../lib/apply/pwa-update.ts');const current={version:'0.4.0',build:'a'.repeat(64)};assert.equal(availableUpdate(current,current),null);assert.equal(availableUpdate({version:'0.5.0',build:'invalid'},current),null);assert.deepEqual(availableUpdate({version:'0.4.0',build:'b'.repeat(64)},current),{version:'0.4.0',build:'b'.repeat(64)});});

test('HTML transport copies match the original navigation bytes',{skip:!existsSync(new URL('version.json',root))},async()=>{
 for(const page of ['index.html','404.html'])assert.deepEqual(await read('shell/'+page+'.txt'),await read(page));
});
