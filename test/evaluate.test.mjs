import test from 'node:test';
import assert from 'node:assert/strict';
import {cer,summarise} from '../scripts/evaluate.mjs';
test('character error rate ignores case and punctuation and handles Indian scripts',()=>{
  assert.equal(cer('EMERGENCY EXIT','emergency exit!'),0);
  assert.equal(cer('EXIT','EXT'),0.25);
  assert.equal(cer('निकास','निकास'),0);assert(cer('నిష్క్రమణ','నిష్ర్కమణ')>0);
  assert.equal(cer('',''),0);assert.equal(cer('','noise'),1);assert.equal(cer('ab','completely different'),1);
});
test('summary separates languages and counts retake detection on bad photos',()=>{
  const rows=[{language:'en',expectReadable:true,ocr:{cer:0,ms:100},vision:{cer:0.1,ms:900,readable:true}},{language:'en',expectReadable:false,ocr:{cer:1,ms:100},vision:{cer:1,ms:900,readable:false}},{language:'hi',expectReadable:true,ocr:{cer:0.2,ms:300}}];
  const [en,hi,all]=summarise(rows);
  assert.equal(en.ocrCer,0);assert.equal(en.retakeCaught,1);assert.equal(hi.visionCer,null);assert.equal(all.photos,3);
});
