import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultOverviewModules,encodeOverviewModules,parseOverviewModules,validOverviewLayout} from '../lib/apply/overview-layout.ts';

test('existing and typed job sections round trip without changing saved content',()=>{
 const legacy={id:'custom-legacy',title:'Notes',icon:'note',body:'Saved text',hidden:false};
 const examples={text:'Intro',date:'2028-02-29',datetime:'2027-01-03T11:25',link:'https://example.org/details',boolean:'no',list:'One\nTwo',number:'9.25'};
 const items=[...defaultOverviewModules(),legacy,...Object.entries(examples).map(([kind,body])=>({...legacy,id:'custom-'+kind,kind,body}))];
 assert.deepEqual(parseOverviewModules(encodeOverviewModules(items)),items);
});
test('invalid inputs never silently change built-in modules or become unsafe links',()=>{
 const inputs={date:'2027-02-29',datetime:'2027-01-03T25:25',boolean:'maybe',link:'javascript:void(0)',number:'1e9999'};
 for(const [kind,body] of Object.entries(inputs)){
  assert.equal(validOverviewLayout(JSON.stringify([...defaultOverviewModules(),{id:'custom-example',title:'Sample',icon:'note',hidden:false,body,kind}])),false);
 }
 const entries=defaultOverviewModules();entries[0].kind='list';
 assert.throws(()=>encodeOverviewModules(entries));
});
