import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {cp,readFile,writeFile,mkdir,mkdtemp,chmod,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {distribution} from '../distribution.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const {platform,arch}=process;
const version=JSON.parse(await readFile(join(root,'package.json'),'utf8')).version;
if(!/^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(version)||!['arm64','x64'].includes(arch))throw Error('Unsupported package');
if(process.env.APPLY_TEST_RELAY)throw Error('Build from a GitHub project without a test relay');
const config=distribution(process.env);
const app=await readFile(join(root,'dist/client/app.js'),'utf8');
const server=await readFile(join(root,'dist/server.mjs'),'utf8');
if(!config.endpoint&&[server,app].some(s=>/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev/i.test(s)))throw Error('Unexpected cloud in manual package');
if(!app.includes(config.mobile)||(config.endpoint&&(!app.includes(config.endpoint)||!server.includes(config.endpoint)))||app.includes('ws://127.0.0.1:49782'))
 throw Error('Rebuild with the correct personal configuration');
const tmp=await mkdtemp(join(tmpdir(),'apply-package-'));
const out=join(root,'dist','installers');
await mkdir(out,{recursive:true});
const mac=platform==='darwin',win=platform==='win32';
const payload=join(tmp,mac?'image/Apply.app/Contents/MacOS':win?'files':'deb/opt/apply');
await mkdir(payload,{recursive:true});
const run=(exe,args,cwd=tmp)=>execFileSync(exe,args,{cwd,stdio:'inherit'});
// Fixed inputs only. Never copy the project root, working directory or a data folder.
const files=['LICENSE','THIRD_PARTY.md','dist/THIRD_PARTY_NOTICES.txt','dist/server.mjs','dist/mcp.mjs','dist/cloud-kit.bin','dist/client','dist/drizzle','dist/geo'];
for(const name of await readdir(join(root,'dist')))if(name.endsWith('.LEGAL.txt'))files.push('dist/'+name);
for(const file of files)await cp(join(root,file),join(payload,file),{recursive:true,filter:async src=>{
 const info=await lstat(src);
 if(info.isSymbolicLink()||!info.isFile()&&!info.isDirectory()||/\.(?:db|sqlite|apply|pdf|key|pem|docx|env)$/i.test(src))throw Error('Invalid package input');
 return true;
}});
const node=join(payload,win?'node.exe':'node');
await cp(process.execPath,node);
const license=await fetch('https://raw.githubusercontent.com/nodejs/node/'+process.version+'/LICENSE');
if(!license.ok)throw Error('Missing Node.js license');
const text=await license.text();
if(!text.includes('Permission is hereby granted')||!text.includes('Node.js'))throw Error('Invalid Node.js license');
await writeFile(join(payload,'NODE-LICENSE.txt'),text);
const output=join(out,'Apply-'+version+'-'+platform+'-'+arch+(win?'-Setup.exe':mac?'.dmg':'.deb'));
if(win){
 const csc=join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe');
 const compile=(source,dest,extra=[])=>run(csc,['/nologo','/target:winexe','/platform:anycpu','/optimize+','/win32icon:'+join(payload,'dist/client/favicon.ico'),'/out:'+dest,...extra,join(root,'scripts','desktop',source+'.cs')]);
 compile('Apply',join(payload,'Apply.exe'));
 const zip=join(tmp,'payload.zip');
 run(join(process.env.SystemRoot,'System32','tar.exe'),['-a','-cf',zip,...await readdir(payload)],payload);
 compile('Setup',output,['/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll','/resource:'+zip+',Payload']);
}else{
 await chmod(node,0o755);
 await cp(join(root,'scripts/desktop/launch.mjs'),join(payload,'launch.mjs'));
 const launch=join(payload,'Apply');
 await writeFile(launch,'#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nunset NODE_OPTIONS\nexec ./node launch.mjs\n',{mode:0o755});
 if(mac){
  await writeFile(resolve(payload,'../Info.plist'),'<plist version="1.0"><dict><key>CFBundleExecutable</key><string>Apply</string><key>CFBundleName</key><string>Apply</string><key>CFBundleIdentifier</key><string>io.github.apply.desktop</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>'+version.split('-')[0]+'</string></dict></plist>');
  run('hdiutil',['create','-volname','Apply','-srcfolder',join(tmp,'image'),'-format','UDZO',output]);
 }else if(platform==='linux'){
  const base=join(tmp,'deb');
  await mkdir(join(base,'DEBIAN'));
  await mkdir(join(base,'usr/share/applications'),{recursive:true});
  await writeFile(join(base,'DEBIAN/control'),'Package: apply-desktop\nVersion: '+version.replace('-beta.','~beta.')+'\nArchitecture: '+(arch==='x64'?'amd64':'arm64')+'\nMaintainer: Apply contributors <noreply@github.com>\nDepends: xdg-utils, libc6, libstdc++6\nDescription: Apply local career tracker\n');
  await writeFile(join(base,'usr/share/applications/apply.desktop'),'[Desktop Entry]\nType=Application\nName=Apply\nExec=/opt/apply/Apply\nIcon=/opt/apply/dist/client/pwa/icon-192.png\nCategories=Office;\nTerminal=false\n');
  run('dpkg-deb',['--root-owner-group','--build',base,output]);
 }else throw Error('Unsupported OS');
}
await writeFile(output+'.sha256',createHash('sha256').update(await readFile(output)).digest('hex')+'  '+output.slice(out.length+1)+'\n');
console.log(output);
