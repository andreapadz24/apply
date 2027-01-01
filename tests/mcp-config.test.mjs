import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
test("MCP configuration pins the same private data directory even with a limited host environment",()=>{
 const target=join(tmpdir(),"apply-config-fixture");
 const run=spawnSync(process.execPath,["scripts/mcp-config.mjs","--data-dir",target],{encoding:"utf8",env:{...process.env,FAKE_SENSITIVE_ENV:"not-for-the-agent"}});
 assert.equal(run.status,0,run.stderr);
 const env=JSON.parse(run.stdout).mcpServers.apply.env;
 assert.equal(env.APPLY_DATA_DIR,resolve(target));assert.equal(env.APPLY_MCP_WRITE,"0");
 assert.equal(process.platform==="win32"?env.TEMP:env.TMPDIR,tmpdir());
 assert.equal(env.FAKE_SENSITIVE_ENV,undefined);
 const normal=spawnSync(process.execPath,["scripts/mcp-config.mjs","--write"],{encoding:"utf8",env:{...process.env,APPLY_DATA_DIR:target}});
 assert.equal(normal.status,0,normal.stderr);
 assert.equal(JSON.parse(normal.stdout).mcpServers.apply.env.APPLY_MCP_WRITE,"1");
 assert.equal(JSON.parse(normal.stdout).mcpServers.apply.env.APPLY_DATA_DIR,resolve(target));
});
