import {createHash,randomUUID} from "node:crypto";
import {z} from "zod/v4";
import {LOCAL_OWNER,sqlite,transaction} from "./local-storage";
import {readWorkspace,readApplication,readDocument,ApplyError} from "../lib/apply/storage";
import {readCareerProfile} from "../lib/apply/profile-storage";
import {applicationCreate,applicationPatch} from "../lib/apply/validation";
import {ACTIVE,romeNow,type Status,type Workspace} from "../lib/apply/model";
import {applicationQueues} from "../lib/apply/rules";
import {answerContent} from "../lib/apply/answer-validation";
import {appendVerifiedAnswers} from "./answer-storage";

export const writeEnabled=()=>process.env.APPLY_MCP_WRITE==="1";
export const ensureWrite=()=>{if(!writeEnabled())throw new ApplyError(403,"Apply MCP is read-only. Enable APPLY_MCP_WRITE=1 explicitly in your local agent configuration.");};
const norm=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
const normalizedUrl=(s:string|null|undefined)=>{
 if(!s)return null;
 try{const u=new URL(s);if(!["http:","https:"].includes(u.protocol))return null;u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^(source|ref|referrer|gh_src|trk)$/i.test(k))u.searchParams.delete(k);return u.href.replace(/\/$/,"");}catch{return null;}
};
const now=()=>new Date().toISOString();
const hash=(...parts:string[])=>createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const short=(max:number)=>z.string().trim().min(1).max(max);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;},"Use a valid YYYY-MM-DD date");
const timestamp=z.string().max(64).refine(v=>/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(v)&&day.safeParse(v.slice(0,10)).success&&Number.isFinite(Date.parse(v)),"Use a valid ISO timestamp with an explicit timezone");
const moment=z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/).refine(v=>day.safeParse(v.slice(0,10)).success,"Use a valid local date and time");
export const sourceSchema=z.object({
 provider:z.enum(["gmail","web","manual","other"]),
 account:short(250).optional(),
 id:short(400),
 threadId:short(400).optional(),
 occurredAt:timestamp,
 excerpt:z.string().trim().max(600).optional(),
}).strict();
type Source=z.infer<typeof sourceSchema>;
const sourceKey=(s:Source,action:string)=>hash(s.provider,s.account??"",s.id,action.startsWith("email:")?"mail-event":action);
const threadKey=(s:Source)=>s.threadId?hash(s.provider,s.account??"",s.threadId):null;
const idSchema=z.uuid();
const revision=z.number().int().min(0);
const editBase={applicationId:idSchema,expectedRevision:revision,source:sourceSchema};
const baseFillable=applicationPatch.pick({department:true,jobUrl:true,jobDescription:true,country:true,city:true,workMode:true,workDetails:true,employmentType:true,salaryKind:true,salaryMin:true,salaryMax:true,currency:true,bonus:true,equity:true,benefits:true,compensationNotes:true,recruiterName:true,recruiterContact:true});
const fillable=baseFillable.extend({
 jobUrl:baseFillable.shape.jobUrl.describe("Direct verified posting URL, not a guessed careers homepage"),
 country:baseFillable.shape.country.describe("Explicit role country, never employer HQ or applicant country by inference; null if multinational or unknown"),
 city:baseFillable.shape.city.describe("Explicit job city; null if regional/fully remote or unknown, never fake a city"),
 workMode:baseFillable.shape.workMode.describe("Only explicit work arrangement; null if unknown"),
 workDetails:baseFillable.shape.workDetails.describe("Remote eligibility regions, office cadence, hiring/visa restrictions and uncertainties; preserve scope"),
 salaryKind:baseFillable.shape.salaryKind.describe("unknown if unavailable; single for one exact annual gross base value; range for published bounds, including one-sided bounds"),
 salaryMin:baseFillable.shape.salaryMin.describe("Exact lower bound or single annual gross base amount, in source currency; null when unknown"),
 salaryMax:baseFillable.shape.salaryMax.describe("Exact upper annual gross base bound, in source currency; null for exact single or open-ended lower bound"),
 currency:baseFillable.shape.currency.describe("Verified three-letter ISO currency; never infer from location, ambiguous symbol, or exchange-rate conversion"),
 compensationNotes:baseFillable.shape.compensationNotes.describe("Preserve published compensation terms, period, region, gross/net, OTE, uncertainty and provenance. Do not enter these as annual base salary unless explicitly stated."),
 bonus:baseFillable.shape.bonus.describe("Verified bonus or commission terms, separate from base salary"),
 equity:baseFillable.shape.equity.describe("Verified equity terms, separate from base salary"),
});
const verifiedUrl=z.string().url().max(2500).refine(v=>!!normalizedUrl(v),"Use an actual HTTP(S) job URL");
const opportunityFields=fillable.extend({company:applicationCreate.shape.company.describe("Exact employer name from source; no inferred affiliation"),role:applicationCreate.shape.role.describe("Exact published job title, without embellishment"),nextStep:applicationPatch.shape.nextStep}).strict();
const salaryBasis=z.literal("annual_gross_base").describe("Required when supplying a numeric salary. Attest the source explicitly states gross annual base pay; monthly/hourly, net, OTE, total compensation, unspecified basis or currency belong in compensationNotes instead.").optional();
export const createSchema=z.object({application:opportunityFields,source:sourceSchema,salaryBasis}).strict();
export const fillSchema=z.object({...editBase,fields:fillable.strict(),salaryBasis}).strict();
export const followSchema=z.object({...editBase,date:day}).strict();
export const archiveSchema=z.object({...editBase,archive:z.boolean()}).strict();
export const linkSchema=z.object({...editBase,documentId:idSchema}).strict();
export const noteSchema=z.object({...editBase,note:short(4000)}).strict();
export const appendAnswersSchema=z.object({...editBase,confirmedSubmitted:z.literal(true).describe("Explicit user authorization and verified actual submitted answers, not generated drafts."),answers:z.array(answerContent).min(1).max(40)}).strict();
export const undoSchema=z.object({changeId:idSchema,expectedRevision:revision}).strict();
export const findSchema=z.object({company:short(250).optional(),role:short(250).optional(),jobUrl:verifiedUrl.optional(),threadId:short(400).optional(),account:short(250).optional(),provider:z.enum(["gmail","other"]).optional(),limit:z.number().int().min(1).max(50).default(20)}).strict().refine(v=>!!(v.company||v.role||v.jobUrl||v.threadId),"Specify a company, role, URL or known thread");
export const listSchema=z.object({queue:z.enum(["all","pending","archived","submitted","ongoing","rejected","followups"]).default("all"),limit:z.number().int().min(1).max(100).default(25),offset:z.number().int().min(0).default(0),search:z.string().max(300).optional()}).strict();
export const getSchema=z.object({applicationId:idSchema}).strict();
export const historySchema=z.object({applicationId:idSchema,limit:z.number().int().min(1).max(100).default(20)}).strict();
const emailMatch=z.object({company:short(250).optional(),role:short(250).optional(),jobUrl:verifiedUrl.optional()}).strict();
const kinds=["receipt","review","assessment","interview","offer","rejection","reply","follow_up"] as const;
const emailFields={applicationId:idSchema,source:sourceSchema,match:emailMatch,kind:z.enum(kinds),submittedDate:day.describe("Actual submission calendar date explicitly confirmed by receipt or user; omit if unknown. Never use posting, email arrival, extraction or today's date as a proxy.").optional(),interviewAt:moment.optional()};
export const emailPreviewSchema=z.object(emailFields).strict();
export const emailRecordSchema=z.object({...emailFields,expectedRevision:revision}).strict();
type EmailPreview=z.infer<typeof emailPreviewSchema>;

type RawApp=Record<string,string|number|null>&{id:string;company:string;role:string;owner_id:string;status:Status|null;revision:number;ever_sent:number;applied_date:string|null;last_updated:string|null;job_url:string|null;interview_at:string|null;follow_up_date:string|null};
function row(id:string){
 const r=sqlite.prepare("SELECT * FROM applications WHERE owner_id=? AND id=?").get(LOCAL_OWNER,id);
 if(!r)throw new ApplyError(404,"Application not found. Search Apply before updating.");
 return r as RawApp;
}
const allRows=()=>sqlite.prepare("SELECT * FROM applications WHERE owner_id=?").all(LOCAL_OWNER) as RawApp[];
function ensureRevision(a:RawApp,expected:number){if(a.revision!==expected)throw new ApplyError(409,"The application changed. Re-read it and propose a new update; do not overwrite newer edits.");}
const column=(key:string)=>key.replace(/[A-Z]/g,c=>"_"+c.toLowerCase());
const bool=(v:unknown)=>typeof v==="boolean"?Number(v):v;
const allowedColumns=new Set(["department","job_url","job_description","country","city","work_mode","work_details","employment_type","salary_kind","salary_min","salary_max","currency","bonus","equity","benefits","compensation_notes","recruiter_name","recruiter_contact","status","ever_sent","applied_date","interview_at","follow_up_date"]);
function patchRow(a:RawApp,changes:Record<string,string|number|null>){
 const entries=Object.entries(changes);
 if(entries.some(([key])=>!allowedColumns.has(key)))throw new Error("Unapproved field");
 const result=sqlite.prepare("UPDATE applications SET "+[...entries.map(([key])=>key+"=?"),"last_updated=?"].join(",")+" WHERE owner_id=? AND id=? AND revision=?").run(...entries.map(([,v])=>v),now(),LOCAL_OWNER,a.id,a.revision);
 if(!result.changes)throw new ApplyError(409,"The application changed during the operation.");
 return row(a.id);
}
function existingSource(source:Source,applicationId:string|undefined,action:string){
 const result=sqlite.prepare("SELECT id,application_id,action,after_revision,undone_at FROM agent_changes WHERE source_key=?").get(sourceKey(source,action));
 if(!result)return null;
 if((applicationId&&result.application_id!==applicationId)||result.action!==action)throw new ApplyError(409,"This source was already processed for a different action or application. Review manually.");
 return {ok:true,duplicate:true,changeId:result.id,applicationId:result.application_id,revision:result.after_revision,undone:!!result.undone_at};
}
function timeline(a:RawApp,type:string,title:string,note:string,source:Source|undefined,previous:Status|null=null,status:Status|null=null){
 const id=randomUUID();
 const src=source?("Source: "+source.provider+" · "+source.id+" · "+source.occurredAt):"Source: local correction";
 // Plain text only, no HTML, full email bodies, credentials or automatic interpretation.
 const preview=source?.excerpt?("\n"+source.excerpt):"";
 sqlite.prepare("INSERT INTO application_events (id,owner_id,application_id,type,title,note,happened_at,previous_status,status) VALUES (?,?,?,?,?,?,?,?,?)").run(id,LOCAL_OWNER,a.id,type,title,[note,src,preview].filter(Boolean).join("\n"),source?new Date(source.occurredAt).toISOString():now(),previous,status);
 return id;
}
function audit(a:RawApp,action:string,source:Source|undefined,before:object,after:object,eventId:string|null){
 const id=randomUUID();
 sqlite.prepare("INSERT INTO agent_changes (id,application_id,action,source_key,evidence_json,before_json,after_json,after_revision,event_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id,a.id,action,source?sourceKey(source,action):null,source?JSON.stringify(source):null,JSON.stringify(before),JSON.stringify(after),a.revision,eventId,now());
 return {ok:true,duplicate:false,changeId:id,applicationId:a.id,revision:a.revision,status:a.status};
}
function bindThread(source:Source,a:RawApp){
 const key=threadKey(source);if(!key)return;
 const existing=sqlite.prepare("SELECT application_id FROM agent_thread_links WHERE thread_key=?").get(key);
 if(existing&&existing.application_id!==a.id)throw new ApplyError(409,"This email thread is linked to a different application. Review manually.");
 sqlite.prepare("INSERT OR IGNORE INTO agent_thread_links(thread_key,application_id) VALUES (?,?)").run(key,a.id);
}
function verifyMatch(a:RawApp,input:EmailPreview){
 const s=input.source,key=threadKey(s);const known=key?sqlite.prepare("SELECT application_id FROM agent_thread_links WHERE thread_key=?").get(key):null;
 if(known&&known.application_id!==a.id)throw new ApplyError(409,"Email thread matches another application.");
 if(s.provider!=="gmail"&&s.provider!=="other"&&s.provider!=="manual")throw new ApplyError(400,"Email events require Gmail, another mail source, or explicit manual evidence.");
 // If supplied, criteria cannot contradict even a known thread.
 if(input.match.company&&norm(input.match.company)!==norm(a.company)||input.match.role&&norm(input.match.role)!==norm(a.role)||input.match.jobUrl&&normalizedUrl(input.match.jobUrl)!==normalizedUrl(a.job_url))throw new ApplyError(409,"The supplied company, role or URL does not match the application.");
 if(s.provider==="manual"||known)return; // manual source means the user explicitly picked this record.
 if(input.match.jobUrl&&normalizedUrl(input.match.jobUrl)===normalizedUrl(a.job_url)){
  const matches=allRows().filter(r=>normalizedUrl(r.job_url)===normalizedUrl(a.job_url));
  if(matches.length===1)return;
 }
 if(!input.match.company||!input.match.role)throw new ApplyError(409,"Missing exact company and role or known thread. Do not guess.");
 const same=allRows().filter(r=>norm(r.company)===norm(a.company)&&norm(r.role)===norm(a.role));
 if(same.length!==1)throw new ApplyError(409,"More than one application matches this company and role; use the exact posting URL or manual selection.");
}
const eventType:Record<typeof kinds[number],string>={receipt:"sent",review:"reply",assessment:"assessment",interview:"interview",offer:"offer",rejection:"reply",reply:"reply",follow_up:"follow_up"};
const eventTitle:Record<typeof kinds[number],string>={receipt:"Conferma invio",review:"In valutazione",assessment:"Assessment ricevuto",interview:"Colloquio",offer:"Offerta ricevuta",rejection:"Rifiuto ricevuto",reply:"Risposta ricevuta",follow_up:"Follow-up"};
const sequence:Status[]=["sent","review","assessment","interview","offer"];
function emailPlan(a:RawApp,input:EmailPreview){
 verifyMatch(a,input);
 const changes:Record<string,string|number|null>={};
 const current=a.status;
 const submitted=!!a.ever_sent||!!a.applied_date;
 const k=input.kind;
 if(input.submittedDate){
   if(k!=="receipt")throw new ApplyError(400,"A submission date is valid only for a receipt event, not a reply, posting, interview or other date.");
   const latestPossibleDay=new Date(Date.parse(input.source.occurredAt)+14*3600000).toISOString().slice(0,10);
   if(input.submittedDate>latestPossibleDay)throw new ApplyError(400,"Submission date occurs after its evidence. Verify the actual date and timezone.");
 }
 if(k==="receipt"){
   if(current==="withdrawn"&&!submitted)throw new ApplyError(409,"Archived opportunity; restore manually before recording an application.");
   if(!submitted){
     if(current!==null&&current!=="draft")throw new ApplyError(409,"Unexpected prior state; review manually.");
     changes.status="sent";changes.ever_sent=1;
     if(input.submittedDate)changes.applied_date=input.submittedDate; // A receipt confirms submission, not necessarily its calendar date.
   }else if(!a.applied_date&&input.submittedDate){changes.applied_date=input.submittedDate;}
   else if(input.submittedDate&&a.applied_date&&input.submittedDate!==a.applied_date)throw new ApplyError(409,"A different application date is already recorded; no automatic overwrite.");
 }else if(k!=="reply"&&k!=="follow_up"){
   if(!submitted)throw new ApplyError(409,"Record explicit submission evidence before changing the selection status.");
   if(current==="withdrawn"||current==="rejected"&&k!=="rejection"||current==="offer"&&k==="rejection")throw new ApplyError(409,"This conflicts with the current final state. Review manually.");
   const target:Status=k==="rejection"?"rejected":k as Status;
   if(k==="rejection"){if(current!=="rejected")changes.status="rejected";}
   else if(current!==target&&sequence.indexOf(target)>sequence.indexOf(current as Status)){changes.status=target;}
 }
 if(input.interviewAt){
  if(k!=="interview")throw new ApplyError(400,"An interview date is valid only for interview events.");
  if(a.interview_at&&a.interview_at!==input.interviewAt)throw new ApplyError(409,"A different interview date exists. Do not overwrite it automatically.");
  if(!a.interview_at)changes.interview_at=input.interviewAt;
 }
 return changes;
}
export async function previewEmail(input:z.infer<typeof emailPreviewSchema>){
 const dupe=existingSource(input.source,input.applicationId,"email:"+input.kind);
 if(dupe)return dupe;
 const a=row(input.applicationId),changes=emailPlan(a,input);
 return {ok:true,preview:true,applicationId:a.id,company:a.company,role:a.role,expectedRevision:a.revision,fromStatus:a.status,toStatus:changes.status??a.status,changes,event:eventTitle[input.kind],source:input.source.provider};
}
export function recordEmail(input:z.infer<typeof emailRecordSchema>){
 ensureWrite();return transaction(()=>{
  const action="email:"+input.kind,dupe=existingSource(input.source,input.applicationId,action);if(dupe)return dupe;
  const a=row(input.applicationId);ensureRevision(a,input.expectedRevision);const changes=emailPlan(a,input);
  const updated=patchRow(a,changes);bindThread(input.source,a);
  const before=Object.fromEntries(Object.keys(changes).map(k=>[k,a[k]]));
  const eid=timeline(a,"status" in changes?"status":eventType[input.kind],eventTitle[input.kind],"Aggiornamento registrato dall’agente; nessuna comunicazione inviata.",input.source,"status" in changes?a.status:null,"status" in changes?updated.status:null);
  return audit(updated,action,input.source,before,changes,eid);
 });
}
type SalaryFacts={salary_kind?:unknown;salary_min?:unknown;salary_max?:unknown;currency?:unknown};
const recognizedCurrencies=new Set(Intl.supportedValuesOf("currency"));
function validateAgentSalary(facts:SalaryFacts,basis:"annual_gross_base"|undefined,numericSupplied:boolean){
 const {salary_kind:kind,salary_min:min,salary_max:max,currency}=facts;
 const numeric=min!=null||max!=null;
 if(numericSupplied&&basis!=="annual_gross_base")throw new ApplyError(400,"Numeric salary requires salaryBasis: annual_gross_base. Preserve other or uncertain compensation in compensationNotes and leave numeric salary blank.");
 if(!numeric){
  if(kind==="single"||kind==="range")throw new ApplyError(400,"Salary type requires at least one numeric amount; use unknown or omit when unavailable.");
  return;
 }
 if(kind!=="single"&&kind!=="range")throw new ApplyError(400,"Numeric salary requires salaryKind single or range; unknown cannot have amounts.");
 if(typeof currency!=="string"||!recognizedCurrencies.has(currency))throw new ApplyError(400,"Numeric salary requires a verified ISO currency code; do not assume the currency.");
 if(kind==="single"&&(min==null||max!=null))throw new ApplyError(400,"Single salary requires salaryMin only. For a lower/upper bound use range, leaving the other bound blank.");
 if(min!=null&&max!=null&&Number(min)>Number(max))throw new ApplyError(400,"Invalid salary range: minimum exceeds maximum.");
}
export function createOpportunity(input:z.infer<typeof createSchema>){
 ensureWrite();return transaction(()=>{
  const data=input.application;
  const dupe=existingSource(input.source,undefined,"create");
  if(dupe){
    const original=row(String(dupe.applicationId));
    if(norm(original.company)!==norm(data.company)||norm(original.role)!==norm(data.role)||(data.jobUrl&&original.job_url&&normalizedUrl(data.jobUrl)!==normalizedUrl(original.job_url)))throw new ApplyError(409,"This source was already used for a different opportunity. Inspect the original record; do not reuse or invent source IDs.");
    return dupe;
  }
  validateAgentSalary({salary_kind:data.salaryKind,salary_min:data.salaryMin,salary_max:data.salaryMax,currency:data.currency},input.salaryBasis,data.salaryMin!=null||data.salaryMax!=null);
  const candidates=allRows().filter(a=>((!!data.jobUrl&&normalizedUrl(a.job_url)===normalizedUrl(data.jobUrl))||(norm(a.company)===norm(data.company)&&norm(a.role)===norm(data.role))));
  if(candidates.length)return {ok:false,duplicate:true,conflict:"Possible existing application; inspect these records, no new record created.",matches:candidates.map(a=>({id:a.id,company:a.company,role:a.role,status:a.status,revision:a.revision}))};
  const id=randomUUID(),stamp=now();
  const values=Object.fromEntries(Object.entries(data).filter(([,v])=>v!==undefined).map(([k,v])=>[column(k),bool(v)])) as Record<string,string|number|null>;
  const keys=Object.keys(values);
  sqlite.prepare("INSERT INTO applications (id,owner_id,status,ever_sent,created_at,last_updated,"+keys.join(",")+") VALUES (?,?,?,?,?,?, "+keys.map(()=>"?").join(",")+")").run(id,LOCAL_OWNER,"draft",0,Date.now(),stamp,...Object.values(values));
  const a=row(id);const eid=timeline(a,"status","Opportunità salvata","Da candidare; non è stata inviata.",input.source,null,"draft");
  return audit(a,"create",input.source,{},values,eid);
 });
}
function edit(input:{applicationId:string;expectedRevision:number;source:Source},action:string,choose:(app:RawApp)=>Record<string,string|number|null>,title:string,note:string){
 ensureWrite();return transaction(()=>{
  const dupe=existingSource(input.source,input.applicationId,action);if(dupe)return dupe;
  const a=row(input.applicationId);ensureRevision(a,input.expectedRevision);const changes=choose(a);
  const updated=patchRow(a,changes);const before=Object.fromEntries(Object.keys(changes).map(k=>[k,a[k]]));
  const eid=timeline(a,"status" in changes?"status":"note",title,note,input.source,"status" in changes?a.status:null,"status" in changes?updated.status:null);
  return audit(updated,action,input.source,before,changes,eid);
 });
}
export function fillMissing(input:z.infer<typeof fillSchema>){
 return edit(input,"fill",a=>{
  const changes:Record<string,string|number|null>={};
  for(const [k,v] of Object.entries(input.fields)){
   if(v==null||v==="")continue;
   const key=column(k),old=a[key];
   const unknownSalaryKind=key==="salary_kind"&&old==="unknown"&&a.salary_min==null&&a.salary_max==null;
   if(!unknownSalaryKind&&old!==null&&old!==""&&old!==v)throw new ApplyError(409,"Field "+k+" already has a value. Review manually; do not overwrite.");
   if(old!==v)changes[key]=v as string|number;
  }
  // Check only salary changes; unrelated enrichment must not be blocked by a legacy manual entry.
  if(["salary_kind","salary_min","salary_max","currency"].some(k=>k in changes)){
   const next={...a,...changes};
   validateAgentSalary({salary_kind:next.salary_kind,salary_min:next.salary_min,salary_max:next.salary_max,currency:next.currency},input.salaryBasis,input.fields.salaryMin!=null||input.fields.salaryMax!=null);
  }
  return changes;
 },"Dati mancanti aggiunti","Sono stati compilati soltanto campi ancora vuoti.");
}
export function scheduleFollowUp(input:z.infer<typeof followSchema>){return edit(input,"follow_up",a=>{
 if(!a.ever_sent&&!a.applied_date||a.status==="rejected"||a.status==="withdrawn")throw new ApplyError(409,"Follow-up only for submitted applications that are not rejected or withdrawn.");
 if(a.follow_up_date&&a.follow_up_date!==input.date)throw new ApplyError(409,"A different follow-up date is already set. Review manually.");
 if(a.follow_up_date===input.date)return {} as Record<string,string|number|null>;return {follow_up_date:input.date};
 },"Follow-up programmato","Data richiesta: "+input.date);}
export function archiveOpportunity(input:z.infer<typeof archiveSchema>){return edit(input,input.archive?"archive":"restore",a=>{
 if(a.ever_sent||a.applied_date)throw new ApplyError(409,"A submitted application cannot be archived as an opportunity.");
 if(input.archive&&a.status!==null&&a.status!=="draft"&&a.status!=="withdrawn")throw new ApplyError(409,"Unexpected state; review manually.");
 if(!input.archive&&a.status!=="withdrawn")throw new ApplyError(409,"Only archived opportunities can be restored.");
 return {status:input.archive?"withdrawn":"draft"};
 },input.archive?"Opportunità archiviata":"Opportunità ripristinata","Nessun dato eliminato.");}
export function addAgentNote(input:z.infer<typeof noteSchema>){return edit(input,"note",()=>({}),"Nota dell’agente",input.note);}
export function linkExactDocument(input:z.infer<typeof linkSchema>){
 ensureWrite();return transaction(()=>{
  const dupe=existingSource(input.source,input.applicationId,"link");if(dupe)return dupe;
  const a=row(input.applicationId);ensureRevision(a,input.expectedRevision);
  const doc=sqlite.prepare("SELECT id,kind FROM document_versions WHERE owner_id=? AND id=?").get(LOCAL_OWNER,input.documentId);
  if(!doc)throw new ApplyError(404,"Document not in this local archive.");
  const links=sqlite.prepare("SELECT document_id,slot FROM application_documents WHERE application_id=?").all(a.id);
  if(links.some(l=>l.document_id===input.documentId))return {ok:true,duplicate:true,applicationId:a.id,revision:a.revision};
  if(doc.kind!=="other"&&links.some(l=>l.slot===doc.kind))throw new ApplyError(409,"An exact version is already attached. The agent cannot replace the submitted document.");
  sqlite.prepare("INSERT INTO application_documents(application_id,document_id,slot) VALUES (?,?,?)").run(a.id,input.documentId,doc.kind);
  const updated=patchRow(a,{});
  const eid=timeline(a,"note","Documento associato","Versione esatta già presente nell’archivio locale.",input.source);
  return audit(updated,"link",input.source,{link:null},{link:input.documentId},eid);
 });
}
export async function listApplicationAnswers(input:z.infer<typeof getSchema>){
 const detail=await readApplication(LOCAL_OWNER,input.applicationId);
 return {applicationId:detail.application.id,revision:detail.application.revision,answers:detail.answers};
}
export function appendApplicationAnswers(input:z.infer<typeof appendAnswersSchema>){
 ensureWrite();return transaction(()=>{
  const action="answers:append",dupe=existingSource(input.source,input.applicationId,action);if(dupe)return dupe;
  if(input.source.provider==="web")throw new ApplyError(400,"A job posting or form is not proof of actual submitted answers. Use an actual submission receipt, exported submission, or explicit user confirmation.");
  const a=row(input.applicationId);ensureRevision(a,input.expectedRevision);
  const answerIds=appendVerifiedAnswers(LOCAL_OWNER,a.id,a.revision,input.answers);
  // No recruiter activity or sent status change; no duplication of sensitive answer text in audit history.
  const updated=row(a.id);
  return {...audit(updated,action,input.source,{}, {answerIds},null),answerIds};
 });
}
export function undoChange(input:z.infer<typeof undoSchema>){
 ensureWrite();return transaction(()=>{
  const change=sqlite.prepare("SELECT * FROM agent_changes WHERE id=?").get(input.changeId);
  if(!change)throw new ApplyError(404,"Agent change not found.");
  if(change.undone_at)return {ok:true,duplicate:true,changeId:input.changeId};
  if(change.action==="answers:append")throw new ApplyError(409,"Submitted answers can be edited or removed only manually. Agent undo cannot delete answer records.");
  if(change.action==="undo")throw new ApplyError(409,"An undo is not an ordinary change. Review manually.");
  const a=row(String(change.application_id));ensureRevision(a,input.expectedRevision);
  if(a.revision!==change.after_revision)throw new ApplyError(409,"A newer change exists. Undo would overwrite later work; review manually.");
  const before=JSON.parse(String(change.before_json)),after=JSON.parse(String(change.after_json));
  let patch:Record<string,string|number|null>={};
  if(change.action==="create"){if(a.ever_sent||a.applied_date)throw new ApplyError(409,"Application already submitted.");patch={status:"withdrawn"};}
  else if(change.action==="link"){
    sqlite.prepare("DELETE FROM application_documents WHERE application_id=? AND document_id=?").run(a.id,after.link);
  }else{
    for(const [key,value] of Object.entries(before))if(allowedColumns.has(key))patch[key]=value as string|number|null;
  }
  const updated=patchRow(a,patch);
  const eid=timeline(a,"note","Modifica dell’agente annullata","Correzione di "+input.changeId+". Lo storico originale resta disponibile.",undefined);
  sqlite.prepare("UPDATE agent_changes SET undone_at=? WHERE id=?").run(now(),input.changeId);
  if(String(change.action).startsWith("email:")&&change.evidence_json){
    const original=sourceSchema.safeParse(JSON.parse(String(change.evidence_json)));
    if(original.success){const key=threadKey(original.data);
      if(key){const others=sqlite.prepare("SELECT evidence_json FROM agent_changes WHERE application_id=? AND action LIKE 'email:%' AND undone_at IS NULL").all(a.id);
        const remains=others.some(r=>{const parsed=sourceSchema.safeParse(JSON.parse(String(r.evidence_json)));return parsed.success&&threadKey(parsed.data)===key;});
        if(!remains)sqlite.prepare("DELETE FROM agent_thread_links WHERE thread_key=? AND application_id=?").run(key,a.id);
      }
    }
  }
  return audit(updated,"undo",undefined,{},patch,eid);
 });
}
const view=(a:Workspace["applications"][number])=>({id:a.id,revision:a.revision,company:a.company,role:a.role,status:a.status,jobUrl:a.jobUrl,city:a.city,country:a.country,workMode:a.workMode,salaryKind:a.salaryKind,salaryMin:a.salaryMin,salaryMax:a.salaryMax,currency:a.currency,appliedDate:a.appliedDate,followUpDate:a.followUpDate,interviewAt:a.interviewAt,lastUpdated:a.lastUpdated,attachments:a.attachments});
export async function dashboard(){const workspace=await readWorkspace(LOCAL_OWNER);const q=applicationQueues(workspace.applications,romeNow());return {counts:q.counts,ongoing:q.ongoing.slice(0,100).map(view),upcoming:q.upcoming.slice(0,100).map(view),followUps:q.reminders.slice(0,100).map(r=>({application:view(r.app),due:r.due,explicit:r.explicit})),writeEnabled:writeEnabled()};}
export async function listApplications(input:z.infer<typeof listSchema>){
 const w=await readWorkspace(LOCAL_OWNER),q=applicationQueues(w.applications,romeNow());
 let entries=input.queue==="all"?w.applications:input.queue==="followups"?q.reminders.map(x=>x.app):q[input.queue];
 if(input.search)entries=entries.filter(a=>norm(a.company+" "+a.role+" "+(a.city??"")+" "+(a.country??"")).includes(norm(input.search!)));
 return {total:entries.length,offset:input.offset,applications:entries.slice(input.offset,input.offset+input.limit).map(view)};
}
export async function findApplication(input:z.infer<typeof findSchema>){
 const w=await readWorkspace(LOCAL_OWNER);let knownId:string|undefined;
 if(input.threadId){const link=sqlite.prepare("SELECT application_id FROM agent_thread_links WHERE thread_key=?").get(hash(input.provider??"gmail",input.account??"",input.threadId));knownId=link?String(link.application_id):undefined;}
 const matches=w.applications.map(a=>{let score=0;if(knownId===a.id)score+=100;if(input.jobUrl&&normalizedUrl(a.jobUrl)===normalizedUrl(input.jobUrl))score+=80;
 if(input.company&&norm(a.company)===norm(input.company))score+=30;else if(input.company&&norm(a.company).includes(norm(input.company)))score+=10;
 if(input.role&&norm(a.role)===norm(input.role))score+=30;else if(input.role&&norm(a.role).includes(norm(input.role)))score+=10;return {a,score};}).filter(m=>m.score>0).sort((a,b)=>b.score-a.score);
 return {matches:matches.slice(0,input.limit).map(m=>({...view(m.a),score:m.score})),ambiguous:matches.length!==1||matches[0]?.score<60,knownThread:!!knownId};
}
export async function getApplication(input:z.infer<typeof getSchema>){const {answers:_answers,...detail}=await readApplication(LOCAL_OWNER,input.applicationId);return detail;}
export async function listDocuments(){const w=await readWorkspace(LOCAL_OWNER);return {documents:w.documents};}
export async function getProfile(){
 const state=await readCareerProfile(LOCAL_OWNER,"");
 const {toolIcons:_toolIcons,socialLinks,...profile}=state.profile;
 // MCP returns information, not binary icon artwork or photographs.
 return {...state,profile:{...profile,socialLinks:socialLinks?.map(({icon:_icon,...link})=>link)}};
}
export async function history(input:z.infer<typeof historySchema>){row(input.applicationId);return {changes:sqlite.prepare("SELECT id,action,source_key,evidence_json,before_json,after_json,after_revision,event_id,created_at,undone_at FROM agent_changes WHERE application_id=? ORDER BY created_at DESC LIMIT ?").all(input.applicationId,input.limit)};}

export const descriptionSchema=z.object({...editBase,confirmed:z.literal(true),jobDescription:z.string().trim().min(1).max(240000)}).strict();
export function setDescription(input:z.infer<typeof descriptionSchema>){
 return edit(input,"description",()=>({job_description:input.jobDescription}),"Descrizione aggiornata","Testo verificato e approvato.");
}
