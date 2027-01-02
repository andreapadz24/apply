import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createServer} from "node:net";
import {request as httpRequest} from "node:http";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";

const artifactDir=resolve(process.env.APPLY_TEST_DIST??"dist");
const getPort=()=>new Promise((resolve,reject)=>{const s=createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on("error",reject);});
const waitStart=(child)=>new Promise((resolve,reject)=>{let buf="";const timer=setTimeout(()=>reject(Error("Local server startup deadline: "+buf)),15000);child.stdout.on("data",chunk=>{buf+=chunk;if(buf.includes("Apply is running on")){clearTimeout(timer);resolve();}});child.stderr.on("data",chunk=>{buf+=chunk;});child.once("exit",code=>{clearTimeout(timer);reject(Error("Local server exited: "+code+" "+buf));});});
const stop=(child)=>new Promise(resolve=>{if(!child||child.exitCode!==null)return resolve();child.once("exit",resolve);child.kill();});
const source=(id,threadId="thread-test",provider="gmail")=>({provider,account:"fixture-mailbox",id,...(threadId?{threadId}:{}),occurredAt:"2026-12-30T12:00:00Z",excerpt:"Synthetic evidence for test only"});
const fixturePDF=new File(["%PDF-1.4\n% synthetic bytes\n%%EOF"],"fixture.pdf",{type:"application/pdf"});
const fixturePNG=new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDfoAAAAASUVORK5CYII=","base64")],"fixture.png",{type:"image/png"});

test("Standalone HTTP + actual MCP stdio share one private database safely",{timeout:90000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),"apply-e2e-"));
 const port=await getPort(),base="http://127.0.0.1:"+port;let child,readClient,writer,cookie;let operations=0;
 const start=async()=>{child=spawn(process.execPath,[join(artifactDir,"server.mjs")],{env:{...process.env,APPLY_DATA_DIR:dir,APPLY_PORT:String(port)},stdio:["ignore","pipe","pipe"]});await waitStart(child);
  const r=await fetch(base);assert.equal(r.status,200);assert.match(r.headers.get("content-security-policy"),/frame-ancestors 'none'/);assert.match(r.headers.get("set-cookie"),/HttpOnly; SameSite=Strict/);cookie=r.headers.get("set-cookie").split(";")[0];assert.match(await r.text(),/id="root"/);};
 const req=async(path,method="GET",data,status=200,extra={})=>{
  const form=data instanceof FormData;
  const r=await fetch(base+"/api/"+path,{method,headers:{cookie,...(method!=="GET"?{origin:base}:{}),...(data&&!form?{"content-type":"application/json"}:{}),...extra},body:data?(form?data:JSON.stringify(data)):undefined});
  const v=r.headers.get("content-type")?.startsWith("application/json")?await r.json():r;
  assert.equal(r.status,status,method+" "+path+" response "+JSON.stringify(v));operations++;return v;};
 const connect=async(write)=>{
  const client=new Client({name:"apply-test",version:"0.1.0"});
  const transport=new StdioClientTransport({command:process.execPath,args:[join(artifactDir,"mcp.mjs")],env:{APPLY_DATA_DIR:dir,APPLY_MCP_WRITE:write?"1":"0",...(process.platform==="win32"?{TEMP:tmpdir(),TMP:tmpdir()}:{TMPDIR:tmpdir()})},stderr:"pipe"});
  await client.connect(transport);return client;};
 const mcp=async(client,name,args={},fail=false)=>{
  const r=await client.callTool({name,arguments:args});const raw=r.content.find(c=>c.type==="text")?.text;let val=r.structuredContent; if(!val){try{val=JSON.parse(raw);}catch{val={error:raw}}}
  assert.equal(!!r.isError,fail,name+" "+JSON.stringify(val));operations++;return val;};
 const write=(name,args,fail=false)=>mcp(writer,name,args,fail);
 const read=(name,args={})=>mcp(writer,name,args);
 const ws=()=>req("workspace");
 const app=(id)=>req("applications/"+id);
 const upload=async(kind,file,name,master=false,baseId)=>{const data=new FormData();data.set("id",crypto.randomUUID());data.set("kind",kind);data.set("name",name);data.set("file",file);if(master)data.set("master","1");if(baseId)data.set("baseId",baseId);return req("documents","POST",data,201);};
 try{
  await start();
  assert.equal((await fetch(base+"/api/workspace")).status,401);
  await req("cloud-setup","GET",undefined,400);
  await req("cloud-setup","POST",{action:"status"},403,{origin:"https://other.invalid"});
  await req("cloud-setup","POST",{action:"status"},401,{cookie:""});
  await req("cloud-setup","POST",{action:"status"},400,{"content-type":"text/plain"});
  await req("cloud-setup","POST",{action:"status",padding:"x".repeat(2050)},413);
  // Public HTML is safe to open through a normal cross-site top-level link;
  // API data and embedded requests remain unavailable to cross-site callers.
  const navigation={"sec-fetch-site":"cross-site","sec-fetch-mode":"navigate","sec-fetch-dest":"document"};
  const rawStatus=(path,headers)=>new Promise((resolve,reject)=>{const r=httpRequest({hostname:"127.0.0.1",port,path,headers},res=>{res.resume();resolve(res.statusCode);});r.on("error",reject);r.end();});
  assert.equal(await rawStatus("/",navigation),200);
  assert.equal(await rawStatus("/",{...navigation,"sec-fetch-dest":"iframe"}),403);
  assert.equal(await rawStatus("/api/workspace",{...navigation,cookie}),403);
  assert.equal(await rawStatus("/",{...navigation,origin:"https://evil.invalid"}),403);
  assert.equal((await fetch(base+"/api/workspace",{headers:{cookie,origin:"https://evil.invalid"}})).status,403);
  assert.equal(await new Promise((resolve,reject)=>{const r=httpRequest({hostname:"127.0.0.1",port,path:"/",headers:{Host:"evil.invalid:"+port}},res=>{res.resume();resolve(res.statusCode);});r.on("error",reject);r.end();}),403);
  assert.equal((await fetch(base+"/api/applications",{method:"POST",headers:{cookie,"content-type":"application/json"},body:"{}"})).status,403);
  assert.equal((await fetch(base+"/app.js")).status,200);assert.equal((await fetch(base+"/app.css")).status,200);
  assert.equal((await fetch(base+"/vendor/pdfjs/build/pdf.min.mjs")).status,200);
  assert.equal((await fetch(base+"/.openai/hosting.json")).status,404);
  assert.deepEqual(await ws(),{applications:[],documents:[]});

  // The geodata search is local and cannot modify records. Auth, locale, aliases and free input.
  assert.equal((await fetch(base+"/api/geo?kind=city&q=London")).status,401);
  const citySearch=(q,country="",locale="en")=>req("geo?"+new URLSearchParams({kind:"city",q,country,locale}));
  const countrySearch=(q,locale)=>req("geo?"+new URLSearchParams({kind:"country",q,locale}));
  const coldStart=performance.now();
  const london=await citySearch("Londra"); assert.ok(london.some(r=>r.countryCode==="GB"&&r.name==="London"));
  console.log("Cold worldwide search ms:",Math.round(performance.now()-coldStart));
  assert.equal((await countrySearch("Italie","fr"))[0].countryCode,"IT");
  assert.equal((await countrySearch("Deutschland","en"))[0].name,"Germany");
  assert.equal((await countrySearch("UK","en"))[0].countryCode,"GB");
  assert.equal((await countrySearch("España","es"))[0].name,"España");
  assert.equal((await countrySearch("Italia","it"))[0].name,"Italia");
  assert.equal((await countrySearch("Germany","de"))[0].name,"Deutschland");
  assert.ok((await citySearch("Munich","Germany")).some(r=>r.countryCode==="DE"));
  assert.ok((await citySearch("sao paulo","Brazil")).some(r=>r.countryCode==="BR"));
  assert.ok((await citySearch("東京","Japan")).some(r=>r.countryCode==="JP"));
  assert.ok((await citySearch("Springfield","United States")).every(r=>r.countryCode==="US"));
  assert.deepEqual(await citySearch("a"),[]);assert.deepEqual(await citySearch("unfindable-location-zzzz"),[]);
  assert.deepEqual(await ws(),{applications:[],documents:[]});

  let profile=await req("profile");assert.equal(profile.profile.name,"");assert.equal(profile.profile.email,"");assert.deepEqual(profile.profile.experience,[]);
  readClient=await connect(false);assert.equal((await mcp(readClient,"apply_policy")).writeEnabled,false);assert.equal((await mcp(readClient,"apply_dashboard")).counts.submitted,0);
  await mcp(readClient,"apply_create_opportunity",{application:{company:"Fictional Labs",role:"Operations Associate"},source:source("readonly","", "manual")},true);
  const guide=await readClient.readResource({uri:"apply://guide/workflow"});
  assert.equal(guide.contents[0].text,await readFile("skills/apply-workflow/SKILL.md","utf8"));
  writer=await connect(true);const tools=await writer.listTools();assert.equal(tools.tools.length,25);assert.ok(tools.tools.every(tool=>tool.inputSchema.type==="object"));assert.equal((await read("apply_policy")).writeEnabled,true);
  // Create from an agent and verify the actual web API observes identical facts.
  const posting={company:"Fictional Labs",role:"Operations Associate",jobUrl:"https://example.invalid/job",salaryKind:"range",salaryMin:45000,salaryMax:55000,currency:"EUR",workMode:"remote"};
  const created=await write("apply_create_opportunity",{application:posting,salaryBasis:"annual_gross_base",source:source("offer-source","", "web")});
  assert.equal(created.status,"draft");const id=created.applicationId;
  assert.equal((await ws()).applications[0].id,id);assert.equal((await read("apply_dashboard")).counts.pending,1);
  assert.equal((await write("apply_create_opportunity",{application:posting,salaryBasis:"annual_gross_base",source:source("offer-source","", "web")})).duplicate,true);
  const duplicate=await write("apply_create_opportunity",{application:posting,salaryBasis:"annual_gross_base",source:source("different","", "web")});assert.equal(duplicate.ok,false);assert.equal((await ws()).applications.length,1);
  assert.equal((await read("apply_find_application",{company:posting.company,role:posting.role})).matches[0].id,id);
  const receipt={applicationId:id,match:{company:posting.company,role:posting.role},kind:"receipt",source:source("receipt")};
  const datedReceipt={...receipt,submittedDate:"2026-12-29"};
  const preview=await read("apply_preview_email_event",datedReceipt);assert.equal(preview.preview,true);assert.equal(preview.toStatus,"sent");
  const receiptResult=await write("apply_record_email_event",{...datedReceipt,expectedRevision:preview.expectedRevision});assert.equal(receiptResult.status,"sent");
  let d=await app(id);assert.equal(d.application.everSent,true);assert.equal(d.application.status,"sent");assert.equal(d.application.appliedDate,"2026-12-29");assert.equal((await read("apply_dashboard")).counts.active,1);
  const beforeEvents=d.events.length;
  assert.equal((await write("apply_record_email_event",{...receipt,expectedRevision:0})).duplicate,true);assert.equal((await app(id)).events.length,beforeEvents);
  await write("apply_record_email_event",{...receipt,kind:"rejection",expectedRevision:d.application.revision},true);
  // Conflicting match or no proof never changes anything.
  await mcp(writer,"apply_preview_email_event",{...receipt,source:source("wrong","other"),kind:"rejection",match:{company:"Unrelated",role:posting.role}},true);
  await mcp(writer,"apply_preview_email_event",{...receipt,source:source("unknown","newthread"),kind:"rejection",match:{}},true);
  // Manual write bumps revision; stale agent and stale manual editor are rejected.
  const rev=d.application.revision;d=await req("applications/"+id,"PATCH",{notes:"Keep manual note",city:"Fixture City"},200,{"if-match":String(rev)});
  await req("applications/"+id,"PATCH",{city:"stale"},409,{"if-match":String(rev)});
  await write("apply_record_email_event",{...receipt,kind:"assessment",source:source("assessment"),expectedRevision:rev},true);
  assert.equal((await app(id)).application.notes,"Keep manual note");
  const filled=await write("apply_fill_missing_fields",{applicationId:id,expectedRevision:d.application.revision,fields:{country:"Italy"},source:source("fill","", "web")});
  await write("apply_fill_missing_fields",{applicationId:id,expectedRevision:filled.revision,fields:{city:"Overwrite"},source:source("overwrite","", "web")},true);
  const assessment=await write("apply_record_email_event",{...receipt,kind:"assessment",source:source("assessment"),expectedRevision:filled.revision,match:{}});assert.equal(assessment.status,"assessment");
  const interview=await write("apply_record_email_event",{...receipt,kind:"interview",source:source("interview"),expectedRevision:assessment.revision,match:{},interviewAt:"2027-01-10T12:00"});assert.equal(interview.status,"interview");
  const lateReceipt=await write("apply_record_email_event",{...receipt,source:source("late-confirm"),expectedRevision:interview.revision,match:{}});assert.equal(lateReceipt.status,"interview");
  const follow=await write("apply_schedule_follow_up",{applicationId:id,expectedRevision:lateReceipt.revision,date:"2027-01-11",source:source("followup","", "manual")});
  await write("apply_schedule_follow_up",{applicationId:id,expectedRevision:follow.revision,date:"2027-01-12",source:source("followup-conflict","", "manual")},true);
  const decline=await write("apply_record_email_event",{...receipt,kind:"rejection",source:source("rejection"),expectedRevision:follow.revision,match:{}});assert.equal(decline.status,"rejected");let counts=(await read("apply_dashboard")).counts;assert.equal(counts.rejected,1);assert.equal(counts.active,0);assert.equal(counts.followUps,0);
  const undo=await write("apply_undo_change",{changeId:decline.changeId,expectedRevision:decline.revision});assert.equal(undo.status,"interview");assert.equal((await read("apply_dashboard")).counts.rejected,0);
  const undoneReplay=await write("apply_record_email_event",{...receipt,kind:"rejection",source:source("rejection"),expectedRevision:undo.revision,match:{}});assert.equal(undoneReplay.undone,true);assert.equal((await app(id)).application.status,"interview");
  // Manual and agent history stay independent.
  const note=await write("apply_add_note",{applicationId:id,expectedRevision:undo.revision,note:"Synthetic agent note",source:source("note","", "manual")});d=await req("applications/"+id,"PATCH",{notes:"Newer manual edit"},200,{"if-match":String(note.revision)});
  await write("apply_undo_change",{changeId:note.changeId,expectedRevision:d.application.revision},true);
  // Documents: exact bytes, CV A attached, master A -> B -> A and delete B never changes A.
  const cvA=await upload("cv",fixturePDF,"CV A",true);const cvB=await upload("cv",fixturePDF,"CV B",false,cvA.id);assert.equal(cvB.seriesId,cvA.id);
  const cover=await req("documents/letters","POST",{name:"Cover",body:"Synthetic text"},201);
  const extra=await upload("other",fixturePNG,"Attachment");
  const pdfResponse=await req("documents/"+cvA.id+"/file");assert.equal(pdfResponse.headers.get("content-type"),"application/pdf");assert.equal((await pdfResponse.arrayBuffer()).byteLength,fixturePDF.size);
  const linked=await write("apply_link_document",{applicationId:id,expectedRevision:d.application.revision,documentId:cvA.id,source:source("link-a","", "manual")});
  await write("apply_link_document",{applicationId:id,expectedRevision:linked.revision,documentId:cvB.id,source:source("replace-b","", "manual")},true);
  await req("documents/"+cvA.id,"DELETE",undefined,409);
  profile=await req("profile","PUT",{profile:{...profile.profile,name:"Sample User",masterDocId:cvA.id,masterCoverDocId:cover.id},revision:profile.revision});
  profile=await req("profile","PUT",{profile:{...profile.profile,masterDocId:cvB.id},revision:profile.revision});
  await req("documents/"+cvB.id,"DELETE",undefined,409);
  profile=await req("profile","PUT",{profile:{...profile.profile,masterDocId:cvA.id},revision:profile.revision});
  await req("documents/"+cvB.id,"DELETE");assert.equal((await req("profile")).profile.masterDocId,cvA.id);
  assert.deepEqual((await app(id)).application.attachments.filter(x=>x.kind==="cv").map(x=>x.id),[cvA.id]);
  assert.equal((await req("documents/"+cvA.id+"/file")).headers.get("content-length"),String(fixturePDF.size));
  // Profile revision, logo and document association flows established in the private version.
  await req("profile","PUT",{profile:profile.profile,revision:0},409);
  const portrait=new FormData();portrait.set("file",fixturePNG);await req("profile/photo","PUT",portrait);assert.equal((await (await req("profile/photo")).arrayBuffer()).byteLength,fixturePNG.size);await req("profile/photo","DELETE");
  const logo=new FormData();logo.set("file",fixturePNG);d=await req("applications/"+id+"/logo","PUT",logo);assert.equal(d.application.hasLogo,true);
  assert.equal((await (await req("applications/"+id+"/logo")).arrayBuffer()).byteLength,fixturePNG.size);
  d=await req("applications/"+id+"/documents","POST",{documentId:extra.id});assert.ok(d.application.attachments.some(a=>a.id===extra.id));
  const copy=await req("applications/"+id+"/duplicate","POST",{id:crypto.randomUUID()},201);assert.equal(copy.application.status,"draft");assert.equal(copy.application.everSent,false);assert.equal(copy.application.hasLogo,true);assert.equal(copy.application.attachments.length,d.application.attachments.length);
  const archived=await write("apply_archive_opportunity",{applicationId:copy.application.id,expectedRevision:copy.application.revision,archive:true,source:source("archive","", "manual")});assert.equal(archived.status,"withdrawn");assert.equal((await read("apply_dashboard")).counts.archived,1);
  const restored=await write("apply_archive_opportunity",{applicationId:copy.application.id,expectedRevision:archived.revision,archive:false,source:source("restore","", "manual")});assert.equal(restored.status,"draft");
  await req("applications/"+copy.application.id,"DELETE");
  const manualEvent=await req("applications/"+id+"/events","POST",{id:crypto.randomUUID(),type:"note",happenedAt:"2027-01-01T10:00",title:"Manual timeline",note:"Fixture"},201);assert.ok(manualEvent.events.some(e=>e.title==="Manual timeline"));
  const csv=await (await req("export")).text();assert.match(csv,/Fictional Labs/);assert.match(csv,/CV A/);
  assert.ok((await read("apply_history",{applicationId:id})).changes.length>5);
  await stop(child);await start();assert.equal((await ws()).applications.length,1);assert.equal((await req("profile")).profile.masterDocId,cvA.id);assert.deepEqual((await app(id)).application.attachments.filter(x=>x.kind==="cv").map(x=>x.id),[cvA.id]);
  assert.equal((await read("apply_dashboard")).counts.submitted,1);
  // A verified salary can fill an explicitly unknown salary, not overwrite a known amount.
  const unknown=await write("apply_create_opportunity",{application:{company:"Fictional Salary",role:"Coordinator",salaryKind:"unknown"},source:source("unknown-salary","", "web")});
  const salary=await write("apply_fill_missing_fields",{applicationId:unknown.applicationId,expectedRevision:unknown.revision,fields:{salaryKind:"range",salaryMin:35000,salaryMax:42000,currency:"EUR"},salaryBasis:"annual_gross_base",source:source("verified-salary","", "web")});
  assert.equal((await app(unknown.applicationId)).application.salaryMin,35000);
  await write("apply_fill_missing_fields",{applicationId:unknown.applicationId,expectedRevision:salary.revision,fields:{salaryMin:50000},source:source("conflicting-salary","", "web")},true);
  // Source metadata, compensation structure and date evidence validation at the actual MCP boundary.
  let recordCount=(await ws()).applications.length;
  const incomplete={company:"Fictional Regional",role:"Support Lead",workMode:"remote",workDetails:"Open to EEA residents; country and city unspecified",compensationNotes:"GBP 4,000/month; gross/net and base/OTE not stated."};
  const regional=await write("apply_create_opportunity",{application:incomplete,source:source("regional","", "web")});
  d=(await app(regional.applicationId)).application;
  assert.equal(d.country,null);assert.equal(d.city,null);assert.equal(d.salaryMin,null);assert.equal(d.salaryMax,null);assert.equal(d.currency,null);assert.equal(d.appliedDate,null);assert.equal(d.everSent,false);assert.equal(d.compensationNotes,incomplete.compensationNotes);
  assert.equal((await ws()).applications.length,++recordCount);
  await write("apply_create_opportunity",{application:{...incomplete,role:"Other Role"},source:source("regional","", "web")},true);
  const invalidSalary=[
    {salaryKind:"unknown",salaryMin:50000,currency:"EUR"},
    {salaryKind:"single",salaryMin:45000,salaryMax:50000,currency:"EUR"},
    {salaryKind:"single",salaryMax:50000,currency:"EUR"},
    {salaryKind:"range",salaryMin:60000,salaryMax:50000,currency:"EUR"},
    {salaryKind:"range",salaryMin:45000,salaryMax:55000},
    {salaryKind:"range",salaryMin:45000,currency:"XYZ"},
    {salaryMin:45000,currency:"EUR"},
    {salaryKind:"range"},
  ];
  for(const [index,fields] of invalidSalary.entries()){
    await write("apply_create_opportunity",{application:{company:"Fictional Invalid",role:"Role "+index,...fields},salaryBasis:"annual_gross_base",source:source("salary-invalid-"+index,"","web")},true);
  }
  await write("apply_create_opportunity",{application:{company:"Fictional Invalid",role:"Unattested",salaryKind:"single",salaryMin:50000,currency:"EUR"},source:source("unattested","", "web")},true);
  assert.equal((await ws()).applications.length,recordCount);
  for(const [index,fields] of [{salaryKind:"range",salaryMin:48000,currency:"GBP"},{salaryKind:"range",salaryMax:58000,currency:"USD"},{salaryKind:"single",salaryMin:49000,currency:"CHF"}].entries()){
    const item=await write("apply_create_opportunity",{application:{company:"Fictional Pay",role:"Role "+index,...fields},salaryBasis:"annual_gross_base",source:source("verified-pay-"+index,"","web")});
    const stored=(await app(item.applicationId)).application;assert.equal(stored.salaryKind,fields.salaryKind);assert.equal(stored.salaryMin,fields.salaryMin??null);assert.equal(stored.salaryMax,fields.salaryMax??null);assert.equal(stored.currency,fields.currency);
  }
  recordCount+=3;assert.equal((await ws()).applications.length,recordCount);
  const regionalReceipt={applicationId:regional.applicationId,match:{company:incomplete.company,role:incomplete.role},kind:"receipt",source:source("delayed-confirmation","receipt-thread")};
  await write("apply_preview_email_event",{...regionalReceipt,submittedDate:"2027-01-03"},true);
  await write("apply_preview_email_event",{...regionalReceipt,submittedDate:"2026-02-31"},true);
  await write("apply_preview_email_event",{...regionalReceipt,kind:"reply",submittedDate:"2026-12-29"},true);
  await write("apply_preview_email_event",{...regionalReceipt,source:source("manual-wrong","","manual"),match:{company:"Other Company"}},true);
  assert.equal((await app(regional.applicationId)).application.appliedDate,null);
  const delayedPreview=await read("apply_preview_email_event",regionalReceipt);assert.equal(delayedPreview.changes.applied_date,undefined);
  const delayed=await write("apply_record_email_event",{...regionalReceipt,expectedRevision:delayedPreview.expectedRevision});
  d=(await app(regional.applicationId)).application;
  assert.equal(d.everSent,true);assert.equal(d.appliedDate,null);assert.equal(d.status,"sent");
  const queues=await read("apply_dashboard");assert.equal(queues.counts.submitted,2);assert.ok(queues.ongoing.some(x=>x.id===regional.applicationId));
  const later=await write("apply_record_email_event",{...regionalReceipt,source:source("date-confirmed","","manual"),submittedDate:"2026-12-23",expectedRevision:delayed.revision});assert.equal((await app(regional.applicationId)).application.appliedDate,"2026-12-23");
  await write("apply_record_email_event",{...regionalReceipt,source:source("wrong-date","","manual"),submittedDate:"2026-12-24",expectedRevision:later.revision},true);
  assert.equal((await app(regional.applicationId)).application.appliedDate,"2026-12-23");
  await write("apply_fill_missing_fields",{applicationId:regional.applicationId,expectedRevision:later.revision,fields:{salaryKind:"range",salaryMin:60000,salaryMax:50000,currency:"GBP"},salaryBasis:"annual_gross_base",source:source("fill-invalid","","web")},true);
  await write("apply_fill_missing_fields",{applicationId:regional.applicationId,expectedRevision:later.revision,fields:{salaryKind:"single",salaryMin:50000,currency:"GBP"},source:source("fill-unattested","","web")},true);
  d=(await app(regional.applicationId)).application;assert.equal(d.salaryMin,null);assert.equal(d.compensationNotes,incomplete.compensationNotes);assert.equal(d.revision,later.revision);
  await write("apply_create_opportunity",{application:{company:"Fictional Bad Evidence",role:"Role"},source:{...source("bad-source","","web"),occurredAt:"2026-02-31T12:00Z"}},true);
  await write("apply_create_opportunity",{application:{company:"Fictional Bad Evidence",role:"Role",appliedDate:"2026-12-30"},source:source("date-in-draft","","web")},true);
  assert.equal((await ws()).applications.length,recordCount);
  // Per-application answers: exact text, explicit state, CAS, and strict application scope.
  const baseline=await app(id);
  assert.deepEqual(baseline.answers,[]);
  const add=async(appId,revision,title,answer,state="draft")=>req("applications/"+appId+"/answers","POST",{title,answer,state},201,{"if-match":String(revision)});
  const firstAnswer=await add(id,baseline.application.revision,"Why this role?","  Exact submitted text.\nSecond line: ä / 日本語  ","submitted");
  assert.equal(firstAnswer.answers[0].answer,"  Exact submitted text.\nSecond line: ä / 日本語  ");
  assert.equal(firstAnswer.answers[0].origin,"manual");assert.equal(firstAnswer.application.lastUpdated,baseline.application.lastUpdated);
  const a1=firstAnswer.answers[0].id;
  let answersState=await add(id,firstAnswer.application.revision,"Availability","From March","draft");
  const a2=answersState.answers[1].id;
  await req("applications/"+id+"/answers/"+a1,"PATCH",{title:"Changed",answer:"Should fail",state:"submitted"},409,{"if-match":String(firstAnswer.application.revision)});
  answersState=await req("applications/"+id+"/answers/"+a2,"PATCH",{title:"Availability",answer:"From April",state:"unknown"},200,{"if-match":String(answersState.application.revision)});
  assert.equal(answersState.answers[1].answer,"From April");assert.equal(answersState.answers[1].state,"unknown");
  const revBeforeOrder=answersState.application.revision;
  await req("applications/"+id+"/answers/order","PUT",{ids:[a2,a2]},400,{"if-match":String(revBeforeOrder)});
  answersState=await req("applications/"+id+"/answers/order","PUT",{ids:[a2,a1]},200,{"if-match":String(revBeforeOrder)});
  assert.deepEqual(answersState.answers.map(a=>a.id),[a2,a1]);assert.equal(answersState.application.revision,revBeforeOrder+1);
  const isolated=await req("applications","POST",{company:"Fictional Isolated",role:"Different Role"},201);
  const otherId=isolated.application.id;
  await req("applications/"+otherId+"/answers/"+a1,"PATCH",{title:"Cross-record",answer:"Should fail",state:"draft"},404,{"if-match":String(isolated.application.revision)});
  await req("applications/"+otherId+"/answers","POST",{title:"Not yet sent",answer:"Draft",state:"submitted"},409,{"if-match":String(isolated.application.revision)});
  await req("applications/"+otherId+"/answers/"+a1,"DELETE",undefined,404,{"if-match":String(isolated.application.revision)});
  assert.deepEqual((await app(otherId)).answers,[]);
  const toolArgs={applicationId:id,expectedRevision:answersState.application.revision,source:source("submitted-answers","","manual"),confirmedSubmitted:true,answers:[{title:"Compensation expectation",answer:"GBP 45,000 gross p.a.\nOpen to discussing."}]};
  await mcp(readClient,"apply_append_application_answers",toolArgs,true);
  await write("apply_append_application_answers",{...toolArgs,confirmedSubmitted:false},true);
  await write("apply_append_application_answers",{...toolArgs,source:source("posting-is-not-evidence","","web")},true);
  await write("apply_append_application_answers",{...toolArgs,applicationId:otherId,expectedRevision:isolated.application.revision,source:source("not-sent","","manual")},true);
  await write("apply_append_application_answers",{...toolArgs,source:source("existing-question","","manual"),answers:[{title:"Availability",answer:"Overwrite attempt"}]},true);
  const savedAnswers=await write("apply_append_application_answers",toolArgs);assert.equal(savedAnswers.answerIds.length,1);
  assert.equal((await write("apply_append_application_answers",toolArgs)).duplicate,true);
  const answerResult=await read("apply_list_application_answers",{applicationId:id});
  assert.equal(answerResult.answers.length,3);assert.equal(answerResult.answers[2].answer,toolArgs.answers[0].answer);assert.equal(answerResult.answers[2].origin,"agent");assert.equal(answerResult.answers[2].state,"submitted");
  assert.equal("answers" in await read("apply_get_application",{applicationId:id}),false);
  await write("apply_undo_change",{changeId:savedAnswers.changeId,expectedRevision:savedAnswers.revision},true);
  const staleSource={...toolArgs,source:source("new-source","","manual")};
  await write("apply_append_application_answers",staleSource,true);
  const manualEdited=await req("applications/"+id+"/answers/"+savedAnswers.answerIds[0],"PATCH",{title:"Compensation expectation",answer:"GBP 45,000 gross p.a. (corrected manually)",state:"submitted"},200,{"if-match":String(savedAnswers.revision)});
  assert.equal(manualEdited.answers[2].origin,"manual");
  const removedAnswer=await req("applications/"+id+"/answers/"+savedAnswers.answerIds[0],"DELETE",undefined,200,{"if-match":String(manualEdited.application.revision)});
  assert.equal(removedAnswer.answers.length,2);
  assert.equal((await write("apply_append_application_answers",toolArgs)).duplicate,true);assert.equal((await app(id)).answers.length,2);
  await req("applications/"+id+"/answers","POST",{title:"No revision",answer:"Should fail",state:"draft"},400);
  const duplicateAnswers=await req("applications/"+id+"/duplicate","POST",{id:crypto.randomUUID()},201);assert.deepEqual(duplicateAnswers.answers,[]);await req("applications/"+duplicateAnswers.application.id,"DELETE");
  const exported=await (await req("export")).text();assert.match(exported,/Risposte alla candidatura/);assert.match(exported,/Exact submitted text/);
  const isolatedAnswer=await add(otherId,isolated.application.revision,"Question","Isolated draft");
  assert.equal(isolatedAnswer.answers.length,1);await req("applications/"+otherId,"DELETE");
  await req("applications/"+otherId+"/answers","GET",undefined,404);
  await req("language","PUT",{language:"bad"},400);
  await req("language","PUT",{language:"fr"},403,{origin:"https://example.invalid"});
  assert.equal((await req("language","PUT",{language:"de"})).language,"de");
  await stop(child);await start();
  assert.match(await (await fetch(base)).text(),/<meta name="apply-language" content="de">/);
  assert.deepEqual((await app(id)).answers.map(a=>a.id),[a2,a1]);
  assert.equal((await app(id)).answers[0].answer,"From April");
  assert.equal((await read("apply_get_profile")).profile.name,"Sample User");
  assert.equal("toolIcons" in (await read("apply_get_profile")).profile,false);
  const profileState=await read("apply_get_profile");
  const update={confirmed:true,expectedRevision:profileState.revision,fields:{summary:"Synthetic summary"}};
  assert.equal((await mcp(readClient,"apply_update_profile",update,true)).status,403);
  const updatedProfile=await write("apply_update_profile",update);
  assert.equal((await write("apply_update_profile",update,true)).status,409);
  assert.equal((await read("apply_get_profile")).profile.summary,update.fields.summary);
  const image={confirmed:true,filename:"photo.png",base64:Buffer.from(await fixturePNG.arrayBuffer()).toString("base64")};
  const photoArgs={...image,expectedRevision:updatedProfile.revision,photoUpdatedAt:profileState.photoUpdatedAt};
  await write("apply_set_profile_photo",photoArgs);
  assert.equal((await write("apply_set_profile_photo",photoArgs,true)).status,409);
  const logoArgs={...image,applicationId:id,expectedRevision:(await app(id)).application.revision};
  const mark=await write("apply_set_company_logo",logoArgs);
  assert.equal(mark.hasLogo,true);
  assert.equal((await write("apply_set_company_logo",logoArgs,true)).status,409);
  const description={confirmed:true,applicationId:id,expectedRevision:mark.revision,jobDescription:"Updated test description",source:source("new-description","","web")};
  await write("apply_set_job_description",description);
  assert.equal((await app(id)).application.jobDescription,description.jobDescription);
  const attachment={...image,id:crypto.randomUUID(),kind:"other",name:"Synthetic image"};
  await write("apply_upload_document",{...attachment,filename:"../photo.png"},true);
  await write("apply_upload_document",{...attachment,base64:"YWJj"},true);
  await write("apply_upload_document",{...attachment,confirmed:false},true);
  assert.equal((await write("apply_upload_document",attachment)).documentId,attachment.id);
  assert.equal((await write("apply_upload_document",attachment)).documentId,attachment.id);
  const coverArgs={confirmed:true,id:crypto.randomUUID(),name:"Sample",body:"Synthetic letter"};
  assert.equal((await write("apply_write_letter",coverArgs)).documentId,coverArgs.id);
  t.diagnostic("Verified "+operations+" HTTP/MCP calls plus state, identity, file-byte and conflict assertions. No real data used.");
 }finally{
  await readClient?.close().catch(()=>{});await writer?.close().catch(()=>{});await stop(child);await rm(dir,{recursive:true,force:true});
 }
});
