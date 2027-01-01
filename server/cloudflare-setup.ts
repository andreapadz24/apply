import {createHash,randomBytes} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const sha=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
const accountId=/^[0-9a-f]{32}$/;
const prefix=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
export const cloudAddress=/^https:\/\/apply-[a-f0-9]{20}\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/;
const modules=['pair-service.mjs','cloud-store.mjs'];
const types:Record<string,string>={
 '.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript',
 '.wasm':'application/wasm','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.ttf':'font/ttf',
 '.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.txt':'text/plain; charset=utf-8'
};
class SetupError extends Error{}
function stop(code:string):never{throw new SetupError(code);}

// The service worker verifies each asset, including the HTML downloaded from
// shell/index.html.txt. Re-pin changed bytes before sending the public kit.
export function prepareKit(bytes:Buffer,digest:string,site:string){
 if(!cloudAddress.test(site)||sha(bytes)!==digest)stop('kit');
 const files=new Map(Object.entries<string>(JSON.parse(gunzipSync(bytes).toString())).map(([name,value])=>[name,Buffer.from(value,'base64')]));
 const get=(name:string)=>files.get(name)??stop('kit');
 const replace=(s:string)=>s.replaceAll('apply-runtime.invalid',new URL(site).hostname);
 let sw=replace(get('sw.js').toString());
 for(const name of ['app.js','index.html','shell/index.html.txt','_headers']){
  const before=get(name),after=Buffer.from(replace(before.toString()));
  if(name==='app.js'||name==='index.html'){
   if(!sw.includes(sha(before))||before.equals(after))stop('kit');
   sw=sw.replaceAll(sha(before),sha(after));
  }
  files.set(name,after);
 }
 files.set('sw.js',Buffer.from(sw));
 const manifest:Record<string,{hash:string;size:number}>={};
 const parts=new Map<string,Blob>();
 for(const [name,bytes] of files){
  if(name==='_headers'||modules.includes(name))continue;
  const ext=extname(name);
  const hash=createHash('sha256').update(bytes).update('\0'+ext).digest('hex').slice(0,32);
  manifest['/'+name]={hash,size:bytes.length};
  parts.set(hash,new Blob([bytes.toString('base64')],{type:types[ext]||'application/octet-stream'}));
 }
 return {get,manifest,parts,build:JSON.parse(get('version.json').toString()).build as string};
}

type Account={id:string;name:string};
type Input={action?:string;token?:string;account?:string;free?:boolean};
type Pending={site:string;build:string};
type Options={load:()=>Promise<Buffer>;digest:string;read:()=>Pending|undefined;save:(p:Pending)=>Promise<void>;activate:(site:string)=>Promise<void>;origin:string;request?:typeof fetch;attempts?:number};
export function cloudSetup(options:Options){
 const request=options.request??fetch;
 let busy=false;
 // Never redirect a request carrying a credential, or echo provider messages.
 async function api(path:string,token:string,method='GET',body?:FormData|object){
  const form=body instanceof FormData;
  const res=await request('https://api.cloudflare.com/client/v4/accounts'+path,{
   method,redirect:'error',signal:AbortSignal.timeout(90000),
   headers:{Authorization:'Bearer '+token,...(!form&&body?{'Content-Type':'application/json'}:{})},
   body:form?body:JSON.stringify(body)
  });
  if(res.status===401||res.status===403)stop('permission');
  if(res.status===429)stop('limit');
  if((res.status===404||res.status===400)&&path.endsWith('/workers/subdomain'))stop('domain');
  const data=await res.json();
  if(!res.ok||!data?.success)stop(res.status===400&&method==='GET'?'permission':'provider');
  return data.result;
 }
 async function publish(path:string,token:string,site:string){
  const script=path+'/scripts/'+new URL(site).hostname.split('.')[0];
  const kit=prepareKit(await options.load(),options.digest,site);
  const session=await api(script+'/assets-upload-session',token,'POST',{manifest:kit.manifest});
  if(!session?.jwt||!Array.isArray(session.buckets))stop('provider');
  let jwt=session.buckets.length?'':session.jwt;
  for(const bucket of session.buckets){
   const body=new FormData();
   for(const hash of bucket)body.append(hash,kit.parts.get(hash)??stop('provider'),hash);
   const completed=await api(path+'/assets/upload?base64=true',session.jwt,'POST',body);
   if(completed?.jwt)jwt=completed.jwt;
  }
  if(!jwt)stop('provider');
  const metadata={
   main_module:modules[0],compatibility_date:'2025-11-11',observability:{enabled:false},
   assets:{jwt,config:{html_handling:'auto-trailing-slash',not_found_handling:'none',_headers:kit.get('_headers').toString()}},
   bindings:[{type:'durable_object_namespace',name:'ROOMS',class_name:'PairRoom'},
     {type:'plain_text',name:'APPLY_PAGES_ORIGIN',text:site}],
   migrations:{new_tag:'v1',new_sqlite_classes:['PairRoom']}
  };
  const upload=new FormData();
  upload.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));
  for(const name of modules)upload.set(name,new Blob([kit.get(name).toString()],{type:'application/javascript+module'}),name);
  await api(script,token,'PUT',upload);
  await options.save({site,build:kit.build});
 }
 async function verify({site,build}:Pending){
  if(!cloudAddress.test(site)||!/^[a-f0-9]{64}$/.test(build))stop('kit');
  for(let i=0;i<(options.attempts??6);i++){
   if(i)await delay(2000);
   try{
    const opts={redirect:'error' as const,signal:AbortSignal.timeout(5000)};
    const version=await request(site+'/version.json',opts);
    if(!version.ok||version.headers.get('x-frame-options')!=='DENY'||
       !version.headers.get('content-security-policy')?.includes("frame-ancestors 'none'")||
       (await version.json()).build!==build)continue;
    // Probe an empty mailbox with a fresh, unrelated capability.
    const response=await request(site+'/v2',{...opts,headers:{Origin:options.origin,Authorization:'Bearer '+randomBytes(32).toString('hex')}});
    if(!response.ok||response.headers.get('access-control-allow-origin')!==options.origin||(await response.json()).rev!==0)continue;
   }catch{continue;}
   await options.activate(site);
   return {ready:true};
  }
  return {pending:true};
 }
 return async(input:Input)=>{
  if(busy)return {error:'busy'};
  busy=true;
  try{
   const pending=options.read();
   if(input.action==='verify'&&pending)return await verify(pending);
   if(input.action==='status')return {pending:!!pending};
   const {token,account,action}=input;
   if(typeof token!=='string'||!/^[a-zA-Z0-9_.-]{20,512}$/.test(token))stop('permission');
   if(action==='check'){
    // Some restricted tokens cannot enumerate accounts. Confirm read access
    // to the chosen Workers namespace without asking for more permissions.
    if(account){
     if(typeof account!=='string'||!accountId.test(account))stop('permission');
     await api('/'+account+'/workers/scripts',token);
     return {accounts:[{id:account,name:'Account · '+account.slice(-8)}]};
    }
    const result=await api('',token);
    if(!Array.isArray(result))stop('permission');
    const accounts=result.filter(a=>typeof a.id==='string'&&accountId.test(a.id))
     .map((a:Account)=>({id:a.id,name:String(a.name).slice(0,120)}));
    if(!accounts.length)stop('permission');
    return {accounts};
   }
   if(action!=='publish'||input.free!==true||typeof account!=='string'||!accountId.test(account))stop('confirm');
   const path='/'+account+'/workers';
   const sub=(await api(path+'/subdomain',token))?.subdomain;
   if(typeof sub!=='string'||!prefix.test(sub))stop('domain');
   if(pending&&!pending.site.endsWith('.'+sub+'.workers.dev'))stop('account');
   const site=pending?.site??'https://apply-'+randomBytes(10).toString('hex')+'.'+sub+'.workers.dev';
   if(!cloudAddress.test(site))stop('domain');
   const script=new URL(site).hostname.split('.')[0];
   if(!pending){
    const existing=await api(path+'/scripts',token);
    if(!Array.isArray(existing)||existing.some(s=>s.id===script))stop('provider');
    await publish(path,token,site);
   }
   await api(path+'/scripts/'+script+'/subdomain',token,'POST',{enabled:true,previews_enabled:false});
   return await verify(options.read()??stop('kit'));
  }catch(e){return {error:e instanceof SetupError?e.message:'network'};}
  finally{busy=false;}
 };
}
