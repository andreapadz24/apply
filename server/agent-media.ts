import {z} from "zod/v4";
import {LOCAL_OWNER as owner} from "./local-storage";
import {ensureWrite} from "./agent-ops";
import {ApplyError,putLogo,uploadDocument,writeLetter} from "../lib/apply/storage";
import {readCareerProfile,saveCareerProfile,putCareerPhoto,PROFILE_PHOTO_LIMIT} from "../lib/apply/profile-storage";
import {careerProfileSchema} from "../lib/apply/profile-validation";
import {letterInput,uploadInput} from "../lib/apply/validation";

const confirmed=z.literal(true).describe("User explicitly approved these exact changes or file bytes");
const expectedRevision=z.number().int().nonnegative();
const filename=z.string().trim().min(1).max(255).regex(/^[^/\\:\x00-\x1f]+$/);
const bytes=(limit:number)=>z.string().min(4).max(Math.ceil(limit/3)*4).describe("Raw base64 only, no path or data URL");
function file(input:{filename:string;base64:string}){
 const data=Buffer.from(input.base64,"base64");
 if(data.toString("base64")!==input.base64)throw new ApplyError(400,"Invalid base64");
 return new File([new Uint8Array(data)],input.filename);
}
const fields=z.object(careerProfileSchema.shape).omit({toolIcons:true,socialLinksVersion:true,cvSize:true,cvDate:true}).partial().strict();
export const profileSchema=z.object({confirmed,expectedRevision,fields}).strict();
export async function profile(input:z.infer<typeof profileSchema>){
 ensureWrite();
 if(!Object.keys(input.fields).length)throw new ApplyError(400,"Choose profile fields to update.");
 const current=await readCareerProfile(owner,"");
 const next={...current.profile,...input.fields};
 if(input.fields.socialLinks){
  next.socialLinksVersion=1;
  next.socialLinks=input.fields.socialLinks.map(link=>{
   const previous=current.profile.socialLinks?.find(s=>s.id===link.id&&s.platform===link.platform);
   return previous?.icon&&!link.icon?{...link,icon:previous.icon}:link;
  });
 }
 if(next.toolIcons)next.toolIcons=Object.fromEntries(Object.entries(next.toolIcons).filter(([name])=>next.tools.includes(name)));
 const {revision}=await saveCareerProfile(owner,"",next,input.expectedRevision);
 return {revision};
}
export const photoSchema=z.object({confirmed,expectedRevision,photoUpdatedAt:z.string().max(64).nullable(),filename,base64:bytes(PROFILE_PHOTO_LIMIT)}).strict();
export async function photo(input:z.infer<typeof photoSchema>){
 ensureWrite();
 const {photoUpdatedAt,revision}=await putCareerPhoto(owner,"",file(input),{revision:input.expectedRevision,photoUpdatedAt:input.photoUpdatedAt});
 return {photoUpdatedAt,revision};
}
export const logoSchema=z.object({confirmed,applicationId:z.uuid(),expectedRevision,filename,base64:bytes(2*1024*1024)}).strict();
export async function logo(input:z.infer<typeof logoSchema>){
 ensureWrite();
 const {application}=await putLogo(owner,input.applicationId,file(input),input.expectedRevision);
 return {applicationId:application.id,revision:application.revision,hasLogo:application.hasLogo};
}
export const documentSchema=uploadInput.extend({confirmed,id:z.uuid(),filename,base64:bytes(15*1024*1024)}).strict();
export async function document(input:z.infer<typeof documentSchema>){
 ensureWrite();
 const {id,kind,name,baseId}=input;
 const saved=await uploadDocument(owner,file(input),{id,kind,name,baseId});
 return {documentId:saved.id,kind:saved.kind,name:saved.name};
}
export const coverSchema=letterInput.extend({confirmed,id:z.uuid()}).strict();
export async function letter(input:z.infer<typeof coverSchema>){
 ensureWrite();
 const saved=await writeLetter(owner,input);
 return {documentId:saved.id,kind:saved.kind,name:saved.name};
}
