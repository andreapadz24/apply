import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

test('The Apply dropdown exposes its label and preserves the selected form value',async()=>{
 const bundle=await build({
  stdin:{contents:`
   import {renderToStaticMarkup} from 'react-dom/server';
   import {Select} from './app/ui/elements';
   export default renderToStaticMarkup(
    <Select name="mode" aria-label="Work mode" value="remote">
     <option value="office">Office</option>
     <option value="remote">Remote work</option>
    </Select>
   );`,loader:'tsx',resolveDir:process.cwd()},
  jsx:'automatic',bundle:true,format:'esm',platform:'node',write:false,
  banner:{js:`import {createRequire} from 'node:module'; const require=createRequire(${JSON.stringify(import.meta.url)});`}
 });
 const {default:html}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
 const trigger=html.match(/<button\b[^>]*>/)?.[0]??'';
 assert.match(trigger,/role="combobox"/);
 assert.match(trigger,/aria-label="Work mode"/);
 assert.match(html,/>Remote work</);
 const field=html.match(/<input\b[^>]*>/)?.[0]??'';
 assert.match(field,/name="mode"/);
 assert.match(field,/value="remote"/);
});
