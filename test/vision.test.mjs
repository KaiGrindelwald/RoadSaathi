import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {visionConfig,parseVision,describePhoto,buildVisionRequest} from '../lib/vision.mjs';

const json=data=>new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
const png=async()=>(await readFile(new URL('./fixtures/sign-hi.png',import.meta.url))).toString('base64');
const noNetwork=async()=>{throw new Error('network must not be used');};

test('vision reuses a Gemini or Anthropic LLM but needs a named model on OpenAI-compatible hosts',()=>{
  assert.equal(visionConfig({LLM_PROVIDER:'gemini',LLM_API_KEY:'k'}).configured,true);
  assert.equal(visionConfig({LLM_PROVIDER:'openai',LLM_API_KEY:'k',LLM_BASE_URL:'https://api.groq.com/openai/v1'}).configured,false);
  const own=visionConfig({LLM_PROVIDER:'openai',LLM_API_KEY:'k',VISION_PROVIDER:'gemini',VISION_API_KEY:'v'});
  assert.equal(own.provider,'gemini');assert.equal(own.key,'v');
  assert.equal(visionConfig({}).configured,false);
});

test('vision output is parsed defensively from fenced or partial JSON',()=>{
  const v=parseVision('```json\n{"readable":true,"quality":"weird","text":"निकास →","signType":"exit","symbols":["arrow pointing right",""],"summary":"Exit to the right (3 o\'clock)."}\n```');
  assert.equal(v.quality,'good');assert.equal(v.text,'निकास →');assert.deepEqual(v.symbols,['arrow pointing right']);assert.equal(v.readable,true);
  assert.equal(parseVision('{"readable":false,"quality":"blurry","retake":"Hold steady.","text":""}').readable,false);
  assert.throws(()=>parseVision('I cannot see'),/did not return/);
});

test('describePhoto sends the image, translates guidance but never the sign text',async()=>{
  const calls=[];
  const transport=async(url,init)=>{calls.push(JSON.parse(init.body));return json({candidates:[{content:{parts:[{text:'{"readable":true,"quality":"good","text":"निकास दाहिनी ओर","signType":"exit","symbols":["arrow pointing right"],"summary":"The exit is to the right."}'}]}}]});};
  const task=async(t,v)=>({value:`[${v.target}] ${v.text}`});
  const providers={tasks:{translation:{models:{'en-te':{url:'https://x.test'}}}}};
  const r=await describePhoto({image:await png(),language:'te'},{env:{LLM_PROVIDER:'gemini',LLM_API_KEY:'k'},transport,task,providers});
  assert.equal(calls[0].contents[0].parts[1].inline_data.mime_type,'image/png');
  assert.equal(r.text,'निकास दाहिनी ओर');assert.equal(r.summary,'[te] The exit is to the right.');assert.equal(r.summaryEnglish,'The exit is to the right.');
  assert(r.scene.includes('arrow pointing right'));assert.equal(r.language,'te');
});

test('describePhoto validates input and reports missing configuration',async()=>{
  await assert.rejects(describePhoto({image:'not base64!'},{env:{},transport:noNetwork}),e=>e.status===400);
  await assert.rejects(describePhoto({image:Buffer.from('GIF89a').toString('base64')},{env:{},transport:noNetwork}),e=>e.status===400);
  await assert.rejects(describePhoto({image:await png()},{env:{},transport:noNetwork}),e=>e.status===503);
});

test('OpenAI-compatible and Anthropic requests carry the image in their own formats',()=>{
  const o=buildVisionRequest({provider:'openai',model:'m',base:'https://h',key:'k'},{image:'AAA',mime:'image/jpeg'});
  assert.equal(o.body.messages[1].content[1].image_url.url,'data:image/jpeg;base64,AAA');
  const a=buildVisionRequest({provider:'anthropic',model:'m',base:'https://h',key:'k'},{image:'AAA',mime:'image/png'});
  assert.equal(a.body.messages[0].content[0].source.data,'AAA');
});

test('Groq Qwen vision uses JSON instruct mode and reuses the reasoning account',()=>{
  const config=visionConfig({LLM_PROVIDER:'openai',LLM_API_KEY:'test-key',LLM_BASE_URL:'https://api.groq.com/openai/v1',VISION_MODEL:'qwen/qwen3.8-27b'});
  assert.equal(config.configured,true);assert.equal(config.key,'test-key');
  const request=buildVisionRequest(config,{image:'AAA',mime:'image/png'});
  assert.equal(request.body.reasoning_effort,'none');assert.equal(request.body.response_format.type,'json_object');assert.equal(request.body.max_completion_tokens,800);
});
test('a symbol-only sign is usable without invented OCR text',async()=>{
  const result=await describePhoto({image:await png(),language:'en'},{env:{LLM_PROVIDER:'openai',LLM_API_KEY:'test-key',VISION_MODEL:'qwen/qwen3.8-27b'},transport:async()=>json({choices:[{message:{content:JSON.stringify({readable:true,quality:'good',text:'',signType:'direction',symbols:['wheelchair pictogram','arrow pointing left'],summary:'A wheelchair symbol with a left-pointing arrow is shown.'})}}]})});
  assert.equal(result.readable,true);assert.equal(result.text,'');assert.match(result.scene,/wheelchair/);assert.match(result.scene,/left/);assert.match(result.caution,/accessibility.*not been verified/);assert.match(result.scene,/current traffic signals have not been verified/);
});
