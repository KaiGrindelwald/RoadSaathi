import test from 'node:test';
import assert from 'node:assert/strict';
import {THRESHOLDS as T,createInferenceState,observe,setActive,markHandled,activeConditions,actionFor,environmentHints,isAsrFailureMessage,message,suggestionText,MESSAGES,LANGS,REASON_KEYS} from '../public/condition-logic.js';
const ev=(type,at=0,detail={})=>({type,at,detail});
const run=(state,events)=>events.map(e=>observe(state,e));
const fails=t=>ev('asr-notice',t,{text:'Speech recognition: no-speech. Retry or type the words.'});

test('thresholds are exported and match the documented values',()=>{
  assert.deepEqual([T.ASR_FAILURES,T.SHORT_TRANSCRIPTS,T.AUDIO_REACTION_MS,T.AUDIO_REACTIONS,T.KEY_PRESSES,T.MISTAP_COUNT,T.MISTAP_WINDOW_MS,T.POINTERDOWN_NO_CLICK,T.SLOW_FORM_MS,T.SLOW_FORM_MAX_CHARS,T.ZOOM_SCALE],[2,2,8000,2,8,3,10000,3,60000,20,1.3]);
});
test('ASR message classifier ignores success prompts',()=>{
  assert.equal(isAsrFailureMessage('Speech recognition: no-speech. Retry or type the words.'),true);
  assert.equal(isAsrFailureMessage('Microphone unavailable: denied'),true);
  assert.equal(isAsrFailureMessage('Check the transcript before continuing.'),false);
  assert.equal(isAsrFailureMessage('Preparing your explanation…'),false);
});
test('speech: fires on the 2nd ASR failure, not the 1st; identical bursts are one failure',()=>{
  const s=createInferenceState();
  assert.equal(observe(s,fails(0)),null);
  assert.equal(observe(s,fails(100)),null);              // same text re-written within the dedupe window
  const r=observe(s,fails(5000));
  assert.deepEqual([r.condition,r.reason,r.confidence,r.evidence.n],['speech','asr-failures','high',2]);
});
test('speech: fires on 2 transcripts shorter than 3 characters, not on 1 or on long ones',()=>{
  const s=createInferenceState();
  assert.equal(observe(s,ev('transcript',0,{length:2})),null);
  assert.equal(observe(s,ev('transcript',1,{length:3})),null);
  assert.equal(observe(s,ev('transcript',2,{length:0})).condition,'speech');
});
test('hearing: fires when audio is stopped or replayed within 8 s twice, not before or later',()=>{
  const s=createInferenceState();
  assert.equal(observe(s,ev('audio-play',0)),null);
  assert.equal(observe(s,ev('stop',3000)),null);                       // reaction 1
  assert.equal(observe(s,ev('audio-play',20000)),null);
  assert.equal(observe(s,ev('stop',20000+T.AUDIO_REACTION_MS+1)),null); // too late, does not count
  const late=createInferenceState();
  run(late,[ev('audio-play',0),ev('stop',1000),ev('audio-play',30000)]);
  assert.equal(observe(late,ev('stop',31000)).condition,'hearing');     // reaction 2
});
test('hearing: replay within 8 s counts as a reaction',()=>{
  const s=createInferenceState();
  assert.equal(observe(s,ev('audio-play',0)),null);
  assert.equal(observe(s,ev('audio-play',2000)),null);    // reaction 1
  assert.equal(observe(s,ev('audio-play',4000)).condition,'hearing');
});
test('visual: 8 keyboard presses with no pointer fires; 7 does not; a pointer event disables it',()=>{
  const s=createInferenceState();
  for(let i=0;i<7;i++)assert.equal(observe(s,ev('key',i,{key:i%2?'Tab':'Enter'})),null);
  assert.equal(observe(s,ev('key',8,{key:'a'})),null);       // other keys do not count
  assert.equal(observe(s,ev('key',9,{key:'Tab'})).reason,'keyboard-only');
  const p=createInferenceState();observe(p,ev('pointer'));
  for(let i=0;i<20;i++)assert.equal(observe(p,ev('key',i,{key:'Tab'})),null);
});
test('visual: Listen twice without edits or Stop fires; an edit or Stop resets the count',()=>{
  const s=createInferenceState();
  assert.equal(observe(s,ev('listen',0)),null);
  observe(s,ev('text-edit',1));
  assert.equal(observe(s,ev('listen',2)),null);
  observe(s,ev('stop',3));
  assert.equal(observe(s,ev('listen',4)),null);
  assert.equal(observe(s,ev('listen',5)).reason,'listen-twice');
});
test('ageing: zoom above 1.3 only',()=>{
  const s=createInferenceState();
  assert.equal(observe(s,ev('zoom',0,{scale:1.3})),null);
  assert.equal(observe(s,ev('zoom',1,{scale:1.31})).condition,'ageing');
});
test('ageing: larger then slow speech within the window',()=>{
  const a=createInferenceState();
  assert.equal(observe(a,ev('speed',0,{value:'0.8'})),null);                 // slow without larger first
  observe(a,ev('larger',10,{on:true}));
  assert.equal(observe(a,ev('speed',20,{value:'1'})),null);
  assert.equal(observe(a,ev('speed',30,{value:'0.8'})).reason,'larger-then-slow');
  const b=createInferenceState();observe(b,ev('larger',0,{on:true}));
  assert.equal(observe(b,ev('speed',T.LARGER_THEN_SLOW_MS+1,{value:'0.8'})),null);
});
test('ageing: slow form needs >60 s and <20 chars',()=>{
  const s=createInferenceState();
  observe(s,ev('focus-text',0));
  assert.equal(observe(s,ev('understand',T.SLOW_FORM_MS,{length:5})),null);   // exactly 60 s is not "over"
  observe(s,ev('focus-text',100000));
  assert.equal(observe(s,ev('understand',100000+T.SLOW_FORM_MS+1,{length:20})),null);
  observe(s,ev('focus-text',200000));
  assert.equal(observe(s,ev('understand',200000+T.SLOW_FORM_MS+1,{length:19})).reason,'slow-form');
});
test('motor: 3 clicks on non-interactive elements within 10 s fires; 2 or spread-out ones do not',()=>{
  const s=createInferenceState();
  const tap=at=>observe(s,ev('click',at,{interactive:false}));
  assert.equal(tap(0),null);assert.equal(tap(4000),null);
  assert.equal(tap(10001),null);                    // first tap fell out of the window
  assert.equal(tap(11000).reason,'mistaps');
  const i=createInferenceState();
  for(let k=0;k<5;k++)assert.equal(observe(i,ev('click',k,{interactive:true})),null);
});
test('motor: 3 pointerdowns without a click fires; a click or cancel resets',()=>{
  const s=createInferenceState();
  run(s,[ev('pointerdown',0),ev('pointerdown',1)]);
  observe(s,ev('click',2,{interactive:true}));
  assert.equal(observe(s,ev('pointerdown',3)),null);
  assert.equal(observe(s,ev('pointerdown',4)),null);
  observe(s,ev('pointercancel',5));
  run(s,[ev('pointerdown',6),ev('pointerdown',7)]);
  assert.equal(observe(s,ev('pointerdown',8)).reason,'pointer-no-click');
});
test('one suggestion per condition per session',()=>{
  const s=createInferenceState();
  assert.ok(run(s,[fails(0),fails(5000)])[1]);
  assert.equal(observe(s,fails(10000)),null);
  assert.equal(observe(s,fails(15000)),null);
});
test('an active condition never triggers its own suggestion',()=>{
  const s=setActive(createInferenceState(),['speech']);
  assert.deepEqual(run(s,[fails(0),fails(5000),fails(9000)]),[null,null,null]);
  const v=setActive(createInferenceState(),['visual']);
  for(let i=0;i<10;i++)assert.equal(observe(v,ev('key',i,{key:'Tab'})),null);
});
test('markHandled (accepted or onboarding choice) also suppresses',()=>{
  const s=markHandled(createInferenceState(),'hearing');
  run(s,[ev('audio-play',0),ev('audio-play',1)]);
  assert.equal(observe(s,ev('audio-play',2)),null);
});
test('activeConditions reflects current settings',()=>{
  assert.deepEqual([...activeConditions({support:'hearing'})],['hearing']);
  assert.deepEqual([...activeConditions({large:true,speed:'0.8'})].sort(),['ageing','largeText']);
  assert.deepEqual([...activeConditions({large:true,speed:'1'})],['largeText']);
  assert.deepEqual([...activeConditions({motorAssist:true,contrast:true})].sort(),['contrast','motor']);
});
test('actions mirror the onboarding labels',()=>{
  assert.deepEqual(actionFor('ageing'),{large:true,speed:'0.8'});
  assert.deepEqual(actionFor('speech'),{support:'speech'});
  assert.deepEqual(actionFor('motor'),{large:true,motorAssist:true});
  assert.deepEqual(actionFor('unknown'),{});
});
test('environment hints: contrast, large OS font, reduced motion, and respect for active settings',()=>{
  const h=environmentHints({contrastMore:true,reducedMotion:true,rootFontPx:20});
  assert.deepEqual(h.suggestions.map(s=>s.condition),['contrast','largeText']);assert.equal(h.reduceMotion,true);
  assert.equal(environmentHints({rootFontPx:19.9}).suggestions.length,0);
  assert.equal(environmentHints({contrastMore:true,rootFontPx:24,active:new Set(['contrast','largeText'])}).suggestions.length,0);
});
test('localized messages exist in en/hi/te for every key and every reason',()=>{
  const keys=Object.keys(MESSAGES.en);
  for(const l of LANGS)assert.deepEqual(Object.keys(MESSAGES[l]).sort(),[...keys].sort(),l);
  for(const l of LANGS)for(const c of ['speech','hearing','visual','ageing','motor','contrast','largeText'])assert.ok(suggestionText(l,{condition:c,reason:'asr-failures',evidence:{n:2}}).prompt.length>10);
  for(const l of LANGS)for(const r of REASON_KEYS){const w=suggestionText(l,{condition:'speech',reason:r,evidence:{n:3}}).why;assert.ok(!/reason_|\{n\}/.test(w),l+r);}
});
test('suggestion text states the evidence',()=>{
  const r=suggestionText('en',{condition:'speech',reason:'asr-failures',evidence:{n:2}});
  assert.match(r.prompt,/speech input is not working well/);
  assert.equal(r.why,'Why: 2 speech recognition errors');
  assert.match(suggestionText('hi',{condition:'speech',reason:'asr-failures',evidence:{n:2}}).why,/2/);
  assert.equal(message('xx','notNow'),'Not now');          // unknown language falls back to English
});
