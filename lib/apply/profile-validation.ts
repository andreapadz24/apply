import { tr } from "./i18n";
import { z } from "zod/v4";
import { safeHttpUrl, cleanDomain } from "./validation";
import {isSocialIcon,SOCIAL_ICON_MAX} from "./social-icon";
import {hasCatalogIconOverride} from "./tool-catalog-index";
const text=(max=300)=>z.string().max(max);
const title=text(160).refine(v=>v.trim().length>0,{error:()=>tr("Inserisci un nome o un titolo.")});
const url=text(2500).refine(v=>!v.trim()||!!safeHttpUrl(v),{error:()=>tr("Inserisci un URL http o https completo.")});
const month=z.string().regex(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/);
const education=z.object({institution:text(),degree:text(),status:text(),startMonth:month.optional(),endMonth:month.optional(),progress:z.enum(["","in_progress","completed","planned","paused","other"]).optional()}).strict().refine(e=>!e.startMonth||!e.endMonth||e.startMonth<=e.endMonth,{error:()=>tr("La data di fine non può precedere quella di inizio.")});
const field=z.object({id:text(120),label:title,question:text(300),value:text(6000),note:text(1500).optional(),versions:z.array(z.object({label:text(80),value:text(6000)}).strict()).max(12).optional()}).strict();
const group=z.object({id:text(120),label:title,description:text(300).optional(),fields:z.array(field).max(100)}).strict();
export const careerProfileSchema=z.object({
  name:text(),headline:text(400),summary:text(6000),location:text(),email:text(),phone:text(),linkedin:url,github:url,
  socialLinks:z.array(z.object({id:text(120),platform:z.string().regex(/^[a-z0-9-]{1,40}$/),label:text(100),url:url,icon:z.string().max(SOCIAL_ICON_MAX).refine(isSocialIcon,"Icona social non valida.").optional()}).strict()).max(30).optional(), socialLinksVersion:z.literal(1).optional(),
  availability:z.array(text(250)).max(25),cvName:text(250),cvSize:z.number().int().min(0).max(15728640),cvDate:text(100),masterDocId:z.uuid().nullable().optional(),masterCoverDocId:z.uuid().nullable().optional(),
  achievements:z.array(z.object({value:text(100),label:title,note:text(1000),tone:z.enum(["purple","green","blue"]),icon:z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()}).strict()).max(24),
  experience:z.array(z.object({company:title,role:title,period:text(200),startMonth:month.optional(),endMonth:month.optional(),ongoing:z.boolean().optional(),context:text(1000),details:z.array(text(2000)).max(30),url:url.optional(),logoDomain:text(600).refine(v=>!v.trim()||!!cleanDomain(v),{error:()=>tr("Inserisci un dominio valido.")}).optional(),tone:z.enum(["purple","green"])}).strict().refine(e=>!e.startMonth||!e.endMonth||e.ongoing||e.startMonth<=e.endMonth,{error:()=>tr("La fine non può precedere l’inizio.")})).max(30),
  skills:z.array(z.object({title:title,items:z.array(text(250)).max(60)}).strict()).max(30),tools:z.array(text(250)).max(100),toolIcons:z.record(z.string().max(250),z.string().max(12000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)).optional(),
  education,additionalEducation:z.array(education).max(30).optional(),languages:z.array(z.object({label:title,level:text(250),note:text(500)}).strict()).max(30),
  applicationGroups:z.array(group).max(35),
}).strict().superRefine((p,ctx)=>{
  if(p.toolIcons){
    if(Object.keys(p.toolIcons).length>100||Object.keys(p.toolIcons).some(k=>!p.tools.includes(k)))ctx.addIssue({code:"custom",message:tr("Le icone devono riferirsi ai tuoi strumenti.")});
    for(const value of Object.values(p.toolIcons)){try{const [header,data]=value.split(",");const binary=atob(data);const valid=header.includes("png")?binary.charCodeAt(0)===137&&binary.slice(1,4)==="PNG":header.includes("jpeg")?binary.charCodeAt(0)===255&&binary.charCodeAt(1)===216:binary.startsWith("RIFF")&&binary.slice(8,12)==="WEBP";if(!valid)throw Error();}catch{ctx.addIssue({code:"custom",message:tr("Icona non valida.")});break;}}
  }
  if(p.socialLinks&&new Set(p.socialLinks.map(s=>s.id)).size!==p.socialLinks.length)ctx.addIssue({code:"custom",message:tr("I collegamenti devono essere univoci.")});
  const groupIds=new Set(p.applicationGroups.map(g=>g.id)); const fields=p.applicationGroups.flatMap(g=>g.fields);
  if(groupIds.size!==p.applicationGroups.length||new Set(fields.map(f=>f.id)).size!==fields.length) ctx.addIssue({code:"custom",message:tr("I campi e le sezioni devono essere univoci.")});
  if(fields.length>220)ctx.addIssue({code:"custom",message:tr("Il profilo supporta fino a 220 campi.")});
  if(JSON.stringify(p).length>400_000)ctx.addIssue({code:"custom",message:tr("Il profilo supera la dimensione consentita.")});
});
export const profileSaveInput=z.object({profile:careerProfileSchema,revision:z.number().int().min(0)}).strict().superRefine(({profile},ctx)=>{
 if(hasCatalogIconOverride(profile.toolIcons))ctx.addIssue({code:"custom",path:["profile","toolIcons"],message:tr("I loghi degli strumenti del catalogo non possono essere modificati.")});
});
