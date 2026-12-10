import test from 'node:test';
import assert from 'node:assert/strict';
import {interpretRoute,interpreterHops} from '../lib/interpreter.mjs';
const url='https://example.test';
const providers={tasks:{translation:{models:{'en-hi':{url},'hi-en':{url},'en-te':{url},'te-en':{url}}},tts:{models:{en:{url},hi:{url},te:{url}}}}};
const recorder=()=>{const calls=[];const task=async(name,vars)=>{calls.push({name,...vars});return {value:`[${vars.source}>${vars.target}] ${vars.text}`};};return {calls,task};};
const noTts=async()=>{throw new Error('TTS should not be called');};
test('Hindi to Telugu pivots through English in two hops',async()=>{
  const {calls,task}=recorder();
  const r=await interpretRoute({text:'बस कहाँ है',from:'hi',to:'te'},{providers,task,tts:noTts});
  assert.deepEqual(calls.map(c=>[c.name,c.source,c.target]),[['translation','hi','en'],['translation','en','te']]);
  assert.equal(r.english,'[hi>en] बस कहाँ है');
  assert.equal(r.translated,'[en>te] [hi>en] बस कहाँ है');
  assert.equal(r.steps.length,2);
  assert.deepEqual(r.steps.map(s=>[s.from,s.to,s.status,s.provider]),[['hi','en','ok','AnuvaadHub / Bhashini'],['en','te','ok','AnuvaadHub / Bhashini']]);
  assert.equal(r.translation,'Live AnuvaadHub translation');
  assert.equal(r.clips,undefined);
  assert.deepEqual(interpreterHops('te','hi'),[['te','en'],['en','hi']]);
});
test('English to Hindi is a single direct hop',async()=>{
  const {calls,task}=recorder();
  const r=await interpretRoute({text:'Where is the exit?',from:'en',to:'hi'},{providers,task,tts:noTts});
  assert.deepEqual(calls.map(c=>[c.source,c.target]),[['en','hi']]);
  assert.equal(r.steps.length,1);
  assert.equal(r.english,'Where is the exit?');
  assert.equal(r.original,'Where is the exit?');
});
test('Telugu to English records the English side from the hop output',async()=>{
  const {task}=recorder();
  const r=await interpretRoute({text:'నమస్తే',from:'te',to:'en'},{providers,task,tts:noTts});
  assert.equal(r.english,r.translated);
});
test('same language returns the text unchanged without provider calls',async()=>{
  const {calls,task}=recorder();
  const r=await interpretRoute({text:'नमस्ते',from:'hi',to:'hi',speak:true},{providers,task,tts:noTts});
  assert.equal(calls.length,0);
  assert.equal(r.translated,'नमस्ते');
  assert.equal(r.translation,'Not needed');
  assert.deepEqual(r.steps,[]);
});
test('speak:true synthesizes speech in the target language and returns clips',async()=>{
  const {task}=recorder();const ttsCalls=[];
  const tts=async vars=>{ttsCalls.push(vars);return {clips:[{value:'UklGRg==',mimeType:'audio/wav'}]};};
  const r=await interpretRoute({text:'Please help me read this sign.',from:'en',to:'te',speak:true,gender:'male'},{providers,task,tts});
  assert.equal(ttsCalls.length,1);
  assert.equal(ttsCalls[0].language,'te');
  assert.equal(ttsCalls[0].text,r.translated);
  assert.equal(ttsCalls[0].gender,'male');
  assert.equal(r.clips.length,1);
  assert.equal(r.warning,undefined);
  assert.deepEqual(r.steps.map(s=>s.step),['translate','tts']);
});
test('TTS failure still returns translated text with a warning',async()=>{
  const {task}=recorder();
  const r=await interpretRoute({text:'Where is the accessible entrance?',from:'en',to:'hi',speak:true},{providers,task,tts:async()=>{throw new Error('budget exhausted');}});
  assert.equal(r.translated,'[en>hi] Where is the accessible entrance?');
  assert.equal(r.clips,undefined);
  assert.match(r.warning,/budget exhausted/);
  assert.equal(r.steps.at(-1).status,'failed');
});
test('unconfigured TTS for the target language warns instead of failing',async()=>{
  const {task}=recorder();
  const r=await interpretRoute({text:'Hello',from:'en',to:'hi',speak:true},{providers:{tasks:{translation:providers.tasks.translation}},task,tts:noTts});
  assert.match(r.warning,/not configured/);
});
test('a missing translation direction throws 503 before any call',async()=>{
  const {calls,task}=recorder();
  const partial={tasks:{translation:{models:{'hi-en':{url}}}}};
  await assert.rejects(interpretRoute({text:'बस कहाँ है',from:'hi',to:'te'},{providers:partial,task}),e=>e.status===503&&/Hindi to Telugu/.test(e.message));
  assert.equal(calls.length,0);
});
test('provider failure during a hop is reported, not silently swallowed',async()=>{
  await assert.rejects(interpretRoute({text:'hello',from:'en',to:'te'},{providers,task:async()=>{throw new Error('offline');}}),e=>/offline/.test(e.message)&&e.steps[0].status==='failed');
});
test('invalid input is rejected with status 400',async()=>{
  const {task}=recorder();
  for(const body of [{text:'',from:'en',to:'hi'},{text:'   ',from:'en',to:'hi'},{from:'en',to:'hi'},{text:'x'.repeat(1001),from:'en',to:'hi'},{text:'hi',from:'fr',to:'hi'},{text:'hi',from:'en',to:'hi',gender:'robot'}])
    await assert.rejects(interpretRoute(body,{providers,task}),e=>e.status===400);
});
