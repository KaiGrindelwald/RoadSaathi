import test from 'node:test';
import assert from 'node:assert/strict';
import {createEpoch,encodeSavedText,decodeSavedText} from '../public/journey-state.js';
import {requestApi,cancelRequests,taskTicket,isCurrentTask} from '../public/api-client.js';
import {readingsConflict,conciseReadback} from '../public/ocr-feedback.js';
test('cancelled late transports cannot return success or keep the task current',async()=>{
 let resolveTransport;const ticket=taskTicket();
 const pending=requestApi('/api/interpret',{text:'keep this draft'},{transport:()=>new Promise(resolve=>{resolveTransport=resolve;})});
 cancelRequests();resolveTransport(new Response(JSON.stringify({translated:'late response'}),{status:200}));
 await assert.rejects(pending,error=>error.cancelled===true);
 assert.equal(isCurrentTask(ticket),false);
});
test('saved reading migration keeps old text and does not invent an age',()=>{
 assert.deepEqual(decodeSavedText('EXIT →'),{text:'EXIT →',savedAt:null});
 const value=encodeSavedText('నిష్క్రమణ →',new Date('2026-10-11T01:00:00Z'));
 assert.deepEqual(decodeSavedText(value),{text:'నిష్క్రమణ →',savedAt:'2026-10-11T01:00:00.000Z'});
 assert.equal(decodeSavedText(null),null);
 assert.equal(decodeSavedText(JSON.stringify({version:1,text:'बस',savedAt:'unknown'})).savedAt,null);
 assert.equal(decodeSavedText(encodeSavedText('a'.repeat(7000))).text.length,6000);
});
test('independent epochs reject previous sessions without rejecting the new task',()=>{
 const epoch=createEpoch(),old=epoch.capture();epoch.invalidate();assert.equal(epoch.current(old),false);assert.equal(epoch.current(epoch.capture()),true);
});
test('conflicting arrows are surfaced even when the EXIT words agree',()=>{
 assert.equal(readingsConflict({value:'EXIT →'},{readable:true,text:'EXIT',symbols:['arrow points left']}),true);
 assert.equal(readingsConflict({value:'EXIT →'},{readable:true,text:'EXIT',symbols:['arrow points right']}),false);
 assert.equal(readingsConflict({value:'Central Station'},{readable:true,text:'Airport terminal'}),true);
 assert.equal(readingsConflict({value:'EXIT'},null),false);
});
test('conflicting visual directions are not merged into spoken recovered words',()=>{
 const result=conciseReadback({text:'EXIT →',symbols:['arrow points left'],summary:'Exit arrow left.',iRead:'I read',confirmAsk:'Continue unconfirmed.',conflict:true});
 assert.match(result,/EXIT →/);assert.doesNotMatch(result,/left/i);
});
