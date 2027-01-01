import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync, lstatSync, realpathSync, openSync, closeSync } from "node:fs";
import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { homedir, platform, tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

export const LOCAL_OWNER="local-owner";
export function defaultDataDir(){
 const home=homedir();
 return platform()==="win32"?join(process.env.LOCALAPPDATA||join(home,"AppData","Local"),"Apply"):platform()==="darwin"?join(home,"Library","Application Support","Apply"):join(process.env.XDG_DATA_HOME||join(home,".local","share"),"apply");
}
function lstatIfPresent(path:string){
 try{return lstatSync(path);}
 catch(error){if((error as NodeJS.ErrnoException).code==="ENOENT")return undefined;throw error;}
}
function regularDirectory(path:string){
 const info=lstatIfPresent(path);
 if(!info?.isDirectory()||info.isSymbolicLink())throw new Error("Apply requires a real local directory, not a symlink.");
 return info;
}
function privateDirectory(path:string){
 const info=regularDirectory(path);
 if(process.platform!=="win32"&&(info.mode&0o077)!==0)throw new Error("Apply's data folder must be private (mode 0700). Choose a private directory or adjust its permissions yourself.");
}
function ensureDirectory(path:string){
 if(!lstatIfPresent(path))mkdirSync(path,{mode:0o700});
 return regularDirectory(path);
}
function checkedStoragePath(candidate:string,root:string){
 // Walk every subdirectory from the trusted, canonical home/temp root.
 // Existing symlinks/junctions and special paths are never followed.
 let cursor=realpathSync.native(root);
 for(const segment of relative(root,candidate).split(sep)){
  if(!segment||segment==="."||segment===".."||segment!==basename(segment)||/[<>:"|?*\x00-\x1f]/.test(segment))throw new Error("Invalid Apply data folder component.");
  cursor=join(cursor,basename(segment));
  ensureDirectory(cursor);
 }
 privateDirectory(cursor);
 // If an explicit path points at an unrelated existing directory, never
 // chmod it, overwrite it, or create a database alongside unrelated data.
 const entries=readdirSync(cursor);
 if(!entries.includes("apply.sqlite")&&entries.some(e=>e!=="files"))throw new Error("Select an empty dedicated directory for Apply.");
 return cursor;
}
function chooseDataDirectory(){
 const explicit=process.env.APPLY_DATA_DIR;
 if(explicit&&!isAbsolute(explicit))throw new Error("APPLY_DATA_DIR must be an absolute path.");
 const candidate=resolve(explicit||defaultDataDir());
 const home=resolve(homedir()),temp=resolve(tmpdir());
 // Normalized path + separator-bounded root check prevents traversal and
 // prevents selecting a filesystem root or an unrelated user's directory.
 // macOS exposes /var and /private/var as aliases. Only the exact
 // trusted root may be canonicalized; every child segment is still checked.
 const roots=new Set([home,temp]);
 for(const root of [home,temp]){try{roots.add(realpathSync.native(root));}catch{}}
 for(const root of roots)if(candidate.startsWith(root+sep))return checkedStoragePath(candidate,root);
 throw new Error("Choose a dedicated Apply data folder inside your home directory (or OS temp for tests).");
}
const dataDir=chooseDataDirectory(),fileRoot=join(dataDir,"files"),dbPath=join(dataDir,"apply.sqlite");
export function localDataPath(){return dataDir;}
ensureDirectory(fileRoot);privateDirectory(fileRoot);
for(const category of ["documents","logos"]){const path=join(fileRoot,category);ensureDirectory(path);privateDirectory(path);}
function checkRegularFile(path:string){
 const s=lstatIfPresent(path);
 if(s&&(!s.isFile()||s.isSymbolicLink()))throw new Error("Apply refuses symlinked or non-regular storage files.");
 return s;
}
for(const filename of ["apply.sqlite","apply.sqlite-wal","apply.sqlite-shm","apply.sqlite-journal"])checkRegularFile(join(dataDir,filename));
// Create new database files with restrictive permissions; never chmod a
// pre-existing user-selected path or a symlink.
if(!checkRegularFile(dbPath)){const fd=openSync(dbPath,"wx",0o600);closeSync(fd);}
if(process.platform!=="win32"&&(checkRegularFile(dbPath)!.mode&0o077)!==0)throw new Error("Apply database must be private (mode 0600).");
export const sqlite=new DatabaseSync(dbPath);
sqlite.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000; PRAGMA synchronous=FULL;");
const migrations=join(dirname(fileURLToPath(import.meta.url)),"drizzle");
sqlite.exec("CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
sqlite.exec("BEGIN IMMEDIATE");
try{
 for(const file of readdirSync(migrations).filter(f=>/^\d+.*\.sql$/.test(f)).sort()){
  if(sqlite.prepare("SELECT 1 FROM local_migrations WHERE name=?").get(file))continue;
  sqlite.exec(readFileSync(join(migrations,file),"utf8"));
  sqlite.prepare("INSERT INTO local_migrations(name,applied_at) VALUES (?,?)").run(file,new Date().toISOString());
 }
 sqlite.exec("COMMIT");
}catch(error){sqlite.exec("ROLLBACK");throw error;}

type D1Row=Record<string,unknown>;
type SqlResult={success:true;results:D1Row[];meta:{changes:number;last_row_id:number}};
class Statement {
 constructor(readonly query:string,readonly values:SQLInputValue[]=[]){}
 bind(...args:unknown[]){return new Statement(this.query,args.map(v=>typeof v==="boolean"?Number(v):v===undefined?null:v) as SQLInputValue[]);}
 exec(raw=false):SqlResult {
   const stmt=sqlite.prepare(this.query);stmt.setReturnArrays(raw);
   if(stmt.columns().length){
     const rows=stmt.all(...this.values) as unknown as D1Row[];
     const meta=sqlite.prepare("SELECT changes() AS changes,last_insert_rowid() AS last_row_id").get()!;
     return {success:true,results:rows,meta:{changes:Number(meta.changes),last_row_id:Number(meta.last_row_id)}};
   }
   const r=stmt.run(...this.values);
   return {success:true,results:[],meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};
 }
 async all(){return this.exec();}
 async run(){return this.exec();}
 async raw(){return this.exec(true).results as unknown as unknown[][];}
 async first<T=Record<string,unknown>>(column?:string):Promise<T|null>{const row=this.exec().results[0];return row==null?null:(column===undefined?row:row[column]) as T;}
}
export function transaction<T>(fn:()=>T):T {
 sqlite.exec("BEGIN IMMEDIATE");
 try{const result=fn();sqlite.exec("COMMIT");return result;}catch(e){sqlite.exec("ROLLBACK");throw e;}
}
const DB={prepare:(query:string)=>new Statement(query),batch:async(statements:Statement[])=>transaction(()=>statements.map(s=>s.exec()))};

function pathFor(key:string){
 // Storage keys are server-generated UUIDs, never paths provided by an agent.
 if(!/^(?:documents|logos)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key))throw new Error("Invalid private file key");
 const path=resolve(fileRoot,key);const rel=relative(fileRoot,path);
 if(rel.startsWith(".."+sep)||rel===".."||isAbsolute(rel))throw new Error("Invalid private file path");
 const parent=dirname(path);privateDirectory(parent);checkRegularFile(path);checkRegularFile(path+".mime");
 return path;
}
const BUCKET={
 async put(key:string,file:Blob,options?:{httpMetadata?:{contentType?:string}}){
  const path=pathFor(key);
  const tmp=path+"."+randomUUID()+".tmp";
  const bytes=new Uint8Array(await file.arrayBuffer());await writeFile(tmp,bytes,{mode:0o600,flag:"wx"});
  try{await rename(tmp,path);}catch(e){await unlink(tmp).catch(()=>{});throw e;}
  // Formats are verified on write; keep MIME next to bytes.
  await writeFile(path+".mime",options?.httpMetadata?.contentType||"application/octet-stream",{mode:0o600});
 },
 async get(key:string){
  const path=pathFor(key);
  try{
   const bytes=await readFile(path);const mime=await readFile(path+".mime","utf8").catch(()=>"application/octet-stream");
   const body=Uint8Array.from(bytes).buffer;
   return {body,size:bytes.length,httpMetadata:{contentType:mime},arrayBuffer:async()=>body.slice(0)};
  }catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return null;throw e;}
 },
 async delete(key:string){const path=pathFor(key);await Promise.all([path,path+".mime"].map(f=>unlink(f).catch(e=>{if(e.code!=="ENOENT")throw e;})));},
};
export const env={DB,BUCKET};
