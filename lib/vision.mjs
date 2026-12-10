// Photo understanding with a vision-capable LLM: verbatim multi-script text, pictograms, arrows and photo quality.
// It complements local OCR (which only sees text) and never replaces the person's confirmation.
import {llmConfig,engineLabel,callModel} from './reasoning.mjs';
import {readProviders,selectModel,runTask} from './providers.mjs';
import {translateText} from './language-services.mjs';
import {serviceError,contextualError} from './errors.mjs';
import {isLanguage} from '../public/languages.js';

const bad=message=>Object.assign(new Error(message),{status:400});
const QUALITY=['good','blurry','too_dark','too_far','cut_off','glare','no_sign'];
const TYPES=['bus','exit','platform','direction','traffic','pedestrian_signal','warning','shop','ad','other'];
const CAUTIONS={
  en:'Directions are relative to this photo. Your position, route accessibility and current traffic signals have not been verified.',
  hi:'दिशाएँ इस फोटो के अनुसार हैं। आपकी जगह, रास्ते की सुलभता और मौजूदा यातायात संकेतों की पुष्टि नहीं हुई है।',
  te:'దిశలు ఈ ఫోటోకు సంబంధించి ఉన్నాయి. మీ స్థానం, మార్గం అందుబాటు మరియు ప్రస్తుత ట్రాఫిక్ సంకేతాలు నిర్ధారించబడలేదు.'
};

// VISION_* variables win; otherwise a vision-capable LLM_* provider is reused. OpenAI-compatible hosts
// (Groq's default gpt-oss is text-only) need an explicit VISION_MODEL.
export function visionConfig(env=process.env){
  if(String(env.VISION_PROVIDER||'').trim()){
    const own=llmConfig(env,'VISION');
    if(own.configured&&own.provider==='openai'&&!String(env.VISION_MODEL||'').trim())return {configured:false,provider:own.provider,model:null,error:'Set VISION_MODEL to a vision-capable model.'};
    return own;
  }
  const shared=llmConfig(env);
  if(!shared.configured)return {configured:false,provider:shared.provider,model:null,...(shared.error?{error:shared.error}:{})};
  const model=String(env.VISION_MODEL||'').trim();
  if(shared.provider==='openai'&&!model)return {configured:false,provider:shared.provider,model:null,error:'Set VISION_MODEL to a vision-capable model for this OpenAI-compatible host.'};
  return model?{...shared,model,label:engineLabel(shared.provider,shared.base,model)}:shared;
}
export async function visionStatus({env=process.env}={}){const {configured,provider,model,error}=visionConfig(env);return error?{configured,provider,model,error}:{configured,provider,model};}

export const VISION_PROMPT=[
  'You help blind and low-vision people in India understand a photo of city signage: bus boards, platform and exit signs, traffic signs, pedestrian signals, shop boards and ads.',
  'Reply with ONE JSON object and nothing else, using exactly these keys:',
  '{"readable": true or false, "quality": one of '+QUALITY.map(q=>`"${q}"`).join(', ')+',',
  ' "retake": "one short instruction to take a better photo, or empty string",',
  ' "text": "every word on the sign, verbatim, in its original script (Latin, Devanagari, Telugu), one line per line on the sign; empty if none",',
  ' "signType": one of '+TYPES.map(t=>`"${t}"`).join(', ')+',',
  ' "symbols": ["each pictogram, arrow or light, described literally, e.g. arrow pointing right, red standing figure"],',
  ' "summary": "at most 2 plain sentences saying what the sign tells a person, with directions as left, right, ahead and a clock position relative to the photo"}',
  'Rules: never guess words you cannot read; mark them with ... . A clearly identifiable pictogram-only sign is readable even without text: return empty text, describe its symbols, and set readable true. If neither text nor symbols can be identified, set readable false and explain how to retake.',
  'For traffic lights and pedestrian signals describe colour and figure, and never say it is safe to cross.',
  'For shop boards and ads, say what the business is or sells and copy any opening hours exactly as written.',
  'Never invent routes, timings, distances or fares.',
  'Describe the sign only. Do not give a next-action instruction; the user requests next actions separately. Never claim that a route is clear or accessible based only on a pictogram.'
].join('\n');

export function buildVisionRequest(config,{image,mime}){
  const {provider,model,base,key}=config;const prompt='Describe this sign photo as specified.';
  if(provider==='openai')return {url:`${base}/chat/completions`,headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},
    body:{model,messages:[{role:'system',content:VISION_PROMPT},{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:`data:${mime};base64,${image}`}}]}],temperature:0.1,...(/api\.groq\.com/.test(base)&&model.startsWith('qwen/')?{max_completion_tokens:800,reasoning_effort:'none',response_format:{type:'json_object'}}:{max_tokens:800})}};
  if(provider==='gemini')return {url:`${base}/models/${encodeURIComponent(model)}:generateContent`,headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:{systemInstruction:{parts:[{text:VISION_PROMPT}]},contents:[{role:'user',parts:[{text:prompt},{inline_data:{mime_type:mime,data:image}}]}],generationConfig:{temperature:0.1,maxOutputTokens:800,responseMimeType:'application/json'}}};
  if(provider==='anthropic')return {url:`${base}/messages`,headers:{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'},
    body:{model,system:VISION_PROMPT,messages:[{role:'user',content:[{type:'image',source:{type:'base64',media_type:mime,data:image}},{type:'text',text:prompt}]}],max_tokens:800,temperature:0.1}};
  throw Object.assign(new Error('Unknown vision provider.'),{status:503});
}

const clip=(value,max)=>String(value??'').replace(/\s+\n/g,'\n').trim().slice(0,max);
// Models sometimes wrap JSON in fences or prose; take the outermost object and coerce every field.
export function parseVision(raw){
  const text=String(raw||'');const start=text.indexOf('{'),end=text.lastIndexOf('}');
  if(start<0||end<=start)throw new Error('The vision model did not return a description.');
  let data;try{data=JSON.parse(text.slice(start,end+1));}catch{throw new Error('The vision model returned an unreadable description.');}
  const quality=QUALITY.includes(data.quality)?data.quality:'good';
  const signText=clip(data.text,3000);
  return {
    readable:data.readable!==false&&quality!=='no_sign'&&Boolean(signText||clip(data.summary,10)),
    quality,
    retake:clip(data.retake,300),
    text:signText,
    signType:TYPES.includes(data.signType)?data.signType:'other',
    symbols:(Array.isArray(data.symbols)?data.symbols:[]).map(s=>clip(s,120)).filter(Boolean).slice(0,8),
    summary:clip(data.summary,600)
  };
}
// The scene line passed to later LLM calls: what the photo shows beyond its words.
export const sceneText=v=>[v.summary,v.symbols.length?`Symbols: ${v.symbols.join('; ')}.`:''].filter(Boolean).join(' ');

export async function describePhoto(body,{env=process.env,transport=fetch,task=runTask,providers}={}){
  const {image,language='en'}=body||{};
  if(!isLanguage(language))throw bad('Choose a supported language.');
  if(typeof image!=='string'||!/^[A-Za-z0-9+/=\s]+$/.test(image))throw bad('A valid image is required.');
  const bytes=Buffer.from(image,'base64');if(bytes.length>=5*1024*1024)throw bad('Choose an image below 5 MB.');
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(!png&&!jpeg)throw bad('Choose a JPG or PNG.');
  const config=visionConfig(env);
  if(!config.configured)throw serviceError({stage:'vision',provider:'Photo description AI',status:503,code:'NOT_CONFIGURED',requestAttempted:false,message:config.error||'Photo description is not configured.',recovery:'Configure a vision-capable model or use local OCR / typed text.'});
  const started=performance.now();
  const {value,cacheHit}=await callModel(config,buildVisionRequest(config,{image:bytes.toString('base64'),mime:png?'image/png':'image/jpeg'}),{transport,timeout:30000,stage:'vision'});
  let parsed;try{parsed=parseVision(value);}catch{throw serviceError({stage:'vision',provider:config.label,model:config.model,code:'INVALID_MODEL_OUTPUT',requestAttempted:!cacheHit,providerResponded:!cacheHit,message:'The vision model returned an unreadable description.',recovery:'Use local OCR or type the words; try a clearer photo later.'});}
  const result={...parsed,engine:`Vision · ${config.label}`,cached:Boolean(cacheHit),ms:Math.round(performance.now()-started),language:'en',diagnostic:{stage:'vision',provider:config.label,model:config.model,code:cacheHit?'CACHED_RESULT':'SUCCESS',requestAttempted:!cacheHit,providerResponded:!cacheHit}};
  result.scene=sceneText(result);
  result.summaryEnglish=result.summary;result.retakeEnglish=result.retake;
  // Spoken guidance goes to the person's language; the verbatim sign text is never translated.
  if(language!=='en'&&(result.summary||result.retake)){
    providers ||= await readProviders();
    if(selectModel(providers,'translation',{source:'en',target:language})?.url){
      try{
        if(result.summary)result.summary=await translateText(result.summary,'en',language,{task});
        if(result.retake)result.retake=await translateText(result.retake,'en',language,{task});
        result.language=language;
      }catch(e){result.summary=result.summaryEnglish;result.retake=result.retakeEnglish;result.warning=contextualError(e,{stage:'translation',provider:'Bhashini translation'}).message+' Photo description is shown in English.';}
    }else result.warning='Photo description is in English because translation is not connected.';
  }
  result.caution=CAUTIONS[result.language]||CAUTIONS.en;
  result.scene+=' '+CAUTIONS.en;
  return result;
}
