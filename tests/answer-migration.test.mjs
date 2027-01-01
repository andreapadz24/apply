import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile,mkdtemp,chmod,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawn} from "node:child_process";
import {createServer} from "node:net";

for(const legacyBeta of [false,true])test(legacyBeta?"Previous mobile beta migrates 0005 and 0007 without altering existing rows or document bytes":"Existing 0.4.0 database migrates additively without modifying existing application rows",{timeout:30000},async()=>{
 const dir=await mkdtemp(join(tmpdir(),"apply-answers-migration-"));
 const dbPath=join(dir,"apply.sqlite"),db=new DatabaseSync(dbPath);let child;
 try{
  if(process.platform!=="win32")await chmod(dbPath,0o600);
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE local_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  for(const name of ["0000_pretty_spyke.sql","0001_career_profiles.sql","0002_private_inline_documents.sql","0003_application_overview_layout.sql","0004_local_agent.sql",...(legacyBeta?["0006_device_sync.sql"]:[])]){
   db.exec(await readFile(resolve("drizzle",name),"utf8"));
   db.prepare("INSERT INTO local_migrations(name,applied_at) VALUES (?,?)").run(name,"2026-12-30T12:00:00Z");
  }
  const id=crypto.randomUUID();
  db.prepare("INSERT INTO career_workspaces(owner_id) VALUES (?)").run("local-owner");
  db.prepare("INSERT INTO applications(id,owner_id,company,role,status,ever_sent,created_at,last_updated,applied_date,notes) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id,"local-owner","Fictional Migrating","Coordinator","sent",1,100,"2026-12-29T10:00:00Z","2026-12-28","Keep legacy record");
  const doc=crypto.randomUUID(),pdf=Buffer.from("%PDF-1.4\n%%EOF");
  db.prepare("INSERT INTO document_versions(id,owner_id,series_id,kind,name,original_name,mime,size,storage_key,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(doc,"local-owner",doc,"cv","Synthetic PDF","fixture.pdf","application/pdf",pdf.length,"inline/"+doc,100);
  db.prepare("INSERT INTO document_inline_files(document_id,owner_id,data) VALUES (?,?,?)").run(doc,"local-owner",pdf.toString("base64"));
  db.prepare("INSERT INTO application_documents(application_id,document_id,slot) VALUES (?,?,?)").run(id,doc,"cv");
  const original=db.prepare("SELECT * FROM applications WHERE id=?").get(id);
  const originalDoc=db.prepare("SELECT * FROM document_versions WHERE id=?").get(doc);
  const generation=legacyBeta?db.prepare("SELECT generation FROM device_sync_meta WHERE id=1").get().generation:null;
  db.close();
  const port=await new Promise((ok,fail)=>{const s=createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>ok(p));});s.on("error",fail);});
  const base="http://127.0.0.1:"+port;
  child=spawn(process.execPath,[resolve("dist/server.mjs")],{env:{...process.env,APPLY_DATA_DIR:dir,APPLY_PORT:String(port)},stdio:["ignore","pipe","pipe"]});
  await new Promise((ok,fail)=>{let buf="";const timer=setTimeout(()=>fail(Error("Startup: "+buf)),15000);child.stdout.on("data",v=>{buf+=v;if(buf.includes("Apply is running on")){clearTimeout(timer);ok();}});child.stderr.on("data",v=>{buf+=v;});child.once("exit",code=>{clearTimeout(timer);fail(Error("Exit "+code+" "+buf));});});
  const initial=await fetch(base),cookie=initial.headers.get("set-cookie").split(";")[0];
  const res=await fetch(base+"/api/applications/"+id,{headers:{cookie}});assert.equal(res.status,200);
  assert.deepEqual((await res.json()).answers,[]);
  const migrated=new DatabaseSync(dbPath);migrated.exec("PRAGMA foreign_keys=ON");
  try{
   assert.deepEqual(migrated.prepare("SELECT * FROM applications WHERE id=?").get(id),original);
   assert.ok(migrated.prepare("SELECT name FROM local_migrations WHERE name='0005_application_answers.sql'").get());
   assert.ok(migrated.prepare("SELECT name FROM local_migrations WHERE name='0007_device_sync_answers.sql'").get());
   assert.deepEqual(migrated.prepare("SELECT * FROM document_versions WHERE id=?").get(doc),originalDoc);
   assert.deepEqual(Buffer.from(await (await fetch(base+"/api/documents/"+doc+"/file",{headers:{cookie}})).arrayBuffer()),pdf);
   if(legacyBeta)assert.equal(migrated.prepare("SELECT generation FROM device_sync_meta WHERE id=1").get().generation,generation);
   assert.throws(()=>migrated.prepare("INSERT INTO application_answers(id,owner_id,application_id,title,answer,state,origin,position,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(crypto.randomUUID(),"wrong-owner",id,"Question","Answer","draft","manual",0,"2026-12-30","2026-12-30"),/FOREIGN KEY/);
  }finally{migrated.close();}
 }finally{
  try{db.close();}catch{}
  if(child&&child.exitCode===null){const exited=new Promise(ok=>child.once("exit",ok));child.kill();await exited;}
  await rm(dir,{recursive:true,force:true});
 }
});
