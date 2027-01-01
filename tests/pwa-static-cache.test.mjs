import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {verifiedStaticResponse} from '../lib/apply/pwa-static-cache.ts';

test('a redirected static index is cached as an unredirected navigation response with exact decoded bytes and security headers',async()=>{
 const html=Buffer.from('<!doctype html><title>Synthetic fixture</title>'),digest=createHash('sha256').update(html).digest('hex');
 const server=createServer((req,res)=>{
  if(req.url==='/index.html'){res.writeHead(308,{Location:'/'});res.end();return;}
  const bytes=gzipSync(html);
  res.writeHead(200,{'Content-Type':'text/html','Content-Encoding':'gzip','Content-Length':bytes.length,'Content-Security-Policy':"default-src 'self'"});res.end(bytes);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const redirected=await fetch('http://127.0.0.1:'+server.address().port+'/index.html');
  assert.equal(redirected.redirected,true);
  const cached=await verifiedStaticResponse(redirected,digest);
  assert.equal(cached.redirected,false);
  assert.equal(cached.headers.get('content-encoding'),null);
  assert.equal(cached.headers.get('content-length'),null);
  assert.equal(cached.headers.get('content-type'),'text/html');
  assert.equal(cached.headers.get('content-security-policy'),"default-src 'self'");
  assert.deepEqual(Buffer.from(await cached.arrayBuffer()),html);
  await assert.rejects(verifiedStaticResponse(new Response(html),'0'.repeat(64)),/Build changed/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

import {deadline,waitForVerifiedController} from '../lib/apply/pwa-startup.ts';
test('only authenticated text copies become HTML responses',async()=>{
 const bytes=Buffer.from('<title>Apply.</title>'),digest=createHash('sha256').update(bytes).digest('hex');
 const response=await verifiedStaticResponse(new Response(bytes,{headers:{'Content-Type':'text/plain'}}),digest,'text/html; charset=utf-8');
 assert.equal(response.headers.get('content-type'),'text/html; charset=utf-8');
 assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 await assert.rejects(verifiedStaticResponse(new Response('changed'),digest,'text/html'),/Build changed/);
 await assert.rejects(verifiedStaticResponse(new Response(null,{status:404}),digest,'text/html'),/Missing/);
});
test('startup requires the registered controller, rejects failed installs, and bounds stalled work',async()=>{
 const worker=Object.assign(new EventTarget(),{state:'installing'});
 const registration=Object.assign(new EventTarget(),{installing:worker,active:null,waiting:null});
 const container=Object.assign(new EventTarget(),{controller:null});
 const failed=waitForVerifiedController(container,registration,500);
 registration.installing=null;worker.state='redundant';worker.dispatchEvent(new Event('statechange'));
 await assert.rejects(failed,/failed/);
 await assert.rejects(deadline(new Promise(()=>{}),10,'timeout'),/timeout/);
 container.controller={};registration.active=worker;
 await assert.rejects(waitForVerifiedController(container,registration,10),/timed out/);
 const ready=waitForVerifiedController(container,registration,500);
 container.controller=worker;container.dispatchEvent(new Event('controllerchange'));await ready;
 await waitForVerifiedController(container,registration,10);
});
