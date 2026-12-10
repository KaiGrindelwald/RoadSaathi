import test from 'node:test';
import assert from 'node:assert/strict';
import {selectAccess} from '../scripts/import-access.mjs';
import {usableLanguages} from '../lib/providers.mjs';
import {detectScript} from '../lib/language-services.mjs';
import {askRoute} from '../lib/reasoning.mjs';

const row=(model_name)=>({model_name,status:'approved',access_token:'t',access_start_date:'2026-10-09',access_end_date:'2026-10-13',api_url:`https://canvas.iiit.ac.in/${encodeURIComponent(model_name)}`});
const core=[...['English','Hindi','Telugu'].flatMap(l=>[`ASR_IITM_${l}`,`IITM_TTS_${l}`]),'Printed BhaashaOCR Page Level - English','Printed BhaashaOCR Page Level - Hindi','Bhaasha_OCR_Page_Level-Telugu',
  ...['Hindi','Telugu'].flatMap(l=>[`IndicTrans-v2-English-${l}`,`IndicTrans-v2-${l}-English`])];
const now=Date.parse('2026-10-11T00:00:00Z');

test('import adds an extra language only when translation both ways and TTS are approved',()=>{
  const rows=[...core,'IndicTrans-v2-English-Tamil','IndicTrans-v2-Tamil-English','IITM_TTS_Tamil','ASR_IITM_Tamil','IndicTrans-v2-English-Kannada','IITM_TTS_Kannada'].map(row);
  const picked=selectAccess(rows,now,{extra:['ta','kn']}).map(s=>`${s.task}:${s.key}`);
  assert(picked.includes('translation:ta-en')&&picked.includes('tts:ta')&&picked.includes('asr:ta'));
  assert(!picked.some(p=>p.endsWith(':kn')||p.includes('kn-')),'Kannada lacks Kannada-to-English, so it is skipped');
  assert.equal(selectAccess(core.map(row),now).length,15-2);
});

test('status offers an extra language only with its own live models',()=>{
  const providers={tasks:{translation:{models:{'ta-en':{url:'https://x'},'en-ta':{url:'https://x'},'kn-en':{url:'https://x'}}},tts:{models:{ta:{url:'https://x'},kn:{url:'https://x'}}}}};
  assert.deepEqual(usableLanguages(providers,{core:['en','hi','te'],all:['en','hi','te','ta','kn','ml']}),['en','hi','te','ta']);
  assert.deepEqual(usableLanguages({tasks:{translation:{url:'https://shared'}}},{all:['ta']}),['en','hi','te']);
});

test('script detection covers the registry scripts',()=>{
  assert.equal(detectScript('வெளியேறும் வழி'),'ta');assert.equal(detectScript('ನಿರ್ಗಮನ'),'kn');assert.equal(detectScript('বাহির'),'bn');assert.equal(detectScript('EXIT निकास निकास'),'hi');
});

test('Ask accepts a registry language and rejects unknown codes',async()=>{
  const noNetwork=async()=>{throw new Error('no network');};
  const r=await askRoute({text:'EXIT',question:'என்ன?',language:'ta'},{env:{},transport:noNetwork,providers:{tasks:{}}});
  assert.equal(r.engine,'Rule-based baseline');
  await assert.rejects(askRoute({question:'x',language:'fr'},{env:{},transport:noNetwork}),e=>e.status===400);
});
