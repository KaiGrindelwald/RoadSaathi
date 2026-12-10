import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {server} from '../server.mjs';
const pub=new URL('../public/',import.meta.url);
test('manifest has the installability fields and icons are real PNG files',async()=>{
  const m=JSON.parse(await readFile(new URL('manifest.webmanifest',pub),'utf8'));
  for(const key of ['name','short_name','start_url','scope','display','background_color','theme_color','lang','description'])assert(m[key],key);
  assert.equal(m.display,'standalone');assert.equal(m.start_url,'/');assert.equal(m.theme_color,'#143d32');
  assert(m.name.startsWith('RoadSaathi'));assert.equal(m.short_name,'RoadSaathi');
  for(const c of ['accessibility','navigation','utilities'])assert(m.categories.includes(c));
  assert(m.icons.some(i=>i.sizes==='192x192'&&i.purpose==='any'));
  assert(m.icons.some(i=>i.sizes==='512x512'&&i.purpose==='any'));
  assert(m.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'));
  for(const icon of m.icons){const bytes=await readFile(new URL('.'+icon.src,pub));assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10],icon.src);assert(bytes.length<20*1024,icon.src);}
});
test('service worker never caches API traffic and activates immediately',async()=>{
  const sw=await readFile(new URL('sw.js',pub),'utf8');
  assert(sw.includes("'/api/'")||sw.includes('"/api/"')||sw.includes('/api/'));
  assert(sw.includes('NETWORK-ONLY'));
  assert(sw.includes('fetch('));
  assert(sw.includes('skipWaiting'));assert(sw.includes('clients.claim'));assert(sw.includes('allSettled'));
  const apiBranch=sw.slice(sw.indexOf("startsWith('/api/')"),sw.indexOf("request.mode==='navigate'"));
  assert(apiBranch.includes('respondWith(fetch(request))'));assert(!apiBranch.includes('cache'));
  assert(sw.includes("request.method!=='GET'"));
});
test('server serves manifest and service worker with the right content types',async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
  try{
    const manifest=await fetch(base+'/manifest.webmanifest');assert.equal(manifest.status,200);assert(manifest.headers.get('content-type').startsWith('application/manifest+json'));
    const sw=await fetch(base+'/sw.js');assert.equal(sw.status,200);assert(sw.headers.get('content-type').startsWith('text/javascript'));
    const icon=await fetch(base+'/icons/icon-192.png');assert.equal(icon.headers.get('content-type'),'image/png');
  }finally{await new Promise(r=>server.close(r));}
});
