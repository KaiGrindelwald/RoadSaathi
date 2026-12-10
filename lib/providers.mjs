import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {providerBudget} from './call-budget.mjs';
import {contextualError,serviceError,remoteHttpError,transportError} from './errors.mjs';
export async function readProviders() {try {return JSON.parse(await readFile(new URL('../config/providers.local.json',import.meta.url),'utf8'));} catch(e) {if(e.code==='ENOENT') return {tasks:{}}; throw new Error('Provider configuration is invalid.');}}
export function substitute(value,vars) {
  if(typeof value==='string') return value.replace(/\$\{([^}]+)\}/g,(_,key)=>{const v=key.startsWith('ENV:')?process.env[key.slice(4)]:vars[key]; if(v===undefined) throw Object.assign(new Error(`Missing configured value: ${key}`),{status:503}); return String(v);});
  if(Array.isArray(value)) return value.map(v=>substitute(v,vars));
  if(value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,substitute(v,vars)]));
  return value;
}
const bad=message=>Object.assign(new Error(message),{status:400});
const fields={ocr:'decoded_text',asr:'recognized_text',translation:'output_text',tts:'s3_url'};
export function selectModel(providers,task,vars={}) {
  const entry=providers.tasks?.[task];
  const key=task==='translation'?`${vars.source||'en'}-${vars.target||vars.language||'en'}`:vars.language||'en';
  return entry?.models?.[key]||entry;
}
export function configuredTasks(providers){return Object.fromEntries(Object.keys(fields).map(task=>{const entry=providers.tasks?.[task];return [task,Boolean(entry?.url||Object.values(entry?.models||{}).some(m=>m.url))];}));}
export function usableLanguages(providers,{core=['en','hi','te'],all=[]}={}){
  // Only a model configured for that exact language or direction counts; a shared default URL does not.
  const live=(task,key)=>Boolean(providers.tasks?.[task]?.models?.[key]?.url);
  return [...core,...all.filter(code=>!core.includes(code)&&live('translation',`${code}-en`)&&live('translation',`en-${code}`)&&live('tts',code))];
}
export function wordChunks(text,limit){const words=text.trim().split(/\s+/).filter(Boolean);const result=[];for(let i=0;i<words.length;i+=limit)result.push(words.slice(i,i+limit).join(' '));return result;}
export function prepareRequest(task,vars,config){
  const headers=substitute(config.headers||{'access-token':config.token||''},vars);
  if(!headers['access-token'])throw Object.assign(new Error('The selected model needs an access-token.'),{status:503});
  if(task==='asr'||task==='ocr'){
    const encoded=task==='asr'?vars.audio:vars.image;
    if(typeof encoded!=='string'||!encoded||!/^[A-Za-z0-9+/=\s]+$/.test(encoded))throw bad('A valid base64 file is required.');
    const bytes=Buffer.from(encoded,'base64');if(bytes.length>=5*1024*1024)throw bad('The provider requires files smaller than 5 MB.');
    let mime,name;
    if(task==='asr'){
      if(bytes.length<44||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE'||bytes.toString('ascii',12,16)!=='fmt '||bytes.toString('ascii',36,40)!=='data')throw bad('Upload a standard PCM WAV recording.');
      const rate=bytes.readUInt32LE(24),channels=bytes.readUInt16LE(22),bits=bytes.readUInt16LE(34),size=bytes.readUInt32LE(40);
      if(bytes.readUInt16LE(20)!==1||rate!==16000||channels!==1||bits!==16||size!==bytes.length-44||size/(rate*channels*bits/8)>20)throw bad('Use a 16 kHz mono PCM WAV recording of at most 20 seconds.');
      mime='audio/wav';name='question.wav';
    }else{
      const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
      if(!png&&!jpeg)throw bad('OCR accepts JPG or PNG images only.');mime=png?'image/png':'image/jpeg';name=png?'sign.png':'sign.jpg';
    }
    const form=new FormData();form.append(task==='asr'?'audio_file':'file',new Blob([bytes],{type:mime}),name);
    delete headers['Content-Type'];delete headers['content-type'];return {headers,body:form};
  }
  const text=String(vars.text||'').trim();if(!text)throw bad('Text is required.');
  let payload;
  if(task==='translation'){if(wordChunks(text,50).length>1)throw bad('Each translation request must contain at most 50 words.');payload={input_text:text};}
  else if(task==='tts'){if(wordChunks(text,30).length>1)throw bad('Each speech request must contain at most 30 words.');if(/[^\p{L}\p{M}\p{N}\s]/u.test(text))throw bad('TTS input cannot contain special characters.');payload={text,gender:vars.gender||config.gender||'female'};if(!['male','female'].includes(payload.gender))throw bad('Choose male or female for TTS gender.');}
  else throw bad('Unknown provider task.');
  return {headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(payload)};
}
export async function runTask(task,vars,{providers,transport=fetch}={}){
  let context={stage:task,provider:'AnuvaadHub / Bhashini',requestAttempted:false};
  try{
  providers ||= await readProviders();const config=selectModel(providers,task,vars);
  context={...context,model:config?.modelName};
  if(!config?.url)throw Object.assign(new Error(`Live ${task} for the selected language is not configured. Add its approved URL and token.`),{status:503});
  const url=new URL(substitute(config.url,vars));if(url.protocol!=='https:')throw new Error('Provider URL must use HTTPS.');
  const request=prepareRequest(task,vars,config);
  const operation=async()=>{
  let response;try{response=await transport(url,{method:'POST',...request,redirect:'error',signal:AbortSignal.timeout(25000)});}catch(e){throw transportError(e,context);}
  if(!response.ok)throw remoteHttpError(response.status,context);
  let json;try{json=await response.json();}catch{throw serviceError({...context,code:'INVALID_PROVIDER_RESPONSE',requestAttempted:true,providerResponded:true,message:'The provider returned unreadable JSON.'});}
  if(json.status!=='success'||json.error||Number(json.code)!==200)throw serviceError({...context,code:'PROVIDER_TASK_FAILED',requestAttempted:true,providerResponded:true,message:'The provider could not complete this request.'});
  const value=json.data?.[fields[task]];if(typeof value!=='string'||!value.trim())throw serviceError({...context,code:'EMPTY_PROVIDER_OUTPUT',requestAttempted:true,providerResponded:true,message:'Provider output is empty or does not match the API specification.',recovery:task==='ocr'?'The OCR service returned no usable reading. Crop the sign, improve lighting, select its language, or use local OCR / typed text.':'Use a clearer recording or shorter text, or use typed input.'});
  return {value,provider:'AnuvaadHub / Bhashini',task,diagnostic:{...context,code:'SUCCESS',requestAttempted:true,providerResponded:true}};
  };
  if(transport!==fetch)return operation();
  const hash=value=>createHash('sha256').update(value).digest('hex');
  const model=hash(url.href);const key=hash(JSON.stringify({task,url:url.href,vars,account:hash(request.headers['access-token'])}));
  const result=await providerBudget.run(model,key,operation,{ttl:task==='tts'?10*60*1000:60*60*1000});
  if(result.cacheHit)result.diagnostic={...context,...result.diagnostic,code:'CACHED_RESULT',requestAttempted:false,providerResponded:false};
  return result;
  }catch(e){throw contextualError(e,context);}
}
