import {writeFile} from 'node:fs/promises';
import {distribution} from './distribution.mjs';
const {worker,origin,endpoint}=distribution(process.env);
if(!worker||process.env.APPLY_TEST_RELAY)throw Error('Personal cloud configuration required.');
const config={
 name:worker,main:'../server/pair-service.mjs',compatibility_date:'2025-11-11',
 workers_dev:true,preview_urls:false,observability:{enabled:false},
 vars:{APPLY_PAGES_ORIGIN:origin},
 durable_objects:{bindings:[{name:'ROOMS',class_name:'PairRoom'}]},
 migrations:[{tag:'v1',new_sqlite_classes:['PairRoom']}]
};
await writeFile(new URL('../dist/wrangler.json',import.meta.url),JSON.stringify(config,null,2));
console.log('Personal sync host: '+new URL(endpoint).hostname);
