import test from 'node:test';
import assert from 'node:assert/strict';
import {conciseReadback} from '../public/ocr-feedback.js';

test('EXIT confirmation includes the arrow observed by vision',()=>{
  assert.equal(conciseReadback({text:'EXIT',symbols:['red arrow pointing to the right'],iRead:'I read',confirmAsk:'Confirm?'}),'I read: EXIT. Arrow points right. Confirm?');
});
test('arrow direction is grounded in vision and localized, with no guessed route',()=>{
  assert.equal(conciseReadback({text:'EXIT',symbols:['left-pointing arrow'],language:'te',iRead:'నేను చదివింది',confirmAsk:'OK?'}),'నేను చదివింది: EXIT. బాణం ఎడమ వైపు ఉంది. OK?');
  assert.equal(conciseReadback({text:'EXIT',summary:'The exit is on the right.',iRead:'I read',confirmAsk:'OK?'}),'I read: EXIT OK?');
  assert.equal(conciseReadback({text:'EXIT',symbols:['arrow pointing left','arrow pointing right'],iRead:'I read',confirmAsk:'OK?'}),'I read: EXIT. Arrow points left. Arrow points right. OK?');
});

test('pictogram readback skips empty OCR and leaves the full description for details',()=>{
  const summary="This is a 'No Entry' traffic sign. It indicates that vehicles are not permitted to enter the road or area ahead.";
  assert.equal(conciseReadback({summary,iRead:'I read',confirmAsk:'Press Yes to use it, or Retake photo.'}),"This is a 'No Entry' traffic sign. Press Yes to use it, or Retake photo.");
});
test('readback preserves all recognized words for user confirmation',()=>{
  assert.equal(conciseReadback({text:'218\nMIYAPUR → AMEERPET, Platform 3',summary:'A bus sign.',iRead:'I read',confirmAsk:'Confirm?'}),'I read: 218 MIYAPUR → AMEERPET, Platform 3 Confirm?');
});
test('concise pictogram readback supports Hindi and Telugu sentences',()=>{
  for(const summary of ['प्रवेश निषेध संकेत। आगे प्रवेश की अनुमति नहीं है।','ఇది ప్రవేశం నిషేధం గుర్తు. వాహనాలకు అనుమతి లేదు.']){
    const result=conciseReadback({summary,confirmAsk:'OK?'});
    assert.ok(result.endsWith('OK?'));
    assert.ok(result.length<summary.length);
  }
});
