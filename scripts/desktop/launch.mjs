import {fork,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const child=fork('dist/server.mjs',[],{cwd:root,env:{...process.env,APPLY_PORT:'43721'},silent:true});
child.stderr.resume();
child.stdout.on('data',()=>{});
child.once('message',msg=>{
 if(msg==='ready'||msg==='already-running'){
  spawn(process.platform==='darwin'?'/usr/bin/open':'xdg-open',['http://127.0.0.1:43721/'],{stdio:'ignore'}).unref();
 }
});
