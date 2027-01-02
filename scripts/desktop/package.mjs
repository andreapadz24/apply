import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {build,Platform} from 'electron-builder';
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
const payload=join(tmp,'runtime');
await mkdir(payload,{recursive:true});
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
if(!win)await chmod(node,0o755);
const tools=join(root,'scripts','desktop');
// The macOS distribution puts these beside Electron.app. Bundle them inside the installed app.
if(mac){
 const dist=join(tools,'node_modules/electron/dist');
 await cp(join(dist,'LICENSE'),join(payload,'LICENSE.electron.txt'));
 await cp(join(dist,'LICENSES.chromium.html'),join(payload,'LICENSES.chromium.html'));
}
const projectDir=join(tmp,'shell');
await mkdir(projectDir);
for(const file of ['main.cjs','preload.cjs'])await cp(join(tools,file),join(projectDir,file));
const repo=process.env.APPLY_GITHUB_PROJECT||'andreapadz24/apply';
const homepage='https://github.com/'+repo;
await writeFile(join(projectDir,'package.json'),JSON.stringify({
 name:'apply-desktop',version,main:'main.cjs',author:'Apply contributors',
 description:'Local job application tracker',license:'MIT',homepage
}));
const icon=join(root,'public/pwa/icon-512.png');
const electronVersion=JSON.parse(await readFile(join(tools,'package.json'),'utf8')).devDependencies.electron;
const built=await build({projectDir,publish:'never',targets:Platform.current().createTarget(win?'nsis':mac?'dmg':'deb'),config:{
 appId:'io.github.apply.desktop',productName:'Apply',electronVersion,
 electronDist:join(tools,'node_modules/electron/dist'),directories:{output:join(tmp,'output')},
 files:['main.cjs','preload.cjs','package.json'],asar:true,npmRebuild:false,publish:null,
 electronFuses:{runAsNode:false,enableNodeOptionsEnvironmentVariable:false,enableNodeCliInspectArguments:false,onlyLoadAppFromAsar:true,enableEmbeddedAsarIntegrityValidation:win||mac},
 extraResources:[{from:payload,to:'runtime'}],
 win:{icon},nsis:{oneClick:false,perMachine:false,deleteAppDataOnUninstall:false,createDesktopShortcut:true},
 mac:{icon,identity:'-',category:'public.app-category.productivity',extendInfo:{NSCameraUsageDescription:'Scan an Apply device pairing code.'}},
 linux:{icon,category:'Office',executableName:'apply-desktop',maintainer:'Apply contributors <noreply@github.com>'}
}});
const packages=built.filter(p=>p.endsWith(win?'.exe':mac?'.dmg':'.deb'));
if(packages.length!==1)throw Error('Missing or ambiguous desktop package');
await cp(packages[0],output);
await writeFile(output+'.sha256',createHash('sha256').update(await readFile(output)).digest('hex')+'  '+output.slice(out.length+1)+'\n');
if(process.env.CI==='true')await (await import('./smoke.mjs')).smoke(tmp,output);
console.log(output);
