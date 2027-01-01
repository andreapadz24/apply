import {test} from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {createServer} from 'node:net';import {mergeDeviceArchives} from '../lib/apply/device-sync.ts';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
async function device(){const dir=await mkdtemp(join(tmpdir(),'apply-peer-'));const port=await new Promise(r=>{const s=createServer().listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});const base='http://127.0.0.1:'+port,child=spawn(process.execPath,[resolve('dist/server.mjs')],{env:{...process.env,APPLY_DATA_DIR:dir,APPLY_PORT:String(port)},stdio:['ignore','pipe','pipe']});await new Promise((r,j)=>{const timeout=setTimeout(()=>j(Error('startup')),10000);child.stdout.on('data',x=>{if(String(x).includes('Apply is running on')){clearTimeout(timeout);r();}});child.on('exit',()=>j(Error('exit')));});const cookie=(await fetch(base)).headers.get('set-cookie').split(';')[0];const req=async(path,method='GET',body,status=200,extraHeaders={})=>{const multipart=body instanceof FormData;const r=await fetch(base+'/api/'+path,{method,headers:{cookie,...extraHeaders,...(method==='GET'?{}:{origin:base}),...(body&&!multipart?{'content-type':'application/json'}:{})},body:body?(multipart?body:JSON.stringify(body)):undefined});assert.equal(r.status,status,method+' '+path+' '+(r.status!==status?await r.clone().text():''));return r.headers.get('content-type')?.includes('application/json')?r.json():r;};return{dir,req,close:async()=>{await new Promise(r=>{child.once('exit',r);child.kill();});await rm(dir,{recursive:true,force:true});}};}
test('two real local archives merge documents, preserve concurrent changes and block stale replacement',async()=>{const pc=await device(),phone=await device();try{const a=await pc.req('applications','POST',{company:'Synthetic Work',role:'Operations'},201);const id=a.application.id;const form=new FormData();form.set('file',new File(['%PDF-1.4\n%%EOF'],'fixture.pdf',{type:'application/pdf'}));form.set('kind','cv');form.set('name','Synthetic CV');const doc=await pc.req('documents','POST',form,201);await pc.req('applications/'+id+'/documents','POST',{documentId:doc.id});let p=await pc.req('device-sync/snapshot'),m=await phone.req('device-sync/snapshot');let merge=await mergeDeviceArchives(p.archive,m.archive,null);assert.equal(merge.conflicts.length,0);await pc.req('device-sync/apply','POST',{archive:merge.archive,expectedGeneration:p.generation,peer:m.deviceId});await phone.req('device-sync/apply','POST',{archive:merge.archive,expectedGeneration:m.generation,peer:p.deviceId});assert.equal(await (await phone.req('documents/'+doc.id+'/file')).text(),'%PDF-1.4\n%%EOF');await phone.req('applications/'+id,'PATCH',{role:'Changed on phone'});p=await pc.req('device-sync/snapshot?peer='+m.deviceId);m=await phone.req('device-sync/snapshot?peer='+p.deviceId);assert.deepEqual(p.baseline,m.baseline);merge=await mergeDeviceArchives(p.archive,m.archive,p.baseline);assert.equal(merge.conflicts.length,0);await pc.req('device-sync/apply','POST',{archive:merge.archive,expectedGeneration:p.generation,peer:m.deviceId});assert.equal((await pc.req('applications/'+id)).application.role,'Changed on phone');await pc.req('device-sync/apply','POST',{archive:merge.archive,expectedGeneration:p.generation,peer:m.deviceId},409);assert.equal((await pc.req('applications/'+id)).application.role,'Changed on phone');}finally{await Promise.all([pc.close(),phone.close()]);}});

const fixtureSource=(id,provider='gmail',threadId='synthetic-recruiter-thread')=>({provider,account:'fixture-mailbox',id,...(threadId?{threadId}:{}),occurredAt:'2026-12-30T12:00:00Z',excerpt:'Synthetic test evidence only'});
async function connectMcp(dir,write){
 const client=new Client({name:'apply-device-sync-test',version:'0.1.0'});
 await client.connect(new StdioClientTransport({command:process.execPath,args:[resolve('dist/mcp.mjs')],env:{APPLY_DATA_DIR:dir,APPLY_MCP_WRITE:write?'1':'0',...(process.platform==='win32'?{TEMP:tmpdir(),TMP:tmpdir()}:{TMPDIR:tmpdir()})},stderr:'pipe'}));
 return client;
}
async function callMcp(client,name,args={}){const r=await client.callTool({name,arguments:args});const val=r.structuredContent??JSON.parse(r.content.find(c=>c.type==='text').text);assert.equal(!!r.isError,false,name+' '+JSON.stringify(val));return val;}
async function syncDevices(a,b){
 const ai=await a.req('device-sync/identity'),bi=await b.req('device-sync/identity');
 const as=await a.req('device-sync/snapshot?peer='+bi.deviceId),bs=await b.req('device-sync/snapshot?peer='+ai.deviceId);assert.deepEqual(as.baseline,bs.baseline);
 const merge=await mergeDeviceArchives(as.archive,bs.archive,as.baseline);
 if(!merge.archive)return merge;
 await a.req('device-sync/apply','POST',{archive:merge.archive,expectedGeneration:as.generation,peer:bi.deviceId});
 await b.req('device-sync/apply','POST',{archive:merge.archive,expectedGeneration:bs.generation,peer:ai.deviceId});
 return merge;
}
test('real MCP agent changes travel between archives with email evidence, deduplication and conflict protection',{timeout:90000},async()=>{
 const pc=await device(),phone=await device();let agent,phoneReader;
 try{
  agent=await connectMcp(pc.dir,true);phoneReader=await connectMcp(phone.dir,false);
  const posting={company:'Synthetic Agent Labs',role:'Operations Associate',jobUrl:'https://example.invalid/job',salaryKind:'range',salaryMin:45000,salaryMax:55000,currency:'EUR',workMode:'remote'};
  const created=await callMcp(agent,'apply_create_opportunity',{application:posting,salaryBasis:'annual_gross_base',source:fixtureSource('posting','web','')});
  const id=created.applicationId;
  const receipt={applicationId:id,match:{company:posting.company,role:posting.role},kind:'receipt',submittedDate:'2026-12-29',source:fixtureSource('receipt')};
  const preview=await callMcp(agent,'apply_preview_email_event',receipt);
  await callMcp(agent,'apply_record_email_event',{...receipt,expectedRevision:preview.expectedRevision});
  assert.equal((await syncDevices(pc,phone)).conflicts.length,0);
  let onPhone=await phone.req('applications/'+id);
  assert.equal(onPhone.application.status,'sent');assert.equal(onPhone.application.appliedDate,'2026-12-29');assert.equal(onPhone.application.salaryMin,45000);assert.equal(onPhone.application.salaryMax,55000);
  assert.equal((await callMcp(phoneReader,'apply_dashboard')).counts.submitted,1);
  assert.ok((await callMcp(phoneReader,'apply_history',{applicationId:id})).changes.length>=2);
  const eventCount=onPhone.events.length;
  const repeat=await callMcp(agent,'apply_record_email_event',{...receipt,expectedRevision:0});assert.equal(repeat.duplicate,true);
  assert.equal((await syncDevices(pc,phone)).conflicts.length,0);
  assert.equal((await phone.req('applications/'+id)).events.length,eventCount);
  await phone.req('applications/'+id,'PATCH',{notes:'Synthetic note entered on phone'});
  assert.equal((await syncDevices(pc,phone)).conflicts.length,0);
  let pcRecord=await pc.req('applications/'+id);assert.equal(pcRecord.application.notes,'Synthetic note entered on phone');
  // Next real AI rejection and a concurrent manual phone edit must not overwrite one another.
  const rejected=await callMcp(agent,'apply_record_email_event',{applicationId:id,kind:'rejection',match:{},source:fixtureSource('rejection'),expectedRevision:pcRecord.application.revision});
  assert.equal(rejected.status,'rejected');
  await phone.req('applications/'+id,'PATCH',{notes:'New phone note while agent worked'});
  const conflict=await syncDevices(pc,phone);assert.equal(conflict.archive,null);assert.ok(conflict.conflicts.some(x=>x.table==='applications'));
  assert.equal((await pc.req('applications/'+id)).application.status,'rejected');onPhone=await phone.req('applications/'+id);
  assert.equal(onPhone.application.status,'sent');assert.equal(onPhone.application.notes,'New phone note while agent worked');
  assert.equal((await phone.req('workspace')).applications.length,1);assert.equal((await pc.req('workspace')).applications.length,1);
 }finally{await agent?.close();await phoneReader?.close();await Promise.all([pc.close(),phone.close()]);}
});
test('answer edits and verified agent evidence sync exactly and block invalid archives',async()=>{
 const pc=await device(),phone=await device();let agent;
 try{
  agent=await connectMcp(pc.dir,true);
  const a=await pc.req('applications','POST',{company:'Synthetic Answers',role:'Operations'},201),id=a.application.id;
  const receipt={applicationId:id,match:{company:'Synthetic Answers',role:'Operations'},kind:'receipt',submittedDate:'2026-12-29',source:fixtureSource('receipt-answer')};
  const preview=await callMcp(agent,'apply_preview_email_event',receipt);
  await callMcp(agent,'apply_record_email_event',{...receipt,expectedRevision:preview.expectedRevision});
  let d=await pc.req('applications/'+id);
  const gen=(await pc.req('device-sync/identity')).generation;
  const exact='First line.\nSecond line: EUR 50,000.';
  d=await pc.req('applications/'+id+'/answers','POST',{title:'Question',answer:exact,state:'submitted'},201,{'if-match':String(d.application.revision)});
  assert.equal(d.answers[0].answer,exact);assert.ok((await pc.req('device-sync/identity')).generation>=gen+2);
  const submitted=await callMcp(agent,'apply_append_application_answers',{applicationId:id,expectedRevision:d.application.revision,confirmedSubmitted:true,source:fixtureSource('answer-evidence','manual',''),answers:[{title:'Verified agent question',answer:'Exact response supplied by owner.'}]});
  assert.equal(submitted.answerIds.length,1);
  assert.equal((await syncDevices(pc,phone)).conflicts.length,0);
  const all=await phone.req('applications/'+id);assert.equal(all.answers[0].answer,exact);assert.equal(all.answers[1].answer,'Exact response supplied by owner.');assert.equal(all.answers[1].origin,'agent');
  const p=await pc.req('device-sync/snapshot'),before=structuredClone(p.archive);
  const bad=structuredClone(p.archive);bad.tables.application_answers[0].position=7;
  await pc.req('device-sync/apply','POST',{archive:bad,expectedGeneration:p.generation,peer:(await phone.req('device-sync/identity')).deviceId},400);
  assert.deepEqual((await pc.req('device-sync/snapshot')).archive,before);
  let onPhone=await phone.req('applications/'+id);
  onPhone=await phone.req('applications/'+id+'/answers/'+onPhone.answers[0].id,'PATCH',{title:'Question',answer:'Edited exact text.',state:'submitted'},200,{'if-match':String(onPhone.application.revision)});
  assert.equal((await syncDevices(pc,phone)).conflicts.length,0);
  assert.equal((await pc.req('applications/'+id)).answers[0].answer,'Edited exact text.');
 }finally{await agent?.close();await Promise.all([pc.close(),phone.close()]);}
});

import {encryptBackup,decryptBackup,backupPreferences} from '../lib/apply/device-backup.ts';
test('encrypted restore preserves all rows, original file bytes, profile and preferences without pairing',{timeout:90000},async()=>{
 const a=await device(),b=await device();
 try{
  const app=(await a.req('applications','POST',{company:'Synthetic Studio',role:'Operations',status:'sent',appliedDate:'2026-12-29'},201)).application;
  await a.req('applications/'+app.id+'/answers','POST',{title:'Question',answer:'Synthetic response',state:'submitted'},201,{'If-Match':String(app.revision)});
  const portrait=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDfoAAAAASUVORK5CYII=','base64');
  const originals=new Map();
  for(const kind of ['cv','cover','other']){
   const bytes=Buffer.concat([Buffer.from('%PDF-1.4\n'+kind),Buffer.alloc(kind==='cv'?2*1024*1024:8,198),Buffer.from('\n%%EOF')]);
   const form=new FormData();form.set('kind',kind);form.set('name','Synthetic '+kind);form.set('file',new File([bytes],kind+'.pdf',{type:'application/pdf'}));
   const doc=await a.req('documents','POST',form,201);originals.set(doc.id,bytes);
   await a.req('applications/'+app.id+'/documents','POST',{documentId:doc.id});
  }
  await a.req('documents/letters','POST',{name:'Letter',body:'Written in Apply · résumé'},201);
  const inline=new FormData();inline.set('master','1');inline.set('kind','cv');inline.set('name','Inline CV');
  const tiny=Buffer.from('%PDF-1.4\n%%EOF');inline.set('file',new File([tiny],'tiny.pdf',{type:'application/pdf'}));
  originals.set((await a.req('documents','POST',inline,201)).id,tiny);
  const profile=await a.req('profile');
  await a.req('profile','PUT',{profile:{...profile.profile,name:'Synthetic Profile',masterDocId:[...originals.keys()][0]},revision:profile.revision});
  const photo=new FormData();photo.set('file',new File([portrait],'fixture.png',{type:'image/png'}));await a.req('profile/photo','PUT',photo);
  const source=await a.req('device-sync/snapshot'),initial=await b.req('device-sync/snapshot');
  const settings={'apply.theme':'dark','apply.language':'fr','apply.view':'kanban','other':'ignored'};
  const password='synthetic archive fixture';
  const encrypted=await encryptBackup({deviceId:source.deviceId,archive:source.archive,preferences:backupPreferences(k=>settings[k])},password);
  const data=await decryptBackup(encrypted,password);
  assert.deepEqual(data.preferences,{'apply.theme':'dark','apply.language':'fr','apply.view':'kanban'});
  assert.deepEqual(backupPreferences(()=>'invalid'),{});
  await assert.rejects(decryptBackup(encrypted.slice(0,-8),password));
  const restore=(archive,expectedGeneration,status=200)=>b.req('device-sync/restore','POST',{archive,expectedGeneration},status);
  const missing=structuredClone(data.archive);delete missing.files[Object.keys(missing.files)[0]];
  await restore(missing,initial.generation,400);
  assert.deepEqual((await b.req('device-sync/snapshot')).archive,initial.archive);
  // Two tabs may confirm the same preview. A losing writer must not
  // remove documents staged by the successful transaction.
  const confirmations=await Promise.all([0,1].map(async()=>{
   try{await restore(data.archive,initial.generation);return 200;}
   catch(error){assert.equal(error.actual,409);return 409;}
  }));
  assert.deepEqual(confirmations.sort(),[200,409]);
  const imported=await b.req('device-sync/snapshot?peer='+source.deviceId);
  assert.equal(imported.baseline,null);assert.notEqual(imported.deviceId,source.deviceId);
  assert.deepEqual(imported.archive,source.archive);
  for(const [id,bytes] of originals)assert.deepEqual(Buffer.from(await (await b.req('documents/'+id+'/file')).arrayBuffer()),bytes);
  assert.deepEqual(Buffer.from(await (await b.req('profile/photo')).arrayBuffer()),portrait);
  await b.req('applications','POST',{company:'Other',role:'Tester'},201);
  await restore(data.archive,imported.generation,409);
  await restore(data.archive,(await b.req('device-sync/identity')).generation);
  assert.equal((await b.req('workspace')).applications.length,2);
  await b.req('applications/'+app.id,'PATCH',{role:'New local edit'});
  const before=await b.req('device-sync/snapshot');
  await restore(data.archive,before.generation,409);
  assert.deepEqual((await b.req('device-sync/snapshot')).archive,before.archive);
 }finally{await Promise.all([a.close(),b.close()]);}
});
