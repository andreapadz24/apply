/** Local professional profile types and empty defaults. */
export type CareerAnswerVersion = { label: string; value: string };
export type CareerCopyField = { id: string; label: string; question: string; value: string; note?: string; versions?: CareerAnswerVersion[] };
export type CareerSocialLink = {id:string;platform:string;label:string;url:string;icon?:string};
export type CareerEducation = { institution:string; degree:string; status:string; startMonth?:string; endMonth?:string; progress?:""|"in_progress"|"completed"|"planned"|"paused"|"other" };
export type CareerCopyGroup = { id: string; label: string; description?: string; fields: CareerCopyField[] };
export type CareerProfile = {
  name: string; headline: string; summary: string; location: string;
  email: string; phone: string; linkedin: string; github: string; socialLinks?:CareerSocialLink[]; socialLinksVersion?:1;
  availability: string[]; cvName: string; cvSize: number; cvDate: string; masterDocId?: string | null; masterCoverDocId?:string|null;
  achievements: { value: string; label: string; note: string; tone: "purple" | "green" | "blue"; icon?: string; color?:string }[];
  experience: { company: string; role: string; period: string; startMonth?:string; endMonth?:string; ongoing?:boolean; context: string; details: string[]; url?: string; logoDomain?: string; tone: "purple" | "green" }[];
  skills: { title: string; items: string[] }[];
  tools: string[]; toolIcons?:Record<string,string>;
  education: CareerEducation;
  additionalEducation?: CareerEducation[];
  languages: { label: string; level: string; note: string }[];
  applicationGroups: CareerCopyGroup[];
};

export type CareerProfileState = { profile: CareerProfile; revision: number; photoUpdatedAt: string | null };

/** Convert old automatic banner links to editable links exactly once.
 * Keep copy-ready answers and old profile fields untouched. */
export function normalizeBannerSocials(profile:CareerProfile):CareerProfile {
 if(profile.socialLinksVersion===1)return profile;
 const links=[...(profile.socialLinks??[])];
 const portfolio=profile.applicationGroups.flatMap(g=>g.fields).find(f=>f.id==="portfolio")?.value;
 const prior=[{id:"legacy-github",platform:"github",label:"GitHub",url:profile.github},{id:"legacy-portfolio",platform:"portfolio",label:"Portfolio",url:portfolio??""}];
 for(const item of prior){
   if(!item.url.trim()||links.some(x=>x.url.replace(/\/$/,"")===item.url.replace(/\/$/,"")))continue;
   let id=item.id;while(links.some(x=>x.id===id))id+="-link";
   links.push({...item,id});
 }
 return {...profile,socialLinks:links,socialLinksVersion:1};
}

/** Empty profile. No sample contacts, history, imported documents or user data. */
export function defaultCareerProfile(email = ""): CareerProfile {
 const field=(id:string,label:string,question:string,value=""):CareerCopyField=>({id,label,question,value});
 return {name:"",headline:"",summary:"",location:"",email,phone:"",linkedin:"",github:"",socialLinks:[],socialLinksVersion:1,availability:[],cvName:"",cvSize:0,cvDate:"",masterDocId:null,masterCoverDocId:null,achievements:[],experience:[],skills:[],tools:[],education:{institution:"",degree:"",status:""},additionalEducation:[],languages:[],applicationGroups:[
  {id:"essentials",label:"Dati essenziali",description:"Identità, contatti e residenza",fields:[field("firstName","Nome","First name"),field("lastName","Cognome","Last name"),field("fullName","Nome e cognome","Full name"),field("email","Email","Email address",email),field("phone","Telefono","Phone number"),field("linkedin","LinkedIn","LinkedIn profile URL"),field("location","Località","Current location"),field("github","GitHub","GitHub profile URL"),field("portfolio","Portfolio","Portfolio URL")]},
  {id:"experience",label:"Esperienza e studi",fields:[field("headline","Titolo professionale","Professional headline"),field("experienceYears","Anni di esperienza","Years of experience"),field("education","Formazione","Education"),field("languages","Lingue","Languages"),field("skills","Competenze","Skills")]},
  {id:"availability",label:"Disponibilità",fields:[field("startDate","Data di inizio","When can you start?"),field("workAuthorization","Permessi di lavoro","Work authorization"),field("salary","Retribuzione attesa","Expected salary"),field("relocation","Trasferimento","Willing to relocate?"),field("workMode","Modalità preferita","Preferred work arrangement")]},
  {id:"answers",label:"Risposte ricorrenti",fields:[field("profileSummary","Presentazione","Tell us about yourself"),field("fit","Motivazione","What makes you a good fit?"),field("source","Fonte annuncio","Where did you hear about us?")]}
 ]};
}
export function enrichCareerProfile(profile:CareerProfile,_email:string):CareerProfile {return normalizeBannerSocials(profile);}
