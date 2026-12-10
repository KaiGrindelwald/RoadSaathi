import test from 'node:test';
import assert from 'node:assert/strict';
import {taskMessage,uiText} from '../public/ui-copy.js';
import {readFile} from 'node:fs/promises';

test('task errors offer recovery without leaking HTTP or model diagnostics',()=>{
 const cases=[['Provider returned HTTP 500. Retry.','serviceError'],['Could not reach the backend. Whether a model was called is unknown.','serverError'],['TTS returned invalid audio.','audioError'],['Microphone unavailable: Permission denied','micError'],['Camera/photo picker: permission denied','cameraError'],['No reliable text was recognised.','unreadable'],['Speech recognition failed (no-speech)','noSpeech'],['Provider returned HTTP 429','quota']];
 for(const language of ['en','hi','te'])for(const [input,key] of cases){const message=taskMessage(input,language);assert.equal(message,uiText(key,language));assert.doesNotMatch(message,/HTTP|500|429|provider/i);}
});
test('reading acceptance is not evidence of a checked physical sign',async()=>{
 const app=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const accepted=app.split("$('readbackYes').onclick=")[1].split("$('readbackRetake').onclick")[0];
 assert.doesNotMatch(accepted,/checked\s*=\s*true/);
 assert.match(accepted,/understand\(\)/);
 const ask=await readFile(new URL('../public/ask.js',import.meta.url),'utf8');
 const action=ask.split('nextAction.onclick=')[1].split('let history')[0];
 assert.doesNotMatch(action,/confirmed.*checked/);assert.match(ask,/confirmed:\$\('confirmed'\)\.checked/);
});
test('bundled interface has three labeled destinations and one consolidated stylesheet',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 assert.deepEqual([...html.matchAll(/data-screen="([^"]+)"/g)].map(m=>m[1]),['read','talk','settings']);
 assert.equal([...html.matchAll(/rel="stylesheet"/g)].length,1);
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'DOM bindings must be unique');
 assert.match(html,/id="captureScreen"[^>]*hidden/);assert.match(html,/id="resultScreen"[^>]*hidden/);
 assert.doesNotMatch(html,/Every sign|sign-art|YOUR EVERYDAY/);
});
const luminance=color=>{const rgb=color.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
test('normal text and selected navigation tokens meet 4.5:1 contrast',()=>{
 for(const [fg,bg] of [['152B3C','F7F5EF'],['152B3C','FFFFFF'],['46545F','F7F5EF'],['152B3C','F2C94C'],['795200','FFF3D6'],['B3261E','F7F5EF']]){
 const a=luminance(fg),b=luminance(bg);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,`${fg}/${bg}`);
 }
});
