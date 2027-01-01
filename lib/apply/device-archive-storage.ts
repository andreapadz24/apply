import {env} from '../../server/local-storage';
import {ApplyError,checkedMime} from './storage';
import {careerProfileSchema} from './profile-validation';
import {mergeDeviceArchives,answerArchiveValid,rowKey,snapshotFingerprint,type DeviceArchive,type PortableRow,type SyncFingerprint} from './device-sync';
const MAX=48*1024*1024,MAX_ROWS=25000;
const insertOrder=['career_workspaces','applications','document_versions','career_profiles','application_events','application_documents','document_inline_files','agent_changes','agent_thread_links','application_answers'];
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fileKey=/^(documents|logos)\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function asBase64(bytes:Uint8Array){let out='';for(let i=0;i<bytes.length;i+=0x8000)out+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(out);}
const bad=()=>new ApplyError(400,'Archivio dispositivo non valido o incompatibile.');
async function tables(){const r=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();const names=new Set(r.results.map(row=>String(row.name)));return insertOrder.filter(t=>names.has(t));}
export async function deviceIdentity(){const s=await env.DB.prepare('SELECT generation,device_id FROM device_sync_meta WHERE id=1').first<{generation:number;device_id:string|null}>();if(!s)throw Error('Missing device sync migration');if(!s.device_id){await env.DB.prepare('UPDATE device_sync_meta SET device_id=? WHERE id=1 AND device_id IS NULL').bind(crypto.randomUUID()).run();return deviceIdentity();}return {generation:s.generation,deviceId:s.device_id};}
function references(archive:DeviceArchive){const keys=new Map<string,{size?:number;mime?:string}>();for(const d of archive.tables.document_versions??[]){if(typeof d.storage_key==='string'&&!d.storage_key.startsWith('inline/')){if(!fileKey.test(d.storage_key)||typeof d.size!=='number'||typeof d.mime!=='string')throw bad();keys.set(d.storage_key,{size:d.size,mime:d.mime});}}for(const a of archive.tables.applications??[]){if(typeof a.logo_key==='string'){if(!fileKey.test(a.logo_key))throw bad();keys.set(a.logo_key,{});}}return keys;}
export async function deviceSnapshot(peer?:string){if(peer&&!UUID.test(peer))throw bad();const start=await deviceIdentity(),archive:DeviceArchive={format:1,tables:{},files:{}};for(const t of await tables()){const r=await env.DB.prepare('SELECT * FROM '+t).all();archive.tables[t]=r.results as PortableRow[];}
 if(Object.values(archive.tables).reduce((sum,rows)=>sum+rows.length,0)>MAX_ROWS)throw new ApplyError(413,'Archivio troppo grande.');
 let total=0;for(const [key,details]of references(archive)){const object=await env.BUCKET.get(key);if(!object)throw new ApplyError(409,'Manca un file nell’archivio. La sincronizzazione è stata fermata.');const data=new Uint8Array(await object.arrayBuffer());if(details.size!==undefined&&details.size!==data.byteLength)throw bad();total+=data.byteLength;if(total>MAX)throw new ApplyError(413,'Archivio troppo grande per la sincronizzazione diretta.');archive.files[key]={mime:details.mime??object.httpMetadata?.contentType??'application/octet-stream',data:asBase64(data)};}
 const end=await deviceIdentity();if(start.generation!==end.generation)throw new ApplyError(409,'I dati sono cambiati durante la lettura. Riprova.');const previous=peer?await env.DB.prepare('SELECT baseline_json FROM device_sync_peers WHERE peer_id=?').bind(peer).first<{baseline_json:string}>():null;return {...end,baseline:previous?JSON.parse(previous.baseline_json) as SyncFingerprint:null,archive};}
async function validateArchive(raw:unknown){if(!raw||typeof raw!=='object')throw bad();const archive=raw as DeviceArchive;if(archive.format!==1||!archive.tables||!archive.files||Array.isArray(archive.tables)||Array.isArray(archive.files))throw bad();const names=await tables();if(Object.keys(archive.tables).sort().join(',')!==names.slice().sort().join(','))throw new ApplyError(409,'Le due versioni di Apply non sono compatibili. Aggiorna entrambi i dispositivi.');let count=0;
 for(const table of names){const info=await env.DB.prepare('PRAGMA table_info('+table+')').all();const columns=info.results.map(r=>String(r.name));const rows=archive.tables[table];if(!Array.isArray(rows))throw bad();const seen=new Set<string>();for(const row of rows){if(!row||Object.keys(row).sort().join(',')!==columns.slice().sort().join(',')||Object.values(row).some(v=>v!==null&&typeof v!=='string'&&(typeof v!=='number'||!Number.isFinite(v))))throw bad();const key=rowKey(table,row);if(seen.has(key))throw bad();seen.add(key);if('owner_id'in row&&row.owner_id!=='local-owner')throw bad();if(++count>MAX_ROWS)throw new ApplyError(413,'Archivio troppo grande.');}}
 if(!answerArchiveValid(archive))throw bad();
 const inlineIds=new Set(archive.tables.document_inline_files.map(row=>row.document_id));
 for(const doc of archive.tables.document_versions){
  if(doc.storage_key===null&&doc.kind==='cover'&&doc.mime==='text/plain'&&typeof doc.body==='string'&&new TextEncoder().encode(doc.body).length===doc.size)continue;
  if(typeof doc.storage_key!=='string'||(doc.storage_key.startsWith('inline/')&&!inlineIds.has(doc.id)))throw bad();
 }
 // File keys must correspond exactly to references; arbitrary paths and unrelated bytes are refused.
 for(const row of archive.tables.career_profiles??[]){if(typeof row.profile_json!=='string')throw bad();try{if(!careerProfileSchema.safeParse(JSON.parse(row.profile_json)).success)throw bad();}catch{throw bad();}if(row.photo_data!==null){if(typeof row.photo_data!=='string'||typeof row.photo_mime!=='string')throw bad();let bytes:Uint8Array;try{bytes=Uint8Array.from(atob(row.photo_data),c=>c.charCodeAt(0));}catch{throw bad();}if(bytes.length>512*1024||!(await checkedMime(new Blob([bytes.buffer as ArrayBuffer],{type:row.photo_mime}),true)))throw bad();}}
 for(const row of archive.tables.applications??[]){if(row.job_url){try{if(typeof row.job_url!=='string'||!['http:','https:'].includes(new URL(row.job_url).protocol))throw bad();}catch{throw bad();}}}
 for(const row of archive.tables.document_inline_files??[]){const d=(archive.tables.document_versions??[]).find(d=>d.id===row.document_id);if(!d||d.storage_key!=='inline/'+d.id||typeof row.data!=='string'||d.mime!=='application/pdf')throw bad();let bytes:Uint8Array;try{bytes=Uint8Array.from(atob(row.data),c=>c.charCodeAt(0));}catch{throw bad();}if(bytes.length!==d.size||bytes.length>1024*1024)throw bad();await checkedMime(new File([bytes.buffer as ArrayBuffer],'inline.pdf',{type:'application/pdf'}),false);}
 const refs=references(archive);if(Object.keys(archive.files).length!==refs.size)throw bad();let total=0;const files=new Map<string,{bytes:Uint8Array;mime:string}>();for(const [key,detail]of refs){const f=archive.files[key];if(!f||typeof f.data!=='string'||typeof f.mime!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(f.data))throw bad();let bytes:Uint8Array;try{if(f.data.length>20*1024*1024)throw bad();const binary=atob(f.data);bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);}catch{throw bad();}if(detail.size!==undefined&&detail.size!==bytes.length||detail.mime&&detail.mime!==f.mime||bytes.length>15*1024*1024)throw bad();total+=bytes.length;if(total>MAX)throw new ApplyError(413,'Archivio troppo grande per la sincronizzazione diretta.');const doc=(archive.tables.document_versions??[]).find(d=>d.storage_key===key);const detected=doc?await checkedMime(new File([bytes.buffer as ArrayBuffer],String(doc.original_name),{type:f.mime}),false):await checkedMime(new Blob([bytes.buffer as ArrayBuffer],{type:f.mime}),true);if(detected!==f.mime)throw bad();files.set(key,{bytes,mime:f.mime});}
 return {archive,names,files};}
// Restore can only add records. Recheck the preview locally under the same
// generation guard as a live sync, without establishing a peer baseline.
export async function restoreDeviceArchive(raw:unknown,expected:number){
 const {archive:incoming}=await validateArchive(raw);
 const local=await deviceSnapshot();
 if(local.generation!==expected)throw new ApplyError(409,'I dati sono cambiati in un’altra sessione. Riprova.');
 const merged=await mergeDeviceArchives(local.archive,incoming,null);
 if(!merged.archive)throw new ApplyError(409,'Modifiche incompatibili rilevate');
 return commitArchive(merged.archive,expected,null);
}
export function applyDeviceArchive(raw:unknown,expected:number,peer:string){
 if(typeof peer!=='string'||!UUID.test(peer))throw bad();
 return commitArchive(raw,expected,peer);
}
// The SQLite generation guard covers rows, but desktop file staging and
// rollback happen outside that transaction. Only one request per server
// may own the staging area, including cleanup after a failed commit.
let committing=false;
async function commitArchive(raw:unknown,expected:number,peer:string|null){
 if(committing)throw new ApplyError(409,'I dati sono cambiati in un’altra sessione. Riprova.');
 committing=true;
 try{return await stageAndCommit(raw,expected,peer);}
 finally{committing=false;}
}
async function stageAndCommit(raw:unknown,expected:number,peer:string|null){
 if(!Number.isSafeInteger(expected)||expected<0)throw bad();const {archive,names,files}=await validateArchive(raw);const current=await deviceIdentity();if(current.generation!==expected)throw new ApplyError(409,'I dati sono cambiati in un’altra sessione. Riprova.');const staged:string[]=[];let committed=false;try{
 // Object keys are immutable; never overwrite existing bytes. Put new files
 // before a DB commit, then atomically replace rows under generation guard.
 for(const [key,file]of files){const existing=await env.BUCKET.get(key);if(existing){const bytes=new Uint8Array(await existing.arrayBuffer());if(bytes.length!==file.bytes.length||bytes.some((v,i)=>v!==file.bytes[i]))throw new ApplyError(409,'Un documento ha contenuti incompatibili. Nessun dato è stato sovrascritto.');}else{await env.BUCKET.put(key,new Blob([file.bytes.buffer as ArrayBuffer]),{httpMetadata:{contentType:file.mime}});staged.push(key);}}
 const statements=[env.DB.prepare('INSERT INTO device_sync_guard(expected) VALUES(?)').bind(expected)];for(const table of names.slice().reverse())statements.push(env.DB.prepare('DELETE FROM '+table));
 for(const table of names){for(const row of archive.tables[table]){const columns=Object.keys(row);statements.push(env.DB.prepare('INSERT INTO '+table+' ('+columns.map(c=>'"'+c+'"').join(',')+') VALUES ('+columns.map(()=>'?').join(',')+')').bind(...columns.map(c=>row[c])));}}
 if(peer){const baseline=JSON.stringify(await snapshotFingerprint(archive));statements.push(env.DB.prepare('INSERT INTO device_sync_peers(peer_id,baseline_json) VALUES(?,?) ON CONFLICT(peer_id) DO UPDATE SET baseline_json=excluded.baseline_json').bind(peer,baseline));}
 statements.push(env.DB.prepare('DELETE FROM device_sync_guard'));
 await env.DB.batch(statements);committed=true;return {ok:true,...await deviceIdentity()};
 }catch(e){if(!committed)for(const key of staged)await env.BUCKET.delete(key).catch(()=>{});if(e instanceof ApplyError)throw e;if((e as {code?:string})?.code==='ENOSPC')throw new ApplyError(507,'Spazio insufficiente. Libera spazio e riprova.');throw new ApplyError(409,'Sincronizzazione non completata. Nessun dato dell’archivio è stato sovrascritto.');}}
