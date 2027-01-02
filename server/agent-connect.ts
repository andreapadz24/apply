import {lstat,mkdir,open,readFile,link,rename,unlink} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {dirname,join,isAbsolute} from "node:path";
import {isDeepStrictEqual as same} from "node:util";
import {homedir} from "node:os";
import {parse as parseToml} from "smol-toml";
import {parseTree,modify,applyEdits,type Node,type ParseError} from "jsonc-parser";
import {agentConfiguration,codexConfiguration,type AgentSetup} from "../lib/apply/agent-setup.ts";

type Client="dot"|"codex"|"claude"|"claude-code"|"gemini";
export type AgentRequest={client:Client;action:"status"|"connect"|"disconnect";write:boolean;expected:boolean|null};
type State={state:"ready"|"configured"|"conflict"|"error";write?:boolean;tools?:number};
type Probe=(setup:AgentSetup,write:boolean)=>Promise<{tools:number}>;
function requireSafe(value:unknown):asserts value{
 if(!value)throw Error("Incompatible client configuration");
}
function object(value:unknown):value is Record<string,unknown>{
 return !!value&&typeof value==="object"&&!Array.isArray(value);
}
function profile(client:Client,platform:string){
 const e=process.env,home=homedir();
 const desktop=platform==="win32"?e.APPDATA:platform==="darwin"?join(home,"Library","Application Support"):e.XDG_CONFIG_HOME||join(home,".config");
 switch(client){
  case "codex":case "dot":return join(e.CODEX_HOME||join(home,".codex"),"config.toml");
  case "claude":requireSafe(desktop);return join(desktop,"Claude","claude_desktop_config.json");
  case "claude-code":return join(e.CLAUDE_CONFIG_DIR||home,".claude.json");
  case "gemini":return join(e.GEMINI_CLI_HOME||home,".gemini","settings.json");
 }
}
async function inspect(path:string){
 try{return await lstat(path);}catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return;throw e;}
}
async function snapshot(path:string){
 requireSafe(isAbsolute(path));
 for(let d=dirname(path);d!==dirname(d);d=dirname(d)){
  const info=await inspect(d);
  requireSafe(!info||info.isDirectory());
 }
 const info=await inspect(path);
 if(!info)return null;
 requireSafe(info.isFile()&&info.nlink===1&&info.size<4*1024*1024);
 return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await readFile(path));
}
async function save(path:string,before:string|null,next:string){
 if(before===null)await mkdir(dirname(path),{recursive:true,mode:0o700});
 requireSafe(await snapshot(path)===before);
 const temp=path+"."+randomUUID()+".tmp";
 const file=await open(temp,"wx",0o600);
 try{
  try{await file.writeFile(next);await file.sync();}finally{await file.close();}
  requireSafe(await snapshot(path)===before);
  if(before===null)await link(temp,path);
  else await rename(temp,path);
 }finally{await unlink(temp).catch(()=>{});}
 requireSafe(await snapshot(path)===next);
}
function unique(node:Node){
 if(node.type==="object"){
  const keys=node.children?.map(child=>child.children?.[0].value)??[];
  requireSafe(new Set(keys).size===keys.length);
 }
 node.children?.forEach(unique);
}
function decode(raw:string,toml:boolean){
 if(toml)return parseToml(raw);
 const errors:ParseError[]=[];
 const tree=parseTree(raw,errors,{disallowComments:true});
 requireSafe(tree?.type==="object"&&!errors.length);
 unique(tree);
 return JSON.parse(raw) as Record<string,unknown>;
}
function inspectEntry(text:string,toml:boolean){
 const config=decode(text,toml);
 const key=toml?"mcp_servers":"mcpServers";
 const group=config[key];
 if(group===undefined)return {entry:undefined,rest:config};
 requireSafe(object(group));
 const entry=group.apply;
 delete group.apply;
 if(!Object.keys(group).length)delete config[key];
 return {entry,rest:config};
}
function patchToml(raw:string,existing:unknown,block:string,eol:string){
 if(!existing)return raw+(raw&&!raw.endsWith("\n")?eol:"")+block+eol;
 // Only replace standard adjacent Apply tables. Never rewrite the rest of the user's TOML.
 const start=raw.search(/^\[mcp_servers\.apply\][ \t]*\r?$/m);
 requireSafe(start>=0);
 const suffix=raw.slice(start);
 const end=suffix.slice(1).search(/^[ \t]*\[(?!mcp_servers\.apply\.env\])/m);
 const length=end<0?suffix.length:end+1;
 const section=suffix.slice(0,length);
 requireSafe(!section.includes("#")&&same(inspectEntry(section,true),{entry:existing,rest:parseToml("")}));
 return raw.slice(0,start)+(block?block+eol:"")+suffix.slice(length);
}

export async function connectAgent(request:AgentRequest,setup:AgentSetup,probe:Probe):Promise<State>{
 try{
  const {client,action,write,expected}=request;
  requireSafe(["dot","codex","claude","claude-code","gemini"].includes(client)&&
   ["status","connect","disconnect"].includes(action)&&typeof write==="boolean");
  const path=profile(client,setup.platform),toml=client==="dot"||client==="codex";
  const before=await snapshot(path),raw=before??(toml?"":"{}\n");
  const {entry,rest}=inspectEntry(raw,toml);
  function config(allow:boolean){
   if(toml)return inspectEntry(codexConfiguration(setup,allow),true).entry;
   const value=JSON.parse(agentConfiguration(setup,allow)).mcpServers.apply;
   return client==="claude-code"?{type:"stdio",...value}:value;
  }
  const current=entry===undefined?null:same(entry,config(false))?false:same(entry,config(true))?true:undefined;
  requireSafe(current!==undefined);
  if(action==="status")return current===null?{state:"ready"}:{state:"configured",write:current};
  requireSafe(current===expected);
  const remove=action==="disconnect";
  requireSafe(!remove||current!==null);
  const result=remove?undefined:await probe(setup,write).catch(()=>null);
  if(result===null)return {state:"error"};
  const eol=raw.includes("\r\n")?"\r\n":"\n";
  const target=remove?undefined:config(write);
  if(!same(entry,target)){
   const next=toml?patchToml(raw,entry,remove?"":codexConfiguration(setup,write).replaceAll("\n",eol),eol):
    applyEdits(raw,modify(raw,["mcpServers","apply"],target,{formattingOptions:{tabSize:2,insertSpaces:true,eol}}));
   const checked=inspectEntry(next,toml);
   requireSafe(same(checked.entry,target)&&same(checked.rest,rest));
   await save(path,before,next);
  }else requireSafe(await snapshot(path)===before);
  return remove?{state:"ready"}:{state:"configured",write,tools:result?.tools};
 }catch{return {state:"conflict"};}
}
