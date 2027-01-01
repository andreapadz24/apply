import {readFile,readdir,stat,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const notices=[];
async function visitModules(dir){
 for(const e of await readdir(dir,{withFileTypes:true}).catch(()=>[])){
  if(!e.isDirectory()||e.name.startsWith("."))continue;
  const path=join(dir,e.name);if(e.name.startsWith("@")){await visitModules(path);continue;}
  const manifest=await readFile(join(path,"package.json"),"utf8").catch(()=>null);if(!manifest)continue;
  const p=JSON.parse(manifest);
  const files=(await readdir(path)).filter(n=>/^(license|licence|copying|notice)(\b|[._-])/i.test(n));
  const licenseTexts=[];
  for(const name of files){const f=join(path,name);if((await stat(f)).isFile())licenseTexts.push(name+"\n"+await readFile(f,"utf8"));}
  notices.push({key:p.name+"@"+p.version,license:p.license??"See upstream",texts:licenseTexts});
  if(await stat(join(path,"node_modules")).then(s=>s.isDirectory()).catch(()=>false))await visitModules(join(path,"node_modules"));
 }
}
await visitModules(resolve(root,"node_modules"));
const byKey=new Map(notices.map(n=>[n.key,n]));
const text=["# Third-party notices","Apply uses third-party software under its respective licenses. This list includes installed dependency notices, including development-only dependencies. Brand names identify products; no third-party brand logo catalogue is redistributed.","The vendored PDF.js and fonts carry their license files in public/vendor/pdfjs and public/fonts.",...[...byKey.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(n=>"\n---\n"+n.key+" — "+n.license+"\n"+n.texts.join("\n\n"))].join("\n");
await writeFile(resolve(root,"dist/THIRD_PARTY_NOTICES.txt"),text);
console.log("Third-party dependency notices: "+byKey.size);
