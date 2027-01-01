import {test} from 'node:test';import assert from 'node:assert/strict';
import {snapshotFingerprint,mergeDeviceArchives} from '../lib/apply/device-sync.ts';
const base=()=>({format:1,tables:{applications:[{id:'one',role:'old'}]},files:{}});
test('first pairing can merge disjoint records but never silently overwrite an overlapping record',async()=>{const a=base(),b=base();b.tables.applications=[{id:'two',role:'new'}];const m=await mergeDeviceArchives(a,b,null);assert.equal(m.conflicts.length,0);assert.deepEqual(m.archive.tables.applications.map(r=>r.id).sort(),['one','two']);b.tables.applications=[{id:'one',role:'conflict'}];assert.equal((await mergeDeviceArchives(a,b,null)).conflicts.length,1);});
test('common base enables two-way changes and deletion propagation, divergent edits block',async()=>{const initial=base(),fp=await snapshotFingerprint(initial),a=structuredClone(initial),b=structuredClone(initial);a.tables.applications[0].role='desktop';let m=await mergeDeviceArchives(a,b,fp);assert.equal(m.archive.tables.applications[0].role,'desktop');b.tables.applications[0].role='mobile';m=await mergeDeviceArchives(a,b,fp);assert.equal(m.conflicts.length,1);assert.equal(m.archive,null);b.tables.applications=[];a.tables.applications[0].role='old';m=await mergeDeviceArchives(a,b,fp);assert.equal(m.archive.tables.applications.length,0);});
test('file data is compared exactly, and conflicting same-key files are never silently selected',async()=>{const a=base(),b=base();a.files['documents/one']={mime:'application/pdf',data:'AA=='};b.files['documents/one']={mime:'application/pdf',data:'AQ=='};assert.equal((await mergeDeviceArchives(a,b,null)).conflicts.length,1);});

test('export backup uses authenticated encryption, rejects a bad password and tampering',async()=>{const {encryptBackup,decryptBackup}=await import('../lib/apply/device-backup.ts');const initial=base(),password='a long synthetic password';const encrypted=await encryptBackup(initial,password);assert.doesNotMatch(encrypted,/applications|role|old/);assert.deepEqual(await decryptBackup(encrypted,password),initial);await assert.rejects(decryptBackup(encrypted,'incorrect password here'));let data=JSON.parse(encrypted);const bytes=Buffer.from(data.ciphertext,'base64');bytes[0]^=1;data.ciphertext=bytes.toString('base64');await assert.rejects(decryptBackup(JSON.stringify(data),password));});
test('different archive schemas must fail before either peer can apply',async()=>{
 const a=base(),b=base();a.tables.application_answers=[];
 assert.equal((await mergeDeviceArchives(a,b,null)).archive,null);
});
test('independent edits may not produce ambiguous answer ordering',async()=>{
 const initial=base();initial.tables.applications[0].owner_id='local-owner';initial.tables.applications[0].ever_sent=1;initial.tables.application_answers=[];
 const a=structuredClone(initial),b=structuredClone(initial),time='2026-12-30T12:00:00.000Z';
 const answer=(i)=>({id:'00000000-0000-4000-8000-00000000000'+i,owner_id:'local-owner',application_id:'one',title:'Question '+i,answer:'Exact response '+i,state:'submitted',origin:'manual',position:0,created_at:time,updated_at:time});
 a.tables.application_answers.push(answer(1));b.tables.application_answers.push(answer(2));
 assert.equal((await mergeDeviceArchives(a,b,await snapshotFingerprint(initial))).archive,null);
});
test('previous beta encrypted backup can gain an empty answers table, live peers cannot',async()=>{
 const {upgradeBackupArchive}=await import('../lib/apply/device-sync.ts');const a=base(),b=base();a.tables.application_answers=[];
 assert.deepEqual(upgradeBackupArchive(b,a).tables.application_answers,[]);
 assert.equal((await mergeDeviceArchives(a,upgradeBackupArchive(b,a),null)).conflicts.length,0);
 assert.equal((await mergeDeviceArchives(a,b,null)).archive,null);
 const invalid=structuredClone(b);invalid.tables.career_profiles=[];assert.equal((await mergeDeviceArchives(a,upgradeBackupArchive(invalid,a),null)).archive,null);
});
