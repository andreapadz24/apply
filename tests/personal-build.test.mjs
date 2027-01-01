import test from 'node:test';
import assert from 'node:assert/strict';
import {distribution} from '../scripts/distribution.mjs';
import worker from '../server/pair-service.mjs';

const project={APPLY_GITHUB_PROJECT:'Example-User/Apply',APPLY_REPOSITORY_ID:'123456'};
const personal={...project,APPLY_WORKERS_SUBDOMAIN:'my-sync'};

test('desktop and phone use explicit GitHub coordinates, never a shared cloud by default',()=>{
 assert.equal(distribution({}).endpoint,'');
 assert.equal(distribution(project).endpoint,'');
 const cfg=distribution({...personal,CLOUDFLARE_API_TOKEN:'must-not-be-bundled'});
 assert.deepEqual(cfg,{
  worker:'apply-123456',origin:'https://example-user.github.io',
  mobile:'https://example-user.github.io/Apply/',
  endpoint:'wss://apply-123456.my-sync.workers.dev'
 });
});

test('reject invalid GitHub paths, mixed profiles and endpoint injection before bundling',()=>{
 for(const patch of [
  {APPLY_GITHUB_PROJECT:'x/../apply'},{APPLY_GITHUB_PROJECT:'user/other'},
  {APPLY_GITHUB_PROJECT:'bad.github.io/apply'},
  {APPLY_WORKERS_SUBDOMAIN:'user.workers.dev'},{APPLY_WORKERS_SUBDOMAIN:'x;img-src *'},
  {APPLY_REPOSITORY_ID:'1/2'},{APPLY_REPOSITORY_ID:undefined},{APPLY_GITHUB_PROJECT:undefined}
 ])assert.throws(()=>distribution({...personal,...patch}));
});

test('a personal worker accepts only its own Pages origin and loopback in browsers',async()=>{
 const {origin}=distribution(personal);
 const env={APPLY_PAGES_ORIGIN:origin,ROOMS:{idFromName:s=>s,get:key=>({fetch:()=>key})}};
 const room=crypto.randomUUID();
 for(const site of [origin,'http://127.0.0.1:43721','https://other-user.github.io',origin+'.example','null']){
  const allowed=site===origin||site==='http://127.0.0.1:43721';
  const socket=await worker.fetch(new Request('https://worker.test/v1',{headers:{
   Origin:site,Upgrade:'websocket','Sec-WebSocket-Protocol':'apply-v1, '+room+', first'
  }}),env);
  assert.equal(allowed?socket:socket.status,allowed?room:403);
  const preflight=await worker.fetch(new Request('https://worker.test/v2',{method:'OPTIONS',headers:{Origin:site}}),env);
  assert.equal(preflight.status,allowed?204:403);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),allowed?site:null);
 }
});
