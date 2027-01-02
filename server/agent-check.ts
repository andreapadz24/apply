import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {version} from "../package.json";
import type {AgentSetup} from "../lib/apply/agent-setup";

let running:Promise<{version:string;tools:number}>|undefined;
// Only use the installation paths from the server. No user-supplied command or MCP arguments.
export function checkAgent(setup:AgentSetup){
 running??=probe(setup).finally(()=>{running=undefined;});
 return running;
}
export async function probe(setup:AgentSetup,write=false){
 const client=new Client({name:"apply-self-check",version});
 const transport=new StdioClientTransport({command:setup.command,args:setup.args,env:{...setup.env,APPLY_MCP_WRITE:write?"1":"0"},stderr:"ignore"});
 const signal=AbortSignal.timeout(10000);
 try{
  await client.connect(transport,{signal});
  const result=await client.listTools({},{signal});
  const policy=await client.callTool({name:"apply_policy",arguments:{}},undefined,{signal});
  const names=new Set(result.tools.map(t=>t.name));
  const state=policy.structuredContent as Record<string,unknown>|undefined;
  if(policy.isError||state?.writeEnabled!==write||state?.version!==version||
     !["apply_policy","apply_dashboard","apply_upload_document","apply_set_profile_photo"].every(name=>names.has(name)))throw Error("MCP check failed");
  return {version,tools:names.size};
 }finally{await client.close();}
}
