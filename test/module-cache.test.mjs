import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {frameGuidance} from '../public/ocr-preparation.js';
test('camera guidance is exported by the current dependency',()=>assert.equal(typeof frameGuidance,'function'));
test('service worker uses fresh dependency online and cached dependency offline',async()=>{
  const source=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  const listeners={};let offline=false,calls=0;
  const context={self:{location:{origin:'https://app.test'},addEventListener:(event,fn)=>listeners[event]=fn},Request,Response,URL,caches:{open:async()=>({match:async()=>new Response('old module'),put:async()=>{}})},fetch:async request=>{calls++;assert.equal(request.cache,'no-cache');if(offline)throw new Error('offline');return new Response('export function frameGuidance() {}');}};
  vm.runInNewContext(source,context);
  const run=async()=>{let result;listeners.fetch({request:new Request('https://app.test/ocr-preparation.js'),respondWith:p=>result=p});return (await result).text();};
  assert.match(await run(),/frameGuidance/);offline=true;assert.equal(await run(),'old module');assert.equal(calls,2);
});
