export type AgentSetup={command:string;args:string[];env:Record<string,string>;platform:string};
const allowedEnv=['APPLY_DATA_DIR','TMPDIR','TMP','TEMP'];
function localConfig(setup:AgentSetup,write:boolean){
 if(!setup.command||!setup.args.length||!setup.env.APPLY_DATA_DIR)throw Error('Local MCP configuration unavailable');
 const env:Record<string,string>={};
 for(const key of allowedEnv)if(typeof setup.env[key]==='string')env[key]=setup.env[key];
 env.APPLY_MCP_WRITE=write?'1':'0';
 return {command:setup.command,args:[...setup.args],env};
}
export function agentConfiguration(setup:AgentSetup,write:boolean){return JSON.stringify({mcpServers:{apply:localConfig(setup,write)}},null,2);}
function quote(value:string,platform:string){
 return platform==='win32'?"'"+value.replaceAll("'","''")+"'":"'"+value.replaceAll("'","'\\''")+"'";
}
export function agentSetupCommand(setup:AgentSetup,client:string,write:boolean):string|null{
 if(!['codex','gemini','claude-code'].includes(client))return null;
 const config=localConfig(setup,write),q=(x:string)=>quote(x,setup.platform),env=Object.entries(config.env).map(([k,v])=>'--env '+q(k+'='+v)).join(' ');
 if(client==='codex')return 'codex mcp add apply '+env+' -- '+[config.command,...config.args].map(q).join(' ');
 if(client==='gemini')return 'gemini mcp add --scope user --transport stdio '+env+' apply '+[config.command,...config.args].map(q).join(' ');
 return 'claude mcp add --scope user '+env+' --transport stdio apply -- '+[config.command,...config.args].map(q).join(' ');
}

export function codexConfiguration(setup:AgentSetup,write:boolean){
 const config=localConfig(setup,write);
 return ["[mcp_servers.apply]","command = "+JSON.stringify(config.command),"args = "+JSON.stringify(config.args),
  "","[mcp_servers.apply.env]",...Object.entries(config.env).map(([key,value])=>key+" = "+JSON.stringify(value))].join("\n");
}
