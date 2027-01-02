import {test} from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {mkdtemp,readFile,writeFile,mkdir,realpath,rm,link} from "node:fs/promises";
import {connectAgent} from "../server/agent-connect.ts";
import {codexConfiguration} from "../lib/apply/agent-setup.ts";

async function profile(t){
 const home=await mkdtemp(join(await realpath(tmpdir()),"apply-client-"));
 t.after(()=>rm(home,{recursive:true,force:true}));
 for(const key of ["CODEX_HOME","CLAUDE_CONFIG_DIR","APPDATA","GEMINI_CLI_HOME"]){
  const before=process.env[key];process.env[key]=home;
  t.after(()=>{if(before===undefined)delete process.env[key];else process.env[key]=before;});
 }
 const setup={platform:"win32",command:join(home,"test runtime"),args:[join(home,"mcp.mjs")],env:{APPLY_DATA_DIR:join(home,"fixture")}};
 const paths={codex:join(home,"config.toml"),claude:join(home,"Claude","claude_desktop_config.json"),
  "claude-code":join(home,".claude.json"),gemini:join(home,".gemini","settings.json")};
 const run=(client,action="connect",write=false,expected=null,probe=async()=>({tools:25}))=>
  connectAgent({client,action,write,expected},setup,probe);
 return {paths,run,setup};
}
test("Desktop setup preserves other clients and shares Dot permissions with Codex",async t=>{
 const {paths,run}=await profile(t);
 for(const [client,path] of Object.entries(paths)){
  const toml=client==="codex";
  const original=toml?'# personal preferences\n[mcp_servers.extra]\ncommand = "example"\n':
   JSON.stringify({theme:"blue",mcpServers:{extra:{command:"example"}}},null,2);
  if(client==="claude"||client==="gemini")await mkdir(join(path,".."));
  await writeFile(path,original);
  assert.deepEqual(await run(client,"status"),{state:"ready"});
  assert.deepEqual(await run(toml?"dot":client),{state:"configured",write:false,tools:25});
  assert.equal((await run(client,"status")).write,false);
  assert.equal((await run(client,"connect",true,null)).state,"conflict");
  assert.equal((await run(client,"connect",true,false)).write,true);
  assert.equal((await run(client,"status")).write,true);
  assert.match(await readFile(path,"utf8"),/APPLY_MCP_WRITE.*1/);
  assert.deepEqual(await run(client,"disconnect",false,true),{state:"ready"});
  const after=await readFile(path,"utf8");
  if(toml)assert.equal(after,original);
  else assert.deepEqual(JSON.parse(after),JSON.parse(original));
 }
});
test("A failed probe, conflicting configuration or stale file never authorizes replacement",async t=>{
 const {paths,run,setup}=await profile(t);
 const file=paths["claude-code"];
 assert.equal((await run("dot","connect",false,null,async()=>{throw Error();})).state,"error");
 await assert.rejects(readFile(paths.codex),{code:"ENOENT"});
 for(const text of ['{"a":1,"a":2}','{','[]','{"mcpServers":{"apply":{"command":"unrelated"}}}']){
  await writeFile(file,text);
  assert.deepEqual(await run("claude-code"),{state:"conflict"});
  assert.equal(await readFile(file,"utf8"),text);
 }
 await writeFile(file,"{}");
 const edit=async()=>{await writeFile(file,'{"edited":true}');return {tools:25};};
 assert.equal((await run("claude-code","connect",false,null,edit)).state,"conflict");
 assert.equal(await readFile(file,"utf8"),'{"edited":true}');
 await link(file,paths.codex);
 assert.equal((await run("claude-code")).state,"conflict");
 assert.equal((await run("../../other")).state,"conflict");
 const {run:again,paths:other}=await profile(t);
 const custom=codexConfiguration(setup,false)+"\n[unrelated]\nname = 'keep'\n";
 await writeFile(other.codex,custom);
 assert.equal((await again("codex")).state,"conflict");
 assert.equal(await readFile(other.codex,"utf8"),custom);
});
test("First use and removal work without any preexisting assistant settings",async t=>{
 const {run}=await profile(t);
 for(const client of ["dot","claude","claude-code","gemini"]){
  assert.equal((await run(client)).state,"configured");
  assert.equal((await run(client,"disconnect",false,false)).state,"ready");
  assert.equal((await run(client,"status")).state,"ready");
 }
});
