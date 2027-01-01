import {ANSWER_LIMIT,manualAnswer} from './answer-validation.ts';
export type PortableValue=string|number|null;
export type PortableRow=Record<string,PortableValue>;
export type PortableFile={mime:string;data:string};
export type DeviceArchive={format:1;tables:Record<string,PortableRow[]>;files:Record<string,PortableFile>};
export type SyncFingerprint=Record<string,Record<string,string>>;
export type SyncConflict={table:string;key:string};
const keys:Record<string,string[]>={career_workspaces:['owner_id'],applications:['id'],application_events:['id'],document_versions:['id'],application_documents:['application_id','document_id'],career_profiles:['owner_id'],document_inline_files:['document_id'],agent_changes:['id'],agent_thread_links:['thread_key'],application_answers:['id']};
export const portableTables=Object.keys(keys);
const tableNames=(archive:DeviceArchive)=>Object.keys(archive.tables).sort().join(',');
export function answerArchiveValid(archive:DeviceArchive){
 const rows=archive.tables.application_answers;if(rows===undefined)return true;if(!Array.isArray(rows))return false;
 const apps=new Map((archive.tables.applications??[]).map(row=>[row.id,row]));
 const positions=new Map<PortableValue,Set<number>>();
 for(const row of rows){
  const app=apps.get(row.application_id),value=manualAnswer.safeParse({title:row.title,answer:row.answer,state:row.state});
  if(!app||app.owner_id!==row.owner_id||row.owner_id!=='local-owner'||!value.success||value.data.title!==row.title||!['manual','agent'].includes(String(row.origin))||row.origin==='agent'&&row.state!=='submitted'||row.state==='submitted'&&!app.applied_date&&app.ever_sent!==1||typeof row.position!=='number'||!Number.isSafeInteger(row.position)||row.position<0||row.position>=ANSWER_LIMIT)return false;
  const occupied=positions.get(row.application_id)??new Set<number>();if(occupied.has(row.position))return false;
  occupied.add(row.position);positions.set(row.application_id,occupied);
 }
 return [...positions.values()].every(set=>[...set].every(index=>index<set.size));
}
// One-way upgrade of local authenticated backups from the previous beta only.
// Do not use for live peers: both devices need the same schema.
export function upgradeBackupArchive(archive:DeviceArchive,local:DeviceArchive):DeviceArchive{
 if(archive.format===1&&local.format===1&&archive.tables&&local.tables&&Object.hasOwn(local.tables,'application_answers')&&!Object.hasOwn(archive.tables,'application_answers')){
  const upgraded:DeviceArchive={...archive,tables:{...archive.tables,application_answers:[]}};
  if(tableNames(upgraded)===tableNames(local))return upgraded;
 }
 return archive;
}
export function rowKey(table:string,row:PortableRow){const fields=keys[table];if(!fields)throw Error('Unsupported archive table');const values=fields.map(k=>row[k]);if(values.some(v=>typeof v!=='string'||!v))throw Error('Invalid archive record key');return JSON.stringify(values);}
const canonical=(value:Record<string,unknown>)=>JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0)));
async function hash(value:string){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
async function tableIndex(archive:DeviceArchive){const tables:Record<string,Map<string,PortableRow|PortableFile>>=Object.create(null);for(const [table,rows]of Object.entries(archive.tables)){const map=new Map<string,PortableRow>();for(const row of rows){const key=rowKey(table,row);if(map.has(key))throw Error('Duplicate archive record');map.set(key,row);}tables[table]=map;}tables.$files=new Map(Object.entries(archive.files));return tables;}
export async function snapshotFingerprint(archive:DeviceArchive):Promise<SyncFingerprint>{const tables=await tableIndex(archive),result:SyncFingerprint=Object.create(null);for(const [table,rows]of Object.entries(tables)){result[table]=Object.create(null);for(const[key,row]of rows)result[table][key]=await hash(canonical(row));}return result;}
export async function mergeDeviceArchives(local:DeviceArchive,remote:DeviceArchive,base:SyncFingerprint|null):Promise<{archive:DeviceArchive|null;conflicts:SyncConflict[]}>{
 if(local.format!==1||remote.format!==1)throw Error('Unsupported archive version');if(tableNames(local)!==tableNames(remote)||Object.keys(base??{}).some(t=>t!=='$files'&&!Object.hasOwn(local.tables,t)))return {archive:null,conflicts:[{table:'schema',key:'version'}]};if(!answerArchiveValid(local)||!answerArchiveValid(remote))return {archive:null,conflicts:[{table:'application_answers',key:'invalid'}]};const a=await tableIndex(local),b=await tableIndex(remote),[af,bf]=await Promise.all([snapshotFingerprint(local),snapshotFingerprint(remote)]);const conflicts:SyncConflict[]=[],result:DeviceArchive={format:1,tables:{},files:{}};
 for(const table of new Set([...Object.keys(a),...Object.keys(b),...Object.keys(base??{})])){if(table!=='$files'&&!keys[table])throw Error('Unsupported archive table');const am=a[table]??new Map(),bm=b[table]??new Map();const prior=base?.[table]??{};const merged:Record<string,PortableRow|PortableFile>=Object.create(null);
  for(const key of new Set([...am.keys(),...bm.keys(),...Object.keys(prior)])){const ah=af[table]?.[key],bh=bf[table]?.[key],old=prior[key];let chosen:PortableRow|PortableFile|undefined;
   if(ah===bh)chosen=am.get(key)??bm.get(key);
   else if(base&&ah===old)chosen=bm.get(key);
   else if(base&&bh===old)chosen=am.get(key);
   else if(!base&&ah===undefined)chosen=bm.get(key);
   else if(!base&&bh===undefined)chosen=am.get(key);
   else {conflicts.push({table,key});continue;}
   if(chosen)merged[key]=chosen;
  }
  if(table==='$files')result.files=merged as Record<string,PortableFile>;else result.tables[table]=Object.values(merged) as PortableRow[];
 }
 if(!conflicts.length&&!answerArchiveValid(result))conflicts.push({table:'application_answers',key:'order'});
 return conflicts.length?{archive:null,conflicts}:{archive:result,conflicts:[]};
}
