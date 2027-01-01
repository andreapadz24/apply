import {test} from 'node:test';
import assert from 'node:assert/strict';

test('The client entry point loads with compatible React and React DOM versions',async()=>{
 const {createRoot}=await import('react-dom/client');
 assert.equal(typeof createRoot,'function');
});
