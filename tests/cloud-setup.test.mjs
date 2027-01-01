import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {cloudSetup,prepareKit} from '../server/cloudflare-setup.ts';
import worker from '../server/pair-service.mjs';

const origin='http://127.0.0.1:43333',account='f'.repeat(32),token='synthetic-'.repeat(4);
const publish={action:'publish',account,token,free:true};
const kit=await readFile(new URL('../dist/cloud-kit.bin',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const digest=sha(kit);
const ok=result=>Response.json({success:true,result});
const fakeSite='https://apply-01234567890123456789.example.workers.dev';

test('only sealed public assets are uploaded, with matching offline hashes and separate code modules',()=>{
 assert.throws(()=>prepareKit(kit,'bad',fakeSite));
 assert.throws(()=>prepareKit(kit,digest,fakeSite+'/untrusted'));
 const {get,manifest,parts}=prepareKit(kit,digest,fakeSite);
 const sw=get('sw.js').toString();
 for(const [path,{hash,size}] of Object.entries(manifest)){
  assert.match(hash,/^[0-9a-f]{32}$/);
  assert.equal(parts.has(hash),true);
  assert.doesNotMatch(path,/\.sqlite|\.apply|^\/_headers|^\/(?:pair-service|cloud-store)\.mjs/);
  const bytes=get(path.slice(1));
  assert.equal(bytes.length,size);
  if(!['/sw.js','/version.json','/sw.js.LEGAL.txt'].includes(path)&&!path.startsWith('/shell/'))assert.ok(sw.includes(sha(bytes)),path);
 }
 for(const file of ['app.js','index.html','_headers']){
  assert.ok(get(file).includes(new URL(fakeSite).hostname));
  assert.ok(!get(file).includes('apply-runtime.invalid'));
 }
 assert.deepEqual(get('index.html'),get('shell/index.html.txt'));
});

test('reject missing consent, untrusted account paths, unauthorized tokens and missing subdomains without publishing',async()=>{
 const calls=[];
 const run=cloudSetup({origin,read:()=>undefined,request:async(url,opts)=>{
  calls.push(opts.method);
  return new Response(token,{status:url.endsWith('/subdomain')?404:403});
 }});
 assert.equal((await run({...publish,free:false})).error,'confirm');
 assert.equal((await run({...publish,account:'../foo'})).error,'confirm');
 assert.deepEqual(calls,[]);
 assert.deepEqual(await run({action:'check',token}),{error:'permission'});
 assert.deepEqual(await run(publish),{error:'domain'});
 assert.deepEqual(calls,['GET','GET']);
});

test('real kit, simulated API, scoped credentials, multi-bucket upload and resumable propagation',async()=>{
 let pending,active,manifest,site,online=false;
 const writes=[],errors=[];
 const request=async(url,opts)=>{
  try{
   assert.equal(opts.redirect,'error');
   const {origin:host,pathname}=new URL(url);
   if(host===site){
    assert.ok(!JSON.stringify(opts.headers||{}).includes(token));
    if(!online)return Response.json({build:pending.build}); // Missing security headers must block activation.
    if(pathname==='/version.json')return Response.json({build:pending.build},{headers:{'X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'"}});
    assert.equal(pathname,'/v2');
    assert.equal(opts.headers.Origin,origin);
    return Response.json({rev:0},{headers:{'Access-Control-Allow-Origin':origin}});
   }
   assert.equal(host,'https://api.cloudflare.com');
   assert.equal(opts.headers.Authorization,'Bearer '+(url.endsWith('?base64=true')?'upload-jwt':token));
   const path=pathname.slice('/client/v4/accounts'.length);
   if(opts.method!=='GET')writes.push(opts.method);
   if(!path)return ok([{id:account,name:'Example',ignored:token}]);
   assert.ok(path.startsWith('/'+account+'/workers/'));
   if(path.endsWith('/workers/subdomain'))return ok({subdomain:'example'});
   if(path.endsWith('/scripts'))return ok([{id:'other-project'}]);
   if(path.endsWith('/assets-upload-session')){
    manifest=JSON.parse(opts.body).manifest;
    const hashes=[...new Set(Object.values(manifest).map(f=>f.hash))];
    return ok({jwt:'upload-jwt',buckets:[hashes.slice(0,1),hashes.slice(1)]});
   }
   if(path.endsWith('/assets/upload')){
    const parts=[...opts.body];
    for(const [hash,blob] of parts){
     const bytes=Buffer.from(await blob.text(),'base64');
     assert.equal(bytes.length,Object.values(manifest).find(f=>f.hash===hash).size);
     assert.equal(bytes.includes(token),false);
    }
    return ok(parts.length===1?{}:{jwt:'completion-jwt'});
   }
   if(path.endsWith('/subdomain')){
    assert.deepEqual(JSON.parse(opts.body),{enabled:true,previews_enabled:false});
    return ok({});
   }
   assert.equal(opts.method,'PUT');
   const metadata=JSON.parse(await opts.body.get('metadata').text());
   assert.equal(metadata.assets.jwt,'completion-jwt');
   assert.deepEqual(metadata.migrations.new_sqlite_classes,['PairRoom']);
   assert.ok(opts.body.get('cloud-store.mjs'));
   assert.ok(opts.body.get(metadata.main_module));
   site=metadata.bindings[1].text;
   assert.equal(path.split('/').pop(),new URL(site).hostname.split('.')[0]);
   assert.ok(metadata.assets.config._headers.includes(site));
   return ok({});
  }catch(e){errors.push(e);throw e;}
 };
 const run=cloudSetup({origin,request,digest,load:async()=>kit,read:()=>pending,save:async s=>{pending=s;},activate:async s=>{active=s;},attempts:1});
 assert.deepEqual(await run({action:'check',token}),{accounts:[{id:account,name:'Example'}]});
 assert.deepEqual(writes,[]);
 const first=run(publish);
 assert.deepEqual(await run(publish),{error:'busy'});
 const outcome=await first;
 assert.deepEqual(errors,[]);
 assert.deepEqual(outcome,{pending:true});
 assert.equal(active,undefined);
 assert.deepEqual(Object.keys(pending).sort(),['build','site']);
 online=true;
 assert.deepEqual(await run({action:'verify'}),{ready:true});
 assert.deepEqual(writes,['POST','POST','POST','PUT','POST']);
 assert.equal(active,site);
});

test('a same-origin phone GET may omit Origin only on the configured Worker, with authorization',async()=>{
 const env={APPLY_PAGES_ORIGIN:fakeSite,ROOMS:{idFromName:s=>s,get:()=>({fetch:()=>Response.json({rev:1})})}};
 const headers={'Sec-Fetch-Site':'same-origin',Authorization:'Bearer '+'a'.repeat(64)};
 const probe=(base,headers)=>worker.fetch(new Request(base+'/v2',{headers}),env);
 assert.equal((await probe(fakeSite,headers)).status,200);
 assert.equal((await probe('https://other.invalid',headers)).status,403);
 assert.equal((await probe(fakeSite,{...headers,Origin:'null'})).status,403);
 assert.equal((await probe(fakeSite,{'Sec-Fetch-Site':'same-origin'})).status,403);
 assert.equal((await probe(fakeSite,{...headers,'Sec-Fetch-Site':'cross-site'})).status,403);
});
