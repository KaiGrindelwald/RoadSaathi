import test from 'node:test';
import assert from 'node:assert/strict';
import {logDiagnostic} from '../public/diagnostic-log.js';
import {ocrReadbackFailure} from '../public/ocr-feedback.js';
import {requestApi} from '../public/api-client.js';
import {server} from '../server.mjs';

test('console logs retain evidence but omit input, credentials and model output',()=>{
  const entries=[];const logger=Object.fromEntries(['info','warn','error'].map(level=>[level,(label,entry)=>entries.push({level,entry})]));
  logDiagnostic({route:'/api/task/ocr',status:'fallback/warning',requestId:'abc',image:'private-image',message:'private-output',diagnostics:[{code:'PROVIDER_HTTP_500',requestAttempted:true,providerResponded:true,token:'private-token',raw:'private-body'}]},logger);
  assert.equal(entries[0].level,'warn');assert.equal(entries[0].entry.requestId,'abc');assert.equal(entries[0].entry.diagnostics[0].providerResponded,true);assert(!JSON.stringify(entries).includes('private-'));
});
test('readback keeps provider failure instead of blaming framing',()=>{
  assert.match(ocrReadbackFailure({requestError:new Error('Provider returned HTTP 500.')}),/HTTP 500/);
  const message=ocrReadbackFailure({ocr:{provider:'Bhashini',value:'I',diagnostic:{requestAttempted:true}},weak:true});
  assert.match(message,/reading is too short/);assert.match(message,/provider responded/);assert.doesNotMatch(message,/Move closer/);
});
test('cached weak reading never claims a fresh provider call',()=>{
  assert.match(ocrReadbackFailure({ocr:{provider:'Bhashini',cacheHit:true},weak:true}),/no new cloud call/);
});
test('server and browser share a request ID and log validation without a provider call',async()=>{
  const entries=[];const saved={info:console.info,error:console.error,warn:console.warn};
  for(const level of Object.keys(saved))console[level]=(label,entry)=>entries.push({level,label,entry});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url=`http://127.0.0.1:${server.address().port}/api/task/ocr`;
    await assert.rejects(requestApi(url,{image:'invalid!',engine:'local'}),e=>e.diagnostic.requestAttempted===false);
    const outcomes=entries.filter(e=>e.label==='[RoadSaathi service]');assert.equal(outcomes.length,2);
    assert.equal(outcomes[0].entry.requestId,outcomes[1].entry.requestId);assert(outcomes[0].entry.requestId);
    assert.equal(outcomes[0].entry.httpStatus,400);assert.equal(outcomes[0].entry.diagnostics[0].code,'INVALID_INPUT');
  }finally{if(server.listening)await new Promise(resolve=>server.close(resolve));Object.assign(console,saved);}
});
