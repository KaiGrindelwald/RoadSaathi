// Owned by workstream A. LLM reasoning + speech-to-speech Q&A about a sign.
import {createHash} from 'node:crypto';
import {CallBudget} from './call-budget.mjs';
import {readProviders,selectModel,runTask} from './providers.mjs';
import {translateText} from './language-services.mjs';
import {explainSign} from './signs.mjs';
import {serviceError,contextualError,remoteHttpError,transportError} from './errors.mjs';

const defaults={
  openai:{model:'gpt-4o-mini',base:'https://api.openai.com/v1'},
  gemini:{model:'gemini-3.5-flash-lite',base:'https://generativelanguage.googleapis.com/v1beta'},
  anthropic:{model:'claude-haiku-5-5',base:'https://api.anthropic.com/v1'}
};
import {isLanguage} from '../public/languages.js';
const bad=message=>Object.assign(new Error(message),{status:400});
const hash=value=>createHash('sha256').update(value).digest('hex');
export const llmBudget=new CallBudget({file:new URL('../.runtime/llm-budget.json',import.meta.url),limit:Number(process.env.LLM_CALLS_PER_HOUR)||150});

// prefix selects the variable family: LLM_* for reasoning, VISION_* for the photo model.
export function llmConfig(env=process.env,prefix='LLM'){
  const provider=String(env[`${prefix}_PROVIDER`]||'none').trim().toLowerCase();
  const preset=defaults[provider];
  if(!preset)return {configured:false,provider:'none',model:null};
  const base=(String(env[`${prefix}_BASE_URL`]||'').trim()||preset.base).replace(/\/+$/,'');
  // Groq's free tier serves open-weight gpt-oss models; pick one automatically when no model is named.
  const model=String(env[`${prefix}_MODEL`]||'').trim()||(provider==='openai'&&/groq\.com/.test(base)?'openai/gpt-oss-120b':preset.model);
  let url;try{url=new URL(base);}catch{return {configured:false,provider,model,error:`${prefix}_BASE_URL is not a valid URL.`};}
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&local))return {configured:false,provider,model,error:`${prefix}_BASE_URL must use HTTPS (plain HTTP is allowed only for localhost).`};
  const key=String(env[`${prefix}_API_KEY`]||'').trim();
  if(!key&&!local)return {configured:false,provider,model,error:`${prefix}_API_KEY is missing.`};
  return {configured:true,provider,model,base,key,label:engineLabel(provider,base,model)};
}
// Human-readable host/model label for evidence lines, e.g. "Groq · gpt-oss-120b" or "gemini/gemini-3.5-flash-lite".
export function engineLabel(provider,base,model){
  const host=/groq\.com/.test(base)?'Groq':/openrouter\.ai/.test(base)?'OpenRouter':/localhost|127\.0\.0\.1/.test(base)?'Ollama (local)':null;
  return host?`${host} · ${model.replace(/^openai\//,'')}`:`${provider}/${model}`;
}
export async function reasoningStatus({env=process.env}={}){
  const {configured,provider,model,error}=llmConfig(env);
  return error?{configured,provider,model,error}:{configured,provider,model};
}

// The phone's local time lets the model compare opening hours written on a board; it is never used to invent timings.
export const cleanNow=value=>{const v=String(value||'').trim();return /^[\p{L}\p{N} :,.-]{3,40}$/u.test(v)?v:'';};
export function systemPrompt({signText='',simple=false,scene='',now=''}={}){
  const sign=String(signText||'').trim(),view=String(scene||'').trim();
  return [
    'You are RoadSaathi, an assistant that helps people in India understand city signage such as bus boards, platform and exit signs, traffic and warning signs, and shop boards.',
    'Users may have visual, hearing or speech impairments. Your reply is read aloud by text to speech and shown as captions.',
    'Rules:',
    '1. Use ONLY the information in the sign text and photo description below. Read Devanagari or Telugu script as it is written.',
    '2. If the answer is not on the sign, say plainly that the sign does not say, and suggest asking staff or the driver.',
    '3. Never invent routes, stops, timings, distances, fares, directions, safety assurances or legal advice. For traffic lights and pedestrian signals, describe what is shown but never say it is safe to cross.',
    '4. Reply in English using plain sentences only. No markdown, lists, bullets, emojis or symbols.',
    simple?'5. Use at most 2 very short, simple sentences (about 25 words in total).':'5. Use at most 3 short sentences (about 60 words in total).',
    ...(cleanNow(now)?[`6. The person's local time is ${cleanNow(now)}. Only if the sign shows opening hours, you may say whether it should be open now, and add that staff should confirm.`]:[]),
    '',
    sign?`Sign text (verbatim, may contain OCR errors):\n"""\n${sign.slice(0,6000)}\n"""`:view?'The sign has no readable text; rely on the photo description.':'No sign text was provided. Answer only general questions about reading signs, and say that you cannot see any sign.',
    ...(view?['',`Photo description from a vision model (may contain errors; directions are relative to the photo):\n"""\n${view.slice(0,2000)}\n"""`]:[])
  ].join('\n');
}

function conversation(history,question){
  const turns=[];
  for(const {role,content} of [...history,{role:'user',content:question}]){
    if(!turns.length&&role!=='user')continue;
    const last=turns.at(-1);
    if(last?.role===role)last.content+=`\n${content}`;else turns.push({role,content});
  }
  return turns;
}
export function cleanHistory(history){
  if(history===undefined||history===null)return [];
  if(!Array.isArray(history))throw bad('History must be a list of previous turns.');
  return history.filter(t=>t&&['user','assistant'].includes(t.role)&&typeof t.content==='string'&&t.content.trim()).slice(-6).map(t=>({role:t.role,content:t.content.trim().slice(0,800)}));
}

export function buildRequest(config,{system,turns,maxTokens=300}){
  const {provider,model,base,key}=config;
  if(provider==='openai')return {
    url:`${base}/chat/completions`,
    headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},
    body:{model,messages:[{role:'system',content:system},...turns],temperature:0.2,max_tokens:maxTokens}
  };
  if(provider==='gemini')return {
    url:`${base}/models/${encodeURIComponent(model)}:generateContent`,
    headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:{systemInstruction:{parts:[{text:system}]},contents:turns.map(t=>({role:t.role==='assistant'?'model':'user',parts:[{text:t.content}]})),generationConfig:{temperature:0.2,maxOutputTokens:maxTokens}}
  };
  if(provider==='anthropic')return {
    url:`${base}/messages`,
    headers:{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'},
    body:{model,system,messages:turns,max_tokens:maxTokens,temperature:0.2}
  };
  throw Object.assign(new Error('Unknown LLM provider.'),{status:503});
}
export function extractText(provider,json){
  if(provider==='openai')return json?.choices?.[0]?.message?.content;
  if(provider==='gemini')return json?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
  if(provider==='anthropic')return json?.content?.filter(p=>p.type==='text').map(p=>p.text).join('');
}

export function cleanAnswer(text,{simple=false}={}){
  let value=String(text||'')
    .replace(/```[\s\S]*?```/g,' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g,'$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm,'')
    .replace(/^\s*(?:[-*+•▪●]|\d+[.)])\s+/gm,'')
    .replace(/[*_`#>|~]+/g,'')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu,'')
    .replace(/\s+/g,' ').trim();
  const cap=simple?30:70;const words=value.split(' ');
  if(words.length>cap){
    value=words.slice(0,cap).join(' ');
    const end=Math.max(value.lastIndexOf('. '),value.lastIndexOf('? '),value.lastIndexOf('! '));
    value=end>value.length/2?value.slice(0,end+1):value.replace(/[,;:\s]+$/,'')+'.';
  }
  return value;
}

// One budgeted, cached model call. Mocked transports bypass the persistent budget.
export async function callModel(config,request,{transport=fetch,timeout=20000,stage='ai'}={}){
  const context={stage,provider:config.label||config.provider,model:config.model};
  const operation=async()=>{
    let response;try{response=await transport(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(request.body),redirect:'error',signal:AbortSignal.timeout(timeout)});}catch(e){throw transportError(e,context);}
    if(!response.ok)throw remoteHttpError(response.status,context);
    let json;try{json=await response.json();}catch{throw serviceError({...context,code:'INVALID_PROVIDER_RESPONSE',requestAttempted:true,providerResponded:true,message:'AI provider returned unreadable JSON.'});}
    const text=extractText(config.provider,json);
    if(typeof text!=='string'||!text.trim())throw serviceError({...context,code:'EMPTY_PROVIDER_OUTPUT',requestAttempted:true,providerResponded:true,message:'AI provider returned an empty answer.'});
    return {value:text};
  };
  if(transport!==fetch)return {...await operation(),cacheHit:false};
  const model=hash(`${config.provider}|${config.base}|${config.model}`);
  const key=hash(JSON.stringify({request:request.body,url:request.url,account:hash(config.key||'local')}));
  try{return await llmBudget.run(model,key,operation);}catch(e){throw contextualError(e,context);}
}
export async function reason({signText='',question,history=[],simple=false,scene='',now=''},{transport=fetch,env=process.env}={}){
  const config=llmConfig(env);
  if(!config.configured)throw serviceError({stage:'ai',provider:'AI reasoning',status:503,code:'NOT_CONFIGURED',requestAttempted:false,message:config.error||'AI reasoning is not configured.',recovery:'Configure the server-side LLM settings or use the rule-based explanation.'});
  const q=String(question||'').trim();if(!q)throw bad('A question is required.');
  const request=buildRequest(config,{system:systemPrompt({signText,simple,scene,now}),turns:conversation(cleanHistory(history),q)});
  const {value,cacheHit}=await callModel(config,request,{transport});
  const answer=cleanAnswer(value,{simple});if(!answer)throw new Error('AI provider returned an empty answer.');
  return {answer,engine:`LLM · ${config.label}`,cached:Boolean(cacheHit)};
}
// Baseline for the side-by-side: what a person gets from a general assistant today, with no accessibility rules.
export async function plainAssistant({signText='',scene=''},{transport=fetch,env=process.env}={}){
  const config=llmConfig(env);
  if(!config.configured)throw Object.assign(new Error(config.error||'AI reasoning is not configured.'),{status:503});
  const sign=String(signText||'').trim().slice(0,6000),view=String(scene||'').trim().slice(0,2000);
  if(!sign&&!view)throw bad('Add sign text or a photo first.');
  const prompt=['I photographed a sign in an Indian city.',sign&&`The text on it reads:\n${sign}`,view&&`It shows: ${view}`,'What does this sign mean and what should I do?'].filter(Boolean).join('\n');
  const request=buildRequest(config,{system:'You are a helpful assistant.',turns:[{role:'user',content:prompt}],maxTokens:700});
  const {value,cacheHit}=await callModel(config,request,{transport});
  return {answer:String(value).trim(),engine:`LLM · ${config.label}, no accessibility rules`,cached:Boolean(cacheHit)};
}

const fallbackWords={
  en:{prefix:'I can only describe the sign text.',none:'I cannot answer without the sign text right now. Type the words on the sign, or ask staff or the driver.',off:'AI reasoning is not configured, so this is the rule-based description of the sign text.',failed:'AI reasoning could not complete, so this is the rule-based description of the sign text.',stop:'.'},
  hi:{prefix:'मैं केवल संकेत पर लिखे पाठ का विवरण दे सकता हूँ।',none:'अभी संकेत के पाठ के बिना मैं उत्तर नहीं दे सकता। संकेत के शब्द लिखें या कर्मचारी या चालक से पूछें।',off:'AI reasoning is not configured, so this is the rule-based description of the sign text.',failed:'AI reasoning could not complete, so this is the rule-based description of the sign text.',stop:'।'},
  te:{prefix:'నేను సూచికపై ఉన్న పాఠ్యాన్ని మాత్రమే వివరించగలను.',none:'ప్రస్తుతం సూచిక పాఠ్యం లేకుండా నేను సమాధానం ఇవ్వలేను. సూచికపై ఉన్న పదాలు రాయండి లేదా సిబ్బంది లేదా డ్రైవర్‌ను అడగండి.',off:'AI reasoning is not configured, so this is the rule-based description of the sign text.',failed:'AI reasoning could not complete, so this is the rule-based description of the sign text.',stop:'.'}
};
export function ruleAnswer({text='',language='en',confirmed=false,simple=false}){
  const w=fallbackWords[language]||fallbackWords.en;
  if(String(text).trim().length<3)return w.none;
  const {points,caution}=explainSign({text,language,confirmed,simple});
  return [w.prefix,...points.map(p=>p.replace(/\s+/g,' ').trim().replace(/[.।]?$/,w.stop)),caution].join(' ');
}

export function validateAsk(body){
  if(!body||typeof body!=='object'||Array.isArray(body))throw bad('Send a JSON object.');
  if(typeof body.question!=='string'||!body.question.trim())throw bad('Please type or speak a question.');
  const question=body.question.trim();if(question.length>500)throw bad('Questions must be at most 500 characters.');
  if(body.text!==undefined&&body.text!==null&&typeof body.text!=='string')throw bad('Sign text must be a string.');
  const text=String(body.text||'');if(text.length>6000)throw bad('Sign text must be at most 6000 characters.');
  const language=body.language||'en';if(!isLanguage(language))throw bad('Choose a supported language.');
  const answerLanguage=body.answerLanguage||language;if(!isLanguage(answerLanguage))throw bad('Choose a supported answer language.');
  if(body.scene!==undefined&&body.scene!==null&&typeof body.scene!=='string')throw bad('Photo description must be a string.');
  return {question,text,language,answerLanguage,now:cleanNow(body.now),scene:String(body.scene||'').slice(0,2000),history:cleanHistory(body.history),confirmed:Boolean(body.confirmed),simple:Boolean(body.simple)};
}

export async function askRoute(body,deps={}){
  const {question,text,language,answerLanguage,scene,now,history,confirmed,simple}=validateAsk(body);
  const {env=process.env,transport=fetch,task=runTask,reason:reasonFn=reason}=deps;
  const steps=[];const MT='AnuvaadHub / Bhashini';
  const timed=async(step,provider,fn,status=r=>r?.cached?'cached':'ok')=>{
    const start=performance.now();
    try{const r=await fn();steps.push({step,provider,status:status(r),ms:Math.round(performance.now()-start)});return r;}
    catch(e){steps.push({step,provider,status:'failed',ms:Math.round(performance.now()-start)});throw e;}
  };
  const translate=(value,source,target)=>{let hits=0,calls=0;const tracked=async(t,v)=>{const r=await task(t,v);calls++;if(r?.cacheHit)hits++;return r;};return translateText(value,source,target,{task:tracked}).then(out=>({value:out,cached:calls>0&&hits===calls}));};
  const config=llmConfig(env);
  const fallback=(warning)=>{steps.push({step:'reason',provider:'Rule-based baseline',status:'ok',ms:0});return {answer:ruleAnswer({text,language:answerLanguage,confirmed,simple}),answerEnglish:ruleAnswer({text,language:'en',confirmed,simple}),questionEnglish:language==='en'?question:null,questionLanguage:language,language:answerLanguage,engine:'Rule-based baseline',translation:answerLanguage==='en'?'Not needed':'Not needed for the rule-based answer',steps,warning};};
  if(!config.configured&&!deps.reason)return fallback(fallbackWords.en.off+(config.error?` ${config.error}`:''));

  // The question and answer legs are independent, so a person can ask in Hindi and hear the answer in Telugu.
  const providers=language!=='en'||answerLanguage!=='en'?deps.providers||await readProviders():{tasks:{}};
  const ready=(source,target)=>Boolean(selectModel(providers,'translation',{source,target})?.url);
  const warnings=[];let questionEnglish=question,outFailed=false;
  if(language!=='en'){
    if(!ready(language,'en'))steps.push({step:'translate-in',provider:MT,status:'skipped',ms:0});
    else{
      try{questionEnglish=(await timed('translate-in',MT,()=>translate(question,language,'en'))).value;}
      catch(e){warnings.push(contextualError(e,{stage:'translation',provider:'Bhashini translation'}).message+' Question retained as typed.');}
    }
  }
  let result;
  try{result=await timed('reason',config.configured?`${config.provider}/${config.model}`:'LLM',()=>reasonFn({signText:text,question:questionEnglish,history,simple,scene,now},{transport,env}));}
  catch(e){return fallback(`${fallbackWords.en.failed} (${e.message})`);}
  let answer=result.answer,answered='en';
  if(answerLanguage!=='en'){
    if(!ready('en',answerLanguage))steps.push({step:'translate-out',provider:MT,status:'skipped',ms:0});
    else{
      try{answer=(await timed('translate-out',MT,()=>translate(result.answer,'en',answerLanguage))).value;answered=answerLanguage;}
      catch(e){outFailed=true;warnings.push(contextualError(e,{stage:'translation',provider:'Bhashini translation'}).message+' Answer shown in English.');}
    }
  }
  const translation=answered!==answerLanguage?(outFailed?'Live translation failed; answered in English':'Not connected; answered in English'):language!=='en'||answerLanguage!=='en'?'Live AnuvaadHub translation':'Not needed';
  const warning=warnings.join(' ');
  return {answer,answerEnglish:result.answer,questionEnglish,questionLanguage:language,language:answered,engine:result.engine,translation,steps,...(warning?{warning}:{})};
}
