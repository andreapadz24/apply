import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {createServer} from 'node:net';
import {agentConfiguration,agentSetupCommand,codexConfiguration} from '../lib/apply/agent-setup.ts';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const fixture={command:'/opt/Node runtime/node',args:['/home/Sample User/Apply/dist/mcp.mjs'],env:{APPLY_DATA_DIR:'/home/Sample User/Apply data',APPLY_MCP_WRITE:'0'},platform:'linux'};
test('generated setup preserves exact local paths, defaults read-only and requires explicit write selection',()=>{
 const read=JSON.parse(agentConfiguration(fixture,false)).mcpServers.apply;
 assert.deepEqual(read,{command:fixture.command,args:fixture.args,env:fixture.env});
 const write=JSON.parse(agentConfiguration(fixture,true)).mcpServers.apply;
 assert.equal(write.env.APPLY_MCP_WRITE,'1');assert.equal(write.env.APPLY_DATA_DIR,fixture.env.APPLY_DATA_DIR);assert.equal(fixture.env.APPLY_MCP_WRITE,'0');
 assert.match(agentSetupCommand(fixture,'codex',true),/^codex mcp add apply /);
 assert.match(agentSetupCommand(fixture,'codex',true),/--env 'APPLY_DATA_DIR=\/home\/Sample User\/Apply data'/);
 assert.match(agentSetupCommand(fixture,'gemini',false),/^gemini mcp add --scope user --transport stdio /);
 assert.match(agentSetupCommand(fixture,'claude-code',false),/--env 'APPLY_MCP_WRITE=0' --transport stdio apply -- '/);
 assert.equal(agentSetupCommand(fixture,'claude',false),null);
 assert.equal(agentSetupCommand(fixture,'grok',true),null);
 assert.equal(agentSetupCommand(fixture,'muse',true),null);
});
test('desktop setup API exposes only authenticated same-origin local configuration and no archive contents',{timeout:20000},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'apply-agent-setup-'));
 const port=await new Promise(r=>{const s=createServer().listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});
 const base='http://127.0.0.1:'+port,child=spawn(process.execPath,[resolve('dist/server.mjs')],{env:{...process.env,APPLY_DATA_DIR:dir,APPLY_PORT:String(port)},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((r,j)=>{const timeout=setTimeout(()=>j(Error('startup')),10000);child.stdout.on('data',x=>{if(String(x).includes('Apply is running on')){clearTimeout(timeout);r()}});child.on('exit',()=>j(Error('exit')));});
  assert.equal((await fetch(base+'/api/agent/setup')).status,401);
  const cookie=(await fetch(base)).headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(base+'/api/agent/setup',{headers:{cookie,origin:'https://example.invalid'}})).status,403);
  const r=await fetch(base+'/api/agent/setup',{headers:{cookie}});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  const cfg=await r.json();assert.equal(cfg.command,process.execPath);assert.deepEqual(cfg.args,[resolve('dist/mcp.mjs')]);assert.equal(await realpath(cfg.env.APPLY_DATA_DIR),await realpath(dir));assert.equal(cfg.env.APPLY_MCP_WRITE,'0');assert.equal(cfg.platform,process.platform);
  assert.deepEqual(Object.keys(cfg).sort(),['args','command','env','platform']);
  assert.ok(Object.keys(cfg.env).every(k=>['APPLY_DATA_DIR','APPLY_MCP_WRITE','TMPDIR','TMP','TEMP'].includes(k)));
  assert.equal((await fetch(base+'/api/agent/setup',{method:'POST',headers:{cookie,origin:base}})).status,405);
  assert.equal((await fetch(base+'/api/agent/check',{method:'POST',headers:{cookie}})).status,403);
  assert.equal((await fetch(base+'/api/agent/check',{method:'POST',headers:{cookie,origin:base},body:'{}'})).status,403);
  const check=await fetch(base+'/api/agent/check',{method:'POST',headers:{cookie,origin:base}});
  assert.equal(check.status,200);const report=await check.json();assert.equal(report.tools,25);assert.match(report.version,/^\d+\.\d+\.\d+/);
  const created=await fetch(base+'/api/applications',{method:'POST',headers:{cookie,origin:base,'content-type':'application/json'},body:JSON.stringify({company:'Synthetic configuration test',role:'Operations'})});assert.equal(created.status,201);
  // Start the real agent using exactly the generated configuration, not the
  // test's convenient inherited environment or original (possibly aliased) path.
  const client=new Client({name:'apply-generated-config-test',version:'1.0'});
  try{
   await client.connect(new StdioClientTransport({command:cfg.command,args:cfg.args,env:cfg.env,stderr:'pipe'}));
   const policy=await client.callTool({name:'apply_policy',arguments:{}});assert.equal(policy.isError,undefined);const value=policy.structuredContent??JSON.parse(policy.content.find(c=>c.type==='text').text);assert.equal(value.writeEnabled,false);
   const dashboard=await client.callTool({name:'apply_dashboard',arguments:{}});assert.equal(dashboard.isError,undefined);const data=dashboard.structuredContent??JSON.parse(dashboard.content.find(c=>c.type==='text').text);assert.equal(data.counts.pending,1);
  }finally{await client.close();}
 }finally{if(child.exitCode===null)await new Promise(r=>{child.once('exit',r);child.kill()});await rm(dir,{recursive:true,force:true});}
});

test("Codex uses TOML, preserves spaces and quotes, and defaults to read-only",()=>{
 const setup={...fixture,platform:"win32",command:"C:\\Program Files\\Apply\\node.exe",args:["C:\\User's Files\\mcp.mjs"]};
 assert.ok(agentSetupCommand(setup,"codex",false).includes("User''s Files"));
 const toml=codexConfiguration(setup,false);
 assert.ok(toml.includes("[mcp_servers.apply.env]"));
 assert.ok(toml.includes("command = "+JSON.stringify(setup.command)));
 assert.ok(toml.includes('APPLY_MCP_WRITE = "0"'));
});
