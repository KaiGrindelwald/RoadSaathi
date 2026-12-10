// Owned by workstream B. Two-party interpreter: pivot translation through English + TTS.
import {readProviders,selectModel,runTask} from './providers.mjs';
import {translateText,synthesizeSpeech} from './language-services.mjs';
import {contextualError,serviceError} from './errors.mjs';
import {LANGUAGES as REGISTRY} from '../public/languages.js';
const LANGUAGES=Object.fromEntries(Object.entries(REGISTRY).map(([code,l])=>[code,l.name]));
const PROVIDER='AnuvaadHub / Bhashini';
const fail=(message,status)=>Object.assign(new Error(message),{status});
export function interpreterHops(from,to,providers){
  if(from===to)return [];
  // Prefer a direct model (e.g. IndicTrans-v2-Hindi-Telugu) when configured; otherwise pivot through English.
  if(from==='en'||to==='en'||(providers&&selectModel(providers,'translation',{source:from,target:to})?.url))return [[from,to]];
  return [[from,'en'],['en',to]];
}
export async function interpretRoute(body,{providers,task=runTask,tts=synthesizeSpeech}={}){
  const {text,from,to,speak=false,gender}=body||{};
  if(typeof text!=='string'||!text.trim())throw fail('Type or say something to interpret.',400);
  if(text.length>1000)throw fail('Keep each turn under 1000 characters.',400);
  if(!LANGUAGES[from]||!LANGUAGES[to])throw fail('Choose a supported language for both people.',400);
  if(gender!==undefined&&!['male','female'].includes(gender))throw fail('Choose male or female for speech.',400);
  const original=text.trim();
  if(from===to)return {original,english:from==='en'?original:undefined,translated:original,from,to,steps:[],translation:'Not needed'};
  providers ||= await readProviders();
  const hops=interpreterHops(from,to,providers);
  for(const [source,target] of hops)if(!selectModel(providers,'translation',{source,target})?.url)
    throw serviceError({stage:'translation',provider:PROVIDER,status:503,code:'NOT_CONFIGURED',requestAttempted:false,message:`Live translation for ${LANGUAGES[from]} to ${LANGUAGES[to]} is not configured.`,recovery:'Configure the approved language pair or show the original typed text.'});
  const steps=[];let current=original,english=from==='en'?original:undefined;
  for(const [source,target] of hops){
    const started=Date.now();
    try{current=await translateText(current,source,target,{task});}
    catch(e){steps.push({step:'translate',from:source,to:target,provider:PROVIDER,status:'failed',ms:Date.now()-started});throw Object.assign(contextualError(e,{stage:'translation',provider:PROVIDER}),{steps});}
    steps.push({step:'translate',from:source,to:target,provider:PROVIDER,status:'ok',ms:Date.now()-started});
    if(target==='en')english=current;
  }
  const result={original,english,translated:current,from,to,steps,translation:'Live AnuvaadHub translation'};
  if(speak){
    if(!selectModel(providers,'tts',{language:to})?.url)result.warning=`Live ${LANGUAGES[to]} speech is not configured. Showing text only.`;
    else{
      const started=Date.now();
      try{result.clips=(await tts({text:current,language:to,...(gender?{gender}:{})},{task})).clips;steps.push({step:'tts',language:to,provider:PROVIDER,status:'ok',ms:Date.now()-started});}
      catch(e){steps.push({step:'tts',language:to,provider:PROVIDER,status:'failed',ms:Date.now()-started});result.warning=`Speech could not be generated (${e.message}). The translated text is still shown.`;}
    }
  }
  return result;
}
