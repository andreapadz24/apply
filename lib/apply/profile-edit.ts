import { tr, intlLocale } from "./i18n";
import type {CareerCopyField,CareerProfile} from "./career-profile";
const headerKeys:Record<string,"name"|"headline"|"summary"|"location"|"email"|"phone"|"linkedin"|"github">={fullName:"name",headline:"headline",profileSummary:"summary",location:"location",email:"email",phone:"phone",linkedin:"linkedin",github:"github"};
export const stableProfile=(value:unknown)=>JSON.stringify(value,(_k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function canonicalFields(profile:CareerProfile,patch:Record<string,string>) {
 return profile.applicationGroups.map(g=>({...g,fields:g.fields.map(f=>f.id in patch?{...f,value:patch[f.id]}:f)}));
}
/** Edit only the targeted field, preserving the profile header and related name fields. */
export function changeCareerField(profile:CareerProfile,id:string,patch:Partial<CareerCopyField>):CareerProfile {
 const current=profile.applicationGroups.flatMap(g=>g.fields).find(f=>f.id===id);
 if(!current)return profile;
 let next={...profile,applicationGroups:profile.applicationGroups.map(g=>({...g,fields:g.fields.map(f=>f.id===id?{...f,...patch,id}:f)}))};
 if(patch.value===undefined)return next;
 const key=headerKeys[id];if(key)next={...next,[key]:patch.value};
 if((id==="github"||id==="portfolio")&&next.socialLinks){const index=next.socialLinks.findIndex(l=>l.platform===id);if(index>=0)next={...next,socialLinks:next.socialLinks.map((l,i)=>i===index?{...l,url:patch.value!}:l)};}
 if(id==="fullName"){const bits=patch.value.trim().split(/\s+/);next={...next,applicationGroups:canonicalFields(next,{firstName:bits[0]??"",lastName:bits.slice(1).join(" ")})};}
 if(id==="firstName"||id==="lastName"){const get=(key:string)=>next.applicationGroups.flatMap(g=>g.fields).find(f=>f.id===key)?.value??"";const name=[get("firstName"),get("lastName")].filter(Boolean).join(" ");next={...next,name,applicationGroups:canonicalFields(next,{fullName:name})};}
 return next;
}
export function selectedAnswer(field:CareerCopyField,index:number):string {return index===0?field.value:field.versions?.[index-1]?.value??field.value;}
export function careerMonth(value:string){if(!/^\d{4}-\d{2}$/.test(value))return value;const [y,m]=value.split("-").map(Number);return new Intl.DateTimeFormat(intlLocale(),{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(y,m-1,1)));}
export function careerPeriod(e:CareerProfile["experience"][number]) {
 if(e.startMonth||e.endMonth||e.ongoing){return [e.startMonth?careerMonth(e.startMonth):"",e.ongoing?tr("Attuale"):e.endMonth?careerMonth(e.endMonth):""].filter(Boolean).join(" – ");}
 return e.period;
}
