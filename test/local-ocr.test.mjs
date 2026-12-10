import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {recognizeLocally,recognizeSign,localOcrReady,closeLocalOcr} from '../lib/local-ocr.mjs';
after(closeLocalOcr);
test('local engine reads the coloured EXIT fixture without cloud calls',{skip:!await localOcrReady()},async()=>{const image=(await readFile(new URL('./fixtures/exit-coloured.png',import.meta.url))).toString('base64');const r=await recognizeLocally({image,language:'en'});assert.equal(r.value,'EXIT');assert(r.confidence>=50);assert.equal(r.usesModelQuota,false);assert.equal((await recognizeLocally({image,language:'en'})).cacheHit,true);});
test('default OCR never invokes the provider',async()=>{let calls=0;const r=await recognizeSign({language:'en'},{cloud:async()=>{calls++;throw new Error('should not call');},local:async()=>({value:'EXIT',provider:'Local'})});assert.equal(r.value,'EXIT');assert.equal(calls,0);});
test('a cloud server error falls back locally without retrying the provider',async()=>{let calls=0;const r=await recognizeSign({engine:'cloud'},{cloud:async()=>{calls++;throw new Error('HTTP 500');},local:async()=>({value:'EXIT',provider:'Local'})});assert.equal(calls,1);assert.equal(r.value,'EXIT');assert(r.warning.includes('without another cloud request'));});
test('short cached cloud reading falls back locally and retains preparation and call evidence',async()=>{
  let clouds=0,locals=0;const r=await recognizeSign({engine:'cloud',prepared:true,image:'fixture'},{cloud:async(task,vars)=>{clouds++;assert.equal(vars.image,'fixture');assert(!('prepared' in vars));return {value:'I',provider:'Bhashini',cacheHit:true,diagnostic:{model:'Test model'}};},local:async vars=>{locals++;assert.equal(vars.image,'fixture');return {value:'EXIT',confidence:96,provider:'Local Tesseract OCR'};}});
  assert.equal(clouds,1);assert.equal(locals,1);assert.equal(r.value,'EXIT');assert.equal(r.fallback,true);assert.equal(r.inputPreparation,'prepared');assert.equal(r.diagnostics[0].code,'UNRELIABLE_OCR_READING');assert.equal(r.diagnostics[0].requestAttempted,false);assert.equal(r.diagnostics[1].requestAttempted,false);
});
test('reliable cloud output skips fallback; low confidence output uses it once',async()=>{
  for(const confidence of [49,90]){let locals=0;const r=await recognizeSign({engine:'cloud',prepared:false},{cloud:async()=>({value:'EXIT',confidence,provider:'Bhashini',diagnostic:{requestAttempted:true,providerResponded:true}}),local:async()=>{locals++;return {value:'EXIT',confidence:95};}});assert.equal(locals,confidence<50?1:0);assert.equal(r.inputPreparation,'original');}
});
test('two weak readings do not retry and prompt manual correction',async()=>{
  let locals=0,clouds=0;const r=await recognizeSign({engine:'cloud'},{cloud:async()=>{clouds++;return {value:'I'};},local:async()=>{locals++;return {value:'I',confidence:10};}});assert.equal(clouds,1);assert.equal(locals,1);assert.match(r.warning,/Local OCR is also uncertain/);
});
test('local fallback errors preserve weak cloud output evidence',async()=>{
  await assert.rejects(recognizeSign({engine:'cloud'},{cloud:async()=>({value:'I'}),local:async()=>{throw new Error('worker unavailable');}}),e=>e.diagnostics[0].code==='UNRELIABLE_OCR_READING'&&/worker unavailable/.test(e.message));
});
test('invalid cloud input does not invoke local fallback',async()=>{
  let locals=0;await assert.rejects(recognizeSign({engine:'cloud'},{cloud:async()=>{throw Object.assign(new Error('invalid image'),{status:400});},local:async()=>{locals++;}}));assert.equal(locals,0);
});
