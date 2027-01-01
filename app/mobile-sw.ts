import {handle} from '../server/api';
import {browserStorageRequest} from '../server/browser/storage';
import {verifiedStaticResponse} from '../lib/apply/pwa-static-cache';
declare const BUILD_ID:string;
declare const STATIC_FILES:Record<string,string>;
const selfWorker=globalThis as unknown as {registration:{scope:string};clients:{claim():Promise<void>};skipWaiting():Promise<void>;addEventListener(type:string,handler:(event:any)=>void):void};
const scope=new URL(selfWorker.registration.scope),cacheName='apply-static-'+BUILD_ID;
const cachePath=(path:string)=>new URL(path,scope).href;
// Verify the entire static build before marking an update installable. Only
// public application assets are cached, never API requests or personal files.
selfWorker.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 try{
  const entries=Object.entries(STATIC_FILES);
  for(let i=0;i<entries.length;i+=6)await Promise.all(entries.slice(i,i+6).map(async([path,digest])=>{
   const url=cachePath(path),html=path==='index.html'||path==='404.html';
   const source=html?cachePath('shell/'+path+'.txt'):url;
   const response=await fetch(source,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(30000)});
   await cache.put(url,await verifiedStaticResponse(response,digest,html?'text/html; charset=utf-8':undefined));
  }));
 }catch(e){await caches.delete(cacheName);throw e;}
})()));
selfWorker.addEventListener('activate',event=>event.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith('apply-static-')&&k!==cacheName).map(k=>caches.delete(k)));await selfWorker.clients.claim();})()));
selfWorker.addEventListener('message',event=>{if(event.data?.type==='APPLY_UPDATE'&&event.source?.url?.startsWith(scope.href))event.waitUntil(selfWorker.skipWaiting());});
selfWorker.addEventListener('fetch',event=>{
 const request=event.request as Request,url=new URL(request.url);if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const path=url.pathname.slice(scope.pathname.length);
 if(path.startsWith('api/')){
  event.respondWith((async()=>{const method=request.method;if(!['GET','POST','PUT','PATCH','DELETE'].includes(method))return Response.json({error:'Unsupported method'},{status:405});const parts=path.slice(4).split('/').filter(Boolean).map(decodeURIComponent);if(parts.some(p=>p.includes('/')||p.includes('\\')||p==='..'||p==='.'))return Response.json({error:'Invalid path'},{status:400});
   // These requests are handled exclusively inside the device. Never fall
   // back to a network request if local storage is unavailable or rejects it.
   const response=await browserStorageRequest(()=>handle(request,{params:Promise.resolve({parts})}),method!=='GET');const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');return new Response(response.body,{status:response.status,headers});})());return;
 }
 if(request.method!=='GET'||path==='version.json'||path==='sw.js')return;
 const asset=path===''||path==='index.html'?'index.html':path;
 if(!Object.hasOwn(STATIC_FILES,asset))return;
 event.respondWith(caches.open(cacheName).then(cache=>cache.match(cachePath(asset))).then(response=>response??new Response('Apply application asset missing. Reinstall or update Apply.',{status:503})));
});
