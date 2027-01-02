// Small portable ZIP creator: uses only Node.js built-ins, no platform-specific zip command.
import {readdir,readFile,writeFile,mkdir,lstat} from "node:fs/promises";
import {resolve,relative,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {crc32,deflateRawSync} from "node:zlib";

if(process.env.APPLY_TEST_RELAY==='1')throw Error('Test relay builds cannot be released.');
const root=fileURLToPath(new URL("../",import.meta.url));
const release=resolve(root,"release");
const version=JSON.parse(await readFile(resolve(root,"package.json"),"utf8")).version;
if(!/^\d+\.\d+\.\d+(?:-beta\.[1-9]\d*)?$/.test(version))throw Error("Invalid release version.");
const plugin=JSON.parse(await readFile(resolve(root,"dist/plugin/plugin.json"),"utf8"));
if(plugin.version!==version)throw Error("Plugin version mismatch. Rebuild the plugin.");
await mkdir(release,{recursive:true});
const normalize=(p)=>p.split(sep).join("/");
const forbidden=/(?:^|\/)(?:\.git|\.openai|node_modules|data|release)(?:\/|$)|\.(?:sqlite(?:-wal|-shm)?|db|pdf|docx|pem|key|p12|pfx|zip|apply)$/i;
async function collect(base,paths){
 const files=[];
 async function visit(abs){
  const info=await lstat(abs),name=normalize(relative(base,abs));
  if(name==="scripts/desktop/node_modules")return;
  if(!name||name.startsWith("../")||forbidden.test(name))throw Error("Unsafe package entry: "+name);
  if(info.isSymbolicLink())throw Error("Symlink in release: "+name);
  if(info.isDirectory()){for(const item of await readdir(abs))await visit(resolve(abs,item));}
  else if(info.isFile())files.push({abs,name});else throw Error("Unexpected entry: "+name);
 }
 for(const p of paths)await visit(resolve(base,p));
 return files.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
}
function zipHeaders(name,bytes,compressed,offset){
 const local=Buffer.alloc(30),central=Buffer.alloc(46),checksum=crc32(bytes);
 // UTF-8 filenames, raw deflate; stable DOS timestamp 1980-01-01. No extra fields.
 const writeShared=(b,at)=>{b.writeUInt16LE(0x0800,at);b.writeUInt16LE(8,at+2);b.writeUInt16LE(0,at+4);b.writeUInt16LE(0x21,at+6);b.writeUInt32LE(checksum,at+8);b.writeUInt32LE(compressed.length,at+12);b.writeUInt32LE(bytes.length,at+16);b.writeUInt16LE(name.length,at+20);};
 local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);writeShared(local,6);
 central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(0x0314,4);central.writeUInt16LE(20,6);writeShared(central,8);
 central.writeUInt32LE(((name.toString("utf8").endsWith(".sh")?0o100755:0o100644)*65536)>>>0,38);
 central.writeUInt32LE(offset,42);
 return {local,central};
}
const sums=[];
async function zip(label,base,paths){
 const list=await collect(base,paths);
 if(list.length>65535)throw Error("ZIP64 not supported");
 const local=[],central=[];let offset=0,centralSize=0;
 for(const f of list){
  const bytes=await readFile(f.abs),compressed=deflateRawSync(bytes,{level:7}),name=Buffer.from(f.name,"utf8");
  if(name.length>65535||offset+bytes.length>0xffffffff)throw Error("Release is too large");
  const h=zipHeaders(name,bytes,compressed,offset);
  local.push(h.local,name,compressed);central.push(h.central,name);offset+=h.local.length+name.length+compressed.length;centralSize+=h.central.length+name.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(list.length,8);end.writeUInt16LE(list.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
 const out=Buffer.concat([...local,...central,end]);
 const filename="Apply-"+version+"-"+label+".zip";
 await writeFile(resolve(release,filename),out);
 sums.push(createHash("sha256").update(out).digest("hex")+"  "+filename);
 console.log(filename+": "+list.length+" files; "+out.length+" bytes");
}
const common=["README.md","README.it.md","LICENSE","SECURITY.md","AUTHORS.md","THIRD_PARTY.md","CHANGELOG.md","start-apply.cmd","start-apply.sh"];
const source=[...common,".gitignore",".gitattributes",".github","AGENTS.md","CONTRIBUTING.md","CODE_OF_CONDUCT.md","SUPPORT.md","CITATION.cff","app","assets","db","docs","drizzle","geo","lib","public","scripts","server","skills","tests","mcp.json","plugin.json","package-lock.json","package.json","tsconfig.json"];
await zip("source",root,source);
const legal=(await readdir(resolve(root,"dist"))).filter(n=>n.endsWith(".LEGAL.txt")).map(n=>"dist/"+n);
await zip("local",root,[...common,"AGENTS.md","docs","scripts/mcp-config.mjs","skills","dist/client","dist/drizzle","dist/geo","dist/THIRD_PARTY_NOTICES.txt","dist/server.mjs","dist/mcp.mjs","dist/cloud-kit.bin",...legal]);
const pluginRoot=resolve(root,"dist/plugin");
await zip("agent-plugin",pluginRoot,await readdir(pluginRoot));
const mobileRoot=resolve(root,"dist/mobile");
await zip("mobile-web",mobileRoot,await readdir(mobileRoot));
await writeFile(resolve(release,"SHA256SUMS.txt"),sums.sort().join("\n")+"\n");
