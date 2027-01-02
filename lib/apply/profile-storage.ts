import { env } from "../../server/local-storage";
import { defaultCareerProfile, enrichCareerProfile, type CareerProfile, type CareerProfileState } from "./career-profile";
import { careerProfileSchema } from "./profile-validation";
import { customToolIcons, hasCatalogIconOverride } from "./tool-catalog-index";
import { ApplyError, checkedMime } from "./storage";

export const PROFILE_PHOTO_LIMIT=512*1024;
const profileDb=()=>{if(!env.DB)throw new Error("Missing DB binding");return env.DB;};
const stamp=()=>new Date().toISOString();

export async function readCareerProfile(ownerId:string,email:string):Promise<CareerProfileState> {
  const row=await profileDb().prepare("SELECT profile_json,revision,photo_updated_at FROM career_profiles WHERE owner_id=?").bind(ownerId).first<{profile_json:string;revision:number;photo_updated_at:string|null}>();
  if(!row)return {profile:defaultCareerProfile(email),revision:0,photoUpdatedAt:null};
  const parsed=careerProfileSchema.safeParse(JSON.parse(row.profile_json));
  if(!parsed.success)throw new ApplyError(500,"Impossibile leggere il profilo salvato. Nessun dato è stato sovrascritto.");
  const profile=enrichCareerProfile(parsed.data,email);
  // Preserve all legacy profile data; obsolete custom marks on standard tools are ignored.
  if(profile.toolIcons)profile.toolIcons=customToolIcons(profile.tools,profile.toolIcons);
  return {profile,revision:row.revision,photoUpdatedAt:row.photo_updated_at};
}
async function ensureProfile(ownerId:string,email:string){
  await profileDb().prepare("INSERT OR IGNORE INTO career_profiles (owner_id,profile_json,revision,updated_at) VALUES (?,?,0,?)").bind(ownerId,JSON.stringify(defaultCareerProfile(email)),stamp()).run();
}
export async function saveCareerProfile(ownerId:string,email:string,profile:CareerProfile,revision:number) {
  // Inserting a seed happens only for its owner. A compare-and-swap prevents lost edits from multiple tabs.
  const data=careerProfileSchema.parse(profile);
  if(hasCatalogIconOverride(data.toolIcons))throw new ApplyError(400,"I loghi degli strumenti del catalogo non possono essere modificati.");
  if(data.masterDocId){const doc=await profileDb().prepare("SELECT id FROM document_versions WHERE id=? AND owner_id=? AND kind='cv'").bind(data.masterDocId,ownerId).first();if(!doc)throw new ApplyError(400,"Il CV selezionato non è disponibile nel tuo archivio.");}
  if(data.masterCoverDocId){const doc=await profileDb().prepare("SELECT id FROM document_versions WHERE id=? AND owner_id=? AND kind='cover'").bind(data.masterCoverDocId,ownerId).first();if(!doc)throw new ApplyError(400,"La cover letter selezionata non è disponibile nel tuo archivio.");}
  await ensureProfile(ownerId,email);
  // Verify selected documents within the write, not just before it: the archive
  // and a profile editor may be open in two different tabs.
  const cv=data.masterDocId??null,cover=data.masterCoverDocId??null;
  const update=await profileDb().prepare("UPDATE career_profiles SET profile_json=?,revision=revision+1,updated_at=? WHERE owner_id=? AND revision=? AND (? IS NULL OR EXISTS (SELECT 1 FROM document_versions WHERE id=? AND owner_id=? AND kind='cv')) AND (? IS NULL OR EXISTS (SELECT 1 FROM document_versions WHERE id=? AND owner_id=? AND kind='cover'))").bind(JSON.stringify(data),stamp(),ownerId,revision,cv,cv,ownerId,cover,cover,ownerId).run();
  if(!update.meta.changes)throw new ApplyError(409,"Il profilo o i documenti di riferimento sono cambiati in un’altra sessione. Ricarica prima di salvare.");
  return readCareerProfile(ownerId,email);
}
export async function readCareerPhoto(ownerId:string) {
  const row=await profileDb().prepare("SELECT photo_data,photo_mime FROM career_profiles WHERE owner_id=?").bind(ownerId).first<{photo_data:string|null;photo_mime:string|null}>();
  if(!row?.photo_data||!row.photo_mime)throw new ApplyError(404,"Foto profilo non presente.");
  const bytes=Uint8Array.from(atob(row.photo_data),v=>v.charCodeAt(0));
  return {body:bytes,mime:row.photo_mime,size:bytes.byteLength,filename:"foto-profilo"};
}
export async function putCareerPhoto(ownerId:string,email:string,file:File,expected?:{revision:number;photoUpdatedAt:string|null}) {
  if(file.size>PROFILE_PHOTO_LIMIT)throw new ApplyError(413,"La foto deve essere al massimo 512 KB.");
  const mime=await checkedMime(file,true);
  if(!["image/jpeg","image/png","image/webp"].includes(mime))throw new ApplyError(415,"Usa JPEG, PNG o WebP.");
  const bytes=new Uint8Array(await file.arrayBuffer());let binary="";
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  await ensureProfile(ownerId,email);
  const guard=expected?" AND revision=? AND photo_updated_at IS ?":"";
  const updated=await profileDb().prepare("UPDATE career_profiles SET photo_data=?,photo_mime=?,photo_updated_at=? WHERE owner_id=?"+guard)
    .bind(btoa(binary),mime,stamp(),ownerId,...(expected?[expected.revision,expected.photoUpdatedAt]:[])).run();
  if(!updated.meta.changes)throw new ApplyError(409,"The profile or photo has changed. Read the profile again.");
  return readCareerProfile(ownerId,email);
}
export async function deleteCareerPhoto(ownerId:string,email:string) {
  await profileDb().prepare("UPDATE career_profiles SET photo_data=NULL,photo_mime=NULL,photo_updated_at=NULL WHERE owner_id=?").bind(ownerId).run();
  return readCareerProfile(ownerId,email);
}
