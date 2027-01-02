declare const __APPLY_PAIR_SERVICE__:string;
const bundled=typeof __APPLY_PAIR_SERVICE__==='string'?__APPLY_PAIR_SERVICE__:'';
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createReadStream, realpathSync } from "node:fs";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { platform, tmpdir } from "node:os";
import {connectAgent,type AgentRequest} from "./agent-connect";
import {checkAgent,probe as probeMcp} from "./agent-check";
import { handle } from "./api";
import { localDataPath } from "./local-storage";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"client");
const port=Number(process.env.APPLY_PORT??43721);
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error("APPLY_PORT must be 1024–65535");
const host="127.0.0.1:"+port, origin="http://"+host;
declare const __CLOUD_DIGEST__:string;
import {cloudAddress,cloudSetup} from './cloudflare-setup';
import {lstatSync,readFileSync} from 'node:fs';
import {link,unlink,writeFile,rename} from 'node:fs/promises';

const languagePath=resolve(localDataPath(),"apply-language.txt");
const validLanguage=(value:unknown):value is string=>typeof value==="string"&&["it","en","fr","es","de"].includes(value);
function loadLanguage(){
 const file=lstatSync(languagePath,{throwIfNoEntry:false});
 if(file?.isFile()&&file.size===2){
  const value=readFileSync(languagePath,"utf8");
  if(validLanguage(value))return value;
 }
 return "";
}
const settings=resolve(localDataPath(),'apply-cloud.json'),pending=settings+'.pending';
function loadSite(filename:string){
 const info=lstatSync(filename,{throwIfNoEntry:false});
 if(!info)return;
 if(!info.isFile()||info.isSymbolicLink()||info.size>512)throw Error('Invalid cloud file');
 const {site,build}=JSON.parse(readFileSync(filename,'utf8'));
 if(typeof site!=='string'||!cloudAddress.test(site)||typeof build!=='string'||!/^[a-f0-9]{64}$/.test(build))throw Error('Invalid cloud address');
 return {site,build};
}
let endpoint=bundled;
if(!endpoint){
 try{endpoint=loadSite(settings)?.site.replace(/^https/,'wss')??'';}
 catch{console.warn('Invalid Apply cloud settings. Manual transfer is available.');}
}
const setup=cloudSetup({
 origin,digest:__CLOUD_DIGEST__,load:()=>readFile(resolve(root,'../cloud-kit.bin')),
 read:()=>loadSite(pending),
 save:async state=>writeFile(pending,JSON.stringify(state),{flag:'wx',mode:0o600}),
 activate:async site=>{
  if(loadSite(pending)?.site!==site)throw Error();
  await link(pending,settings);
  endpoint=site.replace(/^https/,'wss');
  await unlink(pending).catch(()=>{});
 }
});
const session=randomBytes(32).toString("base64url"), cookie="apply_local_session";
const LIMIT=16*1024*1024;
const sec={
 "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY",
 "Cross-Origin-Resource-Policy":"same-origin","Permissions-Policy":"camera=(self), microphone=(), geolocation=()",
 get "Content-Security-Policy"(){return "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'"+(endpoint?' '+endpoint+' '+endpoint.replace(/^ws/,'http'):'')+"; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; frame-src 'self' blob:";},
 "Cache-Control":"no-store"
};
const mime:Record<string,string>={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon",".woff2":"font/woff2",".ttf":"font/ttf",".otf":"font/otf",".pfb":"application/octet-stream",".wasm":"application/wasm",".bcmap":"application/octet-stream",".txt":"text/plain; charset=utf-8",".json":"application/json"};
function fail(res:ServerResponse,status:number,error:string){res.writeHead(status,{...sec,"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify({error}));}
function authorized(req:IncomingMessage){
 const token=req.headers.cookie?.split(";").map(s=>s.trim()).find(s=>s.startsWith(cookie+"="))?.slice(cookie.length+1);
 if(!token||Buffer.byteLength(token)!==Buffer.byteLength(session))return false;
 return timingSafeEqual(Buffer.from(token),Buffer.from(session));
}
function agentSetup(){
 const dataDir=localDataPath(),env:Record<string,string>={APPLY_DATA_DIR:dataDir,APPLY_MCP_WRITE:"0"};
 const tempRoot=realpathSync.native(tmpdir()),tempRelative=relative(tempRoot,dataDir);
 if(tempRelative&&!isAbsolute(tempRelative)&&tempRelative!==".."&&!tempRelative.startsWith(".."+sep)){
  if(platform()==="win32"){env.TEMP=tempRoot;env.TMP=tempRoot;}else env.TMPDIR=tempRoot;
 }
 return {command:process.execPath,args:[resolve(dirname(fileURLToPath(import.meta.url)),"mcp.mjs")],env,platform:platform()};
}
if(process.send){
 let queue=Promise.resolve();
 process.on("message",(request:AgentRequest & {id:number;type:string})=>{
  if(request?.type!=="agent"||!Number.isSafeInteger(request.id))return;
  queue=queue.then(async()=>{
   const result=await connectAgent(request,agentSetup(),probeMcp);
   if(process.connected)process.send?.({type:"agent",id:request.id,result});
  }).catch(()=>{});
 });
}
const server=createServer(async(req,res)=>{
 try{
  // Reject arbitrary DNS hostnames and cross-origin requests, including DNS rebinding.
  if(req.headers.host!==host){fail(res,403,"Host non autorizzato.");return;}
  const url=new URL(req.url??"/",origin);const method=req.method??"GET";
  // A normal link may navigate to the public HTML entry point from another
  // website. It contains no archive data. Keep API and embedded requests
  // strictly same-origin, and keep the session cookie SameSite=Strict.
  const publicNavigation=method==="GET"&&(url.pathname==="/"||url.pathname==="/index.html")&&req.headers["sec-fetch-mode"]==="navigate"&&req.headers["sec-fetch-dest"]==="document"&&!req.headers.origin;
  if((req.headers["sec-fetch-site"]==="cross-site"&&!publicNavigation)||(req.headers.origin&&req.headers.origin!==origin)){fail(res,403,"Origine non autorizzata.");return;}
  if(url.origin!==origin){fail(res,403,"Origine non autorizzata.");return;}
  if(url.pathname.startsWith("/api/")){
    if(!authorized(req)){fail(res,401,"Ricarica Apply per iniziare una sessione locale.");return;}
    if(!["GET","POST","PUT","PATCH","DELETE"].includes(method)){fail(res,405,"Metodo non supportato.");return;}
    const probe=url.pathname==="/api/agent/check";
    if(probe||url.pathname==="/api/agent/setup"){
      if(probe&&(req.headers.origin!==origin||url.search||req.headers["transfer-encoding"]||Number(req.headers["content-length"]??0)!==0)){fail(res,403,"Invalid request");return;}
      if(method!==(probe?"POST":"GET")){fail(res,405,"Metodo non supportato.");return;}
      const setup=agentSetup();
      const response=probe?await checkAgent(setup).catch(()=>null):setup;
      if(!response){fail(res,503,"MCP unavailable");return;}
      res.writeHead(200,{...sec,"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(response));return;
    }
    if(method!=="GET"&&req.headers.origin!==origin){fail(res,403,"Origine richiesta per modificare i dati.");return;}
    const languageRequest=url.pathname==="/api/language";
    if(languageRequest&&(method!=="PUT"||url.search||req.headers["content-type"]?.split(";")[0]!=="application/json")){fail(res,400,"Invalid request");return;}
    const cloud=url.pathname==="/api/cloud-setup";
    if(cloud&&(method!=="POST"||url.search||req.headers["content-type"]?.split(";")[0]!=="application/json")){fail(res,400,"Invalid request");return;}
    const limit=languageRequest?64:cloud?2048:(url.pathname==="/api/device-sync/apply"||url.pathname==="/api/device-sync/restore")?72*1024*1024:LIMIT;
    if(Number(req.headers["content-length"]??0)>limit){fail(res,413,"File troppo grande.");return;}
    const chunks:Buffer[]=[];let total=0;
    for await(const chunk of req){const b=Buffer.from(chunk);total+=b.length;if(total>limit){fail(res,413,"File troppo grande.");return;}chunks.push(b);}
    if(languageRequest){
      let value:unknown;
      try{value=JSON.parse(Buffer.concat(chunks).toString()).language;}catch{}
      if(!validLanguage(value)){fail(res,400,"Invalid language");return;}
      if(loadLanguage()!==value){
       const tmp=languagePath+"."+randomBytes(12).toString("hex");
       await writeFile(tmp,value,{flag:"wx",mode:0o600});
       try{await rename(tmp,languagePath);}catch(error){await unlink(tmp).catch(()=>{});throw error;}
      }
      res.writeHead(200,{...sec,"Content-Type":"application/json"});res.end(JSON.stringify({language:value}));return;
    }
    if(cloud){
      try{
       const result=endpoint?{ready:true}:await setup(JSON.parse(Buffer.concat(chunks).toString()));
       res.writeHead(200,{...sec,"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(result));
      }catch{fail(res,400,"Invalid request");}
      return;
    }
    const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(typeof v==="string")headers.set(k,v);
    const parts=url.pathname.slice(5).split("/").filter(Boolean).map(p=>decodeURIComponent(p));
    if(parts.some(p=>p.includes("/")||p.includes("\\")||p===".."||p===".")){fail(res,400,"Percorso non valido.");return;}
    const request=new Request(url,{method,headers,body:total?new Uint8Array(Buffer.concat(chunks)):undefined});
    const response=await handle(request,{params:Promise.resolve({parts})});
    res.writeHead(response.status,{...sec,...Object.fromEntries(response.headers.entries())});res.end(Buffer.from(await response.arrayBuffer()));return;
  }
  if(method!=="GET"&&method!=="HEAD"){fail(res,405,"Metodo non supportato.");return;}
  if(url.pathname==="/"||url.pathname==="/index.html"){
    let page=await readFile(resolve(root,"index.html"),"utf8");
    const locale=loadLanguage();
    if(locale)page=page.replace('<head>','<head><meta name="apply-language" content="'+locale+'">');
    if(endpoint&&!bundled)page=page.replace('<head>','<head><meta name="apply-service" content="'+endpoint+'">');
    res.writeHead(200,{...sec,"Content-Type":mime[".html"],"Set-Cookie":cookie+"="+session+"; Path=/; HttpOnly; SameSite=Strict"});
    res.end(method==="HEAD"?undefined:page);return;
  }
  const relativePath=decodeURIComponent(url.pathname).replace(/^\/+/, "");
  const path=resolve(root,relativePath);
  const rel=relative(root,path);
  if(rel===".."||rel.startsWith(".."+sep)||isAbsolute(rel)||relativePath.split(/[\\/]/).some(s=>s.startsWith("."))){fail(res,404,"Risorsa non trovata.");return;}
  const info=await stat(path).catch(()=>null);
  if(!info?.isFile()){fail(res,404,"Risorsa non trovata.");return;}
  res.writeHead(200,{...sec,"Content-Type":mime[extname(path).toLowerCase()]??"application/octet-stream","Content-Length":info.size});
  if(method==="HEAD"){res.end();return;}
  createReadStream(path).on("error",()=>res.destroy()).pipe(res);
 }catch(error){console.error("Apply local request failed:",error instanceof Error?error.message:"unknown");if(!res.headersSent)fail(res,500,"Errore interno. Riprova.");else res.end();}
});
server.listen(port,"127.0.0.1",()=>{process.send?.("ready");console.log("Apply is running on "+origin+"\nLocal data: "+localDataPath()+"\nPress Ctrl+C to stop.");});
server.on("error",(err:NodeJS.ErrnoException)=>{if(err.code==="EADDRINUSE")process.send?.("already-running");console.error("Apply could not start:",err.message);process.exitCode=1;});

// An Electron parent owns this process. Never leave a stale listener behind.
if(process.send)process.once("disconnect",()=>{server.close(()=>process.exit(0));server.closeIdleConnections();});
