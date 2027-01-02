import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {API} from 'typescript/sync';
import {isCallExpression,isIdentifier,isStringLiteral} from 'typescript/ast';

const locales=['en','fr','es','de'];
const catalog=Object.fromEntries(locales.map(l=>[l,JSON.parse(fs.readFileSync(new URL('../app/i18n/'+l+'.json',import.meta.url),'utf8'))]));
const canonical=s=>s.replace(/[\u2018\u2019]/g,"'").replace(/[\u2013\u2014]/g,"-").replace(/\u2026/g,"...");
const placeholders=s=>Array.from(s.matchAll(/\{\d+\}/g),m=>m[0]).sort();
test('Every language has matching keys, nonempty copy, valid UTF-8 and preserved placeholders',()=>{
 const keys=Object.keys(catalog.en).sort();
 for(const locale of locales){
   assert.deepEqual(Object.keys(catalog[locale]).sort(),keys,locale);
   for(const k of keys){
     const translated=catalog[locale][k];
     assert.ok(typeof translated==='string'&&translated.trim().length,locale+': '+k);
     assert.ok(!translated.includes('\uFFFD'),locale+': '+k);
     assert.deepEqual(placeholders(translated),placeholders(k),locale+': '+k);
   }
 }
});
test('Every literal translation call has a catalog entry',()=>{
 const keys=new Set(Object.keys(catalog.en).map(canonical)),missing=[];
 const api=new API();
 const walk=p=>{for(const entry of fs.readdirSync(p,{withFileTypes:true})){
  const q=path.join(p,entry.name);if(entry.isDirectory())walk(q);else if(/\.tsx?$/.test(q)){
   const file=api.createSourceFile(q,fs.readFileSync(q,'utf8'));
   const visit=node=>{
    if(isCallExpression(node)&&isIdentifier(node.expression)&&node.expression.text==='tr'){
     const key=node.arguments[0];
     if(key&&isStringLiteral(key)&&!keys.has(canonical(key.text)))missing.push(q+': '+key.text);
    }
    node.forEachChild(visit);
   };
   try{visit(file.sourceFile);}finally{file.dispose();}
  }
 }};
 try{walk('app');walk('lib');}finally{api.close();}
 assert.deepEqual(missing,[]);
});
test("Dynamic opportunity group labels and status messages are localized",()=>{const keys=["Priorità alta","Interessanti","Altre opportunità","Dettagli: {0}, {1}","Dall’archivio","Salvataggio…","Caricamento…","Esportazione…"];for(const locale of locales)for(const key of keys)assert.ok(catalog[locale][key],locale+": "+key);});
import {build} from "esbuild";

test("Locale changes update existing module-level labels and formatters without reloading",async()=>{
 const bundle=await build({stdin:{contents:'export { saveLanguage, subscribeLanguage, currentLanguage } from "./lib/apply/i18n"; export { STATUS, WORK, DOC_TYPES, EVENT_TYPES, formatDay } from "./lib/apply/model";',resolveDir:process.cwd()},bundle:true,format:"esm",platform:"node",write:false});
 const settings=new Map([["apply.language","it"]]);
 globalThis.window={localStorage:{getItem:k=>settings.get(k)??null,setItem:(k,v)=>settings.set(k,v)}};
 globalThis.document={documentElement:{lang:"it"}};
 try{
  const {saveLanguage,subscribeLanguage,currentLanguage,STATUS,WORK,DOC_TYPES,EVENT_TYPES,formatDay}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
  const events=[];const unsubscribe=subscribeLanguage(()=>events.push(currentLanguage()));
  for(const l of ["en","fr","es","de","it"]){
   assert.equal(saveLanguage(l),true);assert.equal(currentLanguage(),l);assert.equal(settings.get("apply.language"),l);assert.equal(document.documentElement.lang,l);
   const d=l==="it"?{}:catalog[l],t=k=>d[k]??k;
   assert.equal(STATUS.sent.label,t("Candidatura inviata"));
   assert.equal(WORK.hybrid,t("Ibrido"));
   assert.equal(DOC_TYPES.other,t("Altro documento"));
   assert.equal(EVENT_TYPES.sent,t("Invio candidatura"));
   const intl={it:"it-IT",en:"en-GB",fr:"fr-FR",es:"es-ES",de:"de-DE"}[l];
   assert.equal(formatDay("2026-03-19"),new Intl.DateTimeFormat(intl,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date("2026-03-19T12:00Z")));
  }
  unsubscribe();assert.deepEqual(events,["en","fr","es","de","it"]);
 }finally{delete globalThis.window;delete globalThis.document;}
});

test("The desktop language survives an empty browser preference store",async()=>{
 const bundle=await build({entryPoints:["lib/apply/i18n.ts"],bundle:true,format:"esm",platform:"node",write:false});
 globalThis.document={documentElement:{},querySelector:()=>({getAttribute:()=>"es"})};
 globalThis.window={localStorage:{getItem:()=>null,setItem:()=>{throw new Error("blocked");}}};
 try{
  const locale=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
  assert.equal(locale.currentLanguage(),"es");
  assert.equal(locale.saveLanguage("it"),false);
  assert.equal(locale.saveLanguage("it",true),true);
  assert.equal(locale.currentLanguage(),"it");
 }finally{delete globalThis.window;delete globalThis.document;}
});
