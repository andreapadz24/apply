import initSqlJs,{type Database,type SqlValue,type SqlJsStatic} from 'sql.js';
// Browser bundle aliases the desktop SQLite/filesystem adapter to this one.
// A single request runs at a time; each successful write publishes DB and
// changed private blobs atomically using generation compare-and-swap in IDB.
declare const __APPLY_MIGRATIONS__: ReadonlyArray<[string,string]>;
export const LOCAL_OWNER='local-owner';
declare const BUILD_ID:string;
let sqlModule:Promise<SqlJsStatic>|undefined,archive:Promise<IDBDatabase>|undefined;
const scope=()=>new URL('./',globalThis.location.href);
function sql(){return sqlModule??=(async()=>{const cache=await caches.open('apply-static-'+BUILD_ID);const response=await cache.match(new URL('sql-wasm-browser.wasm',scope()));if(!response)throw Error('Missing local SQLite engine');return initSqlJs({wasmBinary:await response.arrayBuffer()});})().catch(e=>{sqlModule=undefined;throw e;});}
function idb(){return archive??=new Promise<IDBDatabase>((resolve,reject)=>{
 const open=indexedDB.open('apply-local-archive-v1',1);
 open.onupgradeneeded=()=>{open.result.createObjectStore('meta');open.result.createObjectStore('files');};
 open.onsuccess=()=>{const db=open.result;db.onversionchange=()=>{db.close();archive=undefined;};resolve(db);};open.onerror=()=>{archive=undefined;reject(open.error);};
});}
function value<T>(req:IDBRequest<T>):Promise<T>{return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
type Meta={generation:number;bytes:Uint8Array};type StoredFile={data:ArrayBuffer;mime:string};
type Context={db:Database;generation:number;files:Map<string,StoredFile|null>;dirty:boolean};
let context:Context|undefined;
function ctx(){if(!context)throw Error('Storage request is not active');return context;}
let chain:Promise<unknown>=Promise.resolve();
const enqueue=<T>(fn:()=>Promise<T>):Promise<T>=>{const p=chain.then(fn,fn);chain=p.catch(()=>{});return p;};
async function readFile(key:string):Promise<StoredFile|null>{const local=ctx().files;if(local.has(key))return local.get(key)??null;const db=await idb();return (await value(db.transaction('files','readonly').objectStore('files').get(key)))??null;}
function validateKey(key:string){if(!/^(?:documents|logos)\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key))throw Error('Invalid local file key');}
async function commit(c:Context){
 const db=await idb(),bytes=c.db.export();
 await new Promise<void>((resolve,reject)=>{
  const t=db.transaction(['meta','files'],'readwrite'),meta=t.objectStore('meta'),files=t.objectStore('files');let conflict=false;
  t.oncomplete=()=>resolve();t.onabort=()=>reject(conflict?new Error('Apply archive changed in another session'):t.error??new Error('Storage write failed'));t.onerror=()=>{};
  const get=meta.get('archive');get.onsuccess=()=>{const generation=(get.result as Meta|undefined)?.generation??0;if(generation!==c.generation){conflict=true;t.abort();return;}for(const [key,file] of c.files)file?files.put(file,key):files.delete(key);meta.put({generation:generation+1,bytes},'archive');};
 });
}
function migrate(db:Database){db.run('PRAGMA foreign_keys=ON');db.run('CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');let changed=false;db.run('BEGIN IMMEDIATE');try{for(const[name,script]of __APPLY_MIGRATIONS__){const exists=db.exec('SELECT 1 FROM local_migrations WHERE name=?',[name]);if(exists.length&&exists[0].values.length)continue;db.run(script);db.run('INSERT INTO local_migrations(name,applied_at) VALUES (?,?)',[name,new Date().toISOString()]);changed=true;}db.run('COMMIT');return changed;}catch(e){db.run('ROLLBACK');throw e;}}
export function browserStorageRequest(run:()=>Promise<Response>,write:boolean):Promise<Response>{return enqueue(async()=>{
 let db:Database|undefined;
 try{const [SQL,storage]=await Promise.all([sql(),idb()]);const meta=await value(storage.transaction('meta','readonly').objectStore('meta').get('archive')) as Meta|undefined;
  db=new SQL.Database(meta?.bytes);const c:Context={db,generation:meta?.generation??0,files:new Map(),dirty:false};context=c;const migrated=migrate(db);const response=await run();
  if(response.ok&&(migrated||c.dirty))await commit(c);
  return response;
 }catch(e){if(e instanceof DOMException&&e.name==='QuotaExceededError')return Response.json({error:'Spazio insufficiente. Libera spazio e riprova.'},{status:507});const conflict=e instanceof Error&&e.message==='Apply archive changed in another session';return Response.json({error:conflict?'I dati sono cambiati in un’altra sessione. Riprova.':'Archivio locale non disponibile. I dati precedenti sono stati conservati.'},{status:conflict?409:500,headers:{'Cache-Control':'private, no-store'}});}finally{context=undefined;db?.close();}
});}
type Row=Record<string,SqlValue>;type Result={success:true;results:Row[];meta:{changes:number;last_row_id:number}};
class Statement{
 constructor(readonly query:string,readonly values:SqlValue[]=[]){ }
 bind(...args:unknown[]){return new Statement(this.query,args.map(v=>typeof v==='boolean'?Number(v):v===undefined?null:v) as SqlValue[]);}
 exec(raw=false):Result{const {db}=ctx();const stmt=db.prepare(this.query);const rows:unknown[]=[];try{stmt.bind(this.values);while(stmt.step())rows.push(raw?stmt.get():stmt.getAsObject());}finally{stmt.free();}const change=db.getRowsModified();if(change>0&&!/^\s*(?:SELECT|PRAGMA|EXPLAIN)\b/i.test(this.query))ctx().dirty=true;const rowid=db.exec('SELECT last_insert_rowid()')[0]?.values[0]?.[0];return {success:true,results:rows as Row[],meta:{changes:change,last_row_id:Number(rowid??0)}};}
 async all(){return this.exec();} async run(){return this.exec();} async raw(){return this.exec(true).results as unknown as unknown[][];}
 async first<T=Row>(column?:string):Promise<T|null>{const row=this.exec().results[0];return row==null?null:(column===undefined?row:row[column]) as T;}
}
// Same synchronous transaction interface used by desktop answer mutations.
// Each browser request owns a private SQLite instance; IDB CAS protects the final commit.
export function transaction<T>(fn:()=>T):T{const {db}=ctx();db.run('BEGIN IMMEDIATE');try{const result=fn();db.run('COMMIT');return result;}catch(e){db.run('ROLLBACK');throw e;}}
export const sqlite={prepare:(query:string)=>({
 get:(...values:unknown[])=>new Statement(query).bind(...values).exec().results[0],
 all:(...values:unknown[])=>new Statement(query).bind(...values).exec().results,
 run:(...values:unknown[])=>({changes:new Statement(query).bind(...values).exec().meta.changes}),
})};
const DB={prepare:(query:string)=>new Statement(query),batch:async(statements:Statement[])=>transaction(()=>statements.map(s=>s.exec()))};
const BUCKET={
 async put(key:string,file:Blob,options?:{httpMetadata?:{contentType?:string}}){validateKey(key);ctx().files.set(key,{data:await file.arrayBuffer(),mime:options?.httpMetadata?.contentType||'application/octet-stream'});ctx().dirty=true;},
 async get(key:string){validateKey(key);const data=await readFile(key);return data?{body:data.data,size:data.data.byteLength,httpMetadata:{contentType:data.mime},arrayBuffer:async()=>data.data.slice(0)}:null;},
 async delete(key:string){validateKey(key);ctx().files.set(key,null);ctx().dirty=true;},
};
export const env={DB,BUCKET};
