import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,access,readdir,realpath} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

export async function smoke(tmp,installer){
 const win=process.platform==='win32',linux=process.platform==='linux';
 const root=await mkdtemp(join(tmpdir(),'apply-smoke-'));
 const port='44876';
 const base='http://127.0.0.1:'+port;
 let dir=join(tmp,'output');
 if(linux){
  // Headless CI without a desktop session. Check the actual DEB and run its bundled service.
  execFileSync('dpkg-deb',['-x',installer,join(root,'extracted')]);
  const opt=join(root,'extracted','opt');
  dir=join(opt,(await readdir(opt))[0]);
  await access(join(dir,'apply-desktop'));
  await access(join(dir,'chrome-sandbox'));
 }else if(win)dir=join(dir,'win-unpacked');
 else{
  const mac=(await readdir(dir)).find(name=>/^mac(-arm64)?$/.test(name));
  dir=join(dir,mac,'Apply.app','Contents');
 }
 const resources=join(dir,win||linux?'resources':'Resources');
 await access(join(resources,'app.asar'));
 const runtime=join(resources,'runtime');
 const notices=linux||win?dir:runtime;
 await access(join(notices,'LICENSE.electron.txt'));
 await access(join(notices,'LICENSES.chromium.html'));
 const executable=win?join(dir,'Apply.exe'):linux?join(runtime,'node'):join(dir,'MacOS','Apply');
 const env={...process.env,APPLY_DATA_DIR:join(root,'archive'),APPLY_PORT:port};
 const child=spawn(executable,linux?[join(runtime,'dist','server.mjs')]:[],{env,stdio:'ignore'});
 try{
  let res;
  for(let n=0;n<100;n++){
   assert.equal(child.exitCode,null,'App stopped during startup');
   res=await fetch(base).catch(()=>null);
   if(res)break;
   await delay(250);
  }
  assert.ok(res?.ok,'Local server did not start');
  const headers={cookie:res.headers.get('set-cookie').split(';')[0]};
  const config=await (await fetch(base+'/api/agent/setup',{headers})).json();
  assert.equal(config.env.APPLY_MCP_WRITE,'0');
  // macOS may canonicalize /var under /private/var when Node loads the entry point.
  assert.equal(await realpath(config.args[0]),await realpath(join(runtime,'dist','mcp.mjs')));
  assert.equal(await realpath(config.env.APPLY_DATA_DIR),await realpath(env.APPLY_DATA_DIR));
  await access(config.command);
  await access(config.args[0]);
  const workspace=await (await fetch(base+'/api/workspace',{headers})).json();
  assert.equal(workspace.applications.length,0);
  console.log('Packaged '+(linux?'Debian service':'Electron app')+' and MCP setup verified.');
 }finally{
  child.kill();
  // A graphical session may keep Electron alive while the runner tears down.
  const limit=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');},5000);
  child.once("exit",()=>clearTimeout(limit));
  limit.unref();
 }
}
