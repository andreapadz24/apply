import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {readdir,writeFile} from "node:fs/promises";
import {build} from "esbuild";
import {mkdir,cp,copyFile,rm,readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {pairDefine} from './pair-service.mjs';
const root=fileURLToPath(new URL("../",import.meta.url));
const out=resolve(root,"dist");
const version=JSON.parse(await readFile(resolve(root,"package.json"),"utf8")).version;
if(!out.startsWith(root)||!out.endsWith("dist"))throw Error("Invalid output path");
await rm(out,{recursive:true,force:true});await mkdir(resolve(out,"client"),{recursive:true});
await cp(resolve(root,"public"),resolve(out,"client"),{recursive:true});
await copyFile(resolve(root,"app/index.html"),resolve(out,"client/index.html"));
await cp(resolve(root,"drizzle"),resolve(out,"drizzle"),{recursive:true});
await cp(resolve(root,"geo"),resolve(out,"geo"),{recursive:true});
await build({absWorkingDir:root,entryPoints:["app/index.tsx"],bundle:true,outfile:"dist/client/app.js",platform:"browser",format:"esm",target:["es2022"],jsx:"automatic",minify:true,define:{...pairDefine,"process.env.NODE_ENV":JSON.stringify("production"),"__APPLY_MOBILE__":"false","__APPLY_VERSION__":JSON.stringify(version),"__APPLY_BUILD_ID__":JSON.stringify("")},external:["/fonts/*","/vendor/*"],legalComments:"linked"});
// Ship a sealed set of public files. The running app never walks any local
// directory to decide what will be sent to a cloud account.
execFileSync(process.execPath,[resolve(root,'scripts/build-mobile.mjs'),'--cloud-kit'],{stdio:'inherit'});
const template=resolve(out,'cloud-template'),kit={};
for(const entry of (await readdir(template,{recursive:true,withFileTypes:true})).filter(e=>e.isFile())){
 const file=resolve(entry.parentPath,entry.name);
 kit[file.slice(template.length+1).replaceAll('\\','/')]=(await readFile(file)).toString('base64');
}
for(const name of ['pair-service.mjs','cloud-store.mjs'])kit[name]=(await readFile(resolve(root,'server',name))).toString('base64');
const bytes=gzipSync(JSON.stringify(kit));
await writeFile(resolve(out,'cloud-kit.bin'),bytes);
await rm(template,{recursive:true,force:true});
const options={absWorkingDir:root,define:{...pairDefine,__CLOUD_DIGEST__:JSON.stringify(createHash("sha256").update(bytes).digest("hex"))},bundle:true,platform:"node",format:"esm",target:"node24",banner:{js:"import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);"},legalComments:"linked"};
await build({...options,alias:{"jsonc-parser":"jsonc-parser/lib/esm/main.js"},entryPoints:["server/index.ts"],outfile:"dist/server.mjs"});
const workflow=await readFile(resolve(root,"skills/apply-workflow/SKILL.md"),"utf8");
await build({...options,define:{...pairDefine,__APPLY_WORKFLOW__:JSON.stringify(workflow)},entryPoints:["server/mcp.ts"],outfile:"dist/mcp.mjs"});
console.log("Apply built in dist/ (local app and MCP)");
