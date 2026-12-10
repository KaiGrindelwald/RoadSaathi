import {createWorker,PSM} from 'tesseract.js';
import {fileURLToPath} from 'node:url';
import {access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runTask} from './providers.mjs';
import {contextualError,serviceError} from './errors.mjs';
import {isWeakOcr} from '../public/ocr-feedback.js';
const root=fileURLToPath(new URL('../models/ocr/',import.meta.url));
const workers=new Map(),cache=new Map();
export async function localOcrReady(){try{await access(new URL('../models/ocr/eng.traineddata',import.meta.url));return true;}catch{return false;}}
async function getWorker(language){
  const langs={en:['eng'],hi:['hin','eng'],te:['tel','eng']}[language];if(!langs)throw Object.assign(new Error('Choose English, Hindi or Telugu.'),{status:400});
  for(const lang of langs)try{await access(new URL('../models/ocr/'+lang+'.traineddata',import.meta.url));}catch{throw Object.assign(new Error('Local OCR language data is missing. Run npm run setup:ocr once.'),{status:503});}
  if(!workers.has(language))workers.set(language,createWorker(langs,1,{langPath:root,gzip:false,cacheMethod:'none',errorHandler:()=>{}}).then(async worker=>{await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT});return {worker,queue:Promise.resolve()};}).catch(e=>{workers.delete(language);throw e;}));
  return workers.get(language);
}
export async function recognizeLocally({image,language='en'}){
  if(typeof image!=='string'||!/^[A-Za-z0-9+/=\s]+$/.test(image))throw Object.assign(new Error('A valid image is required.'),{status:400});
  const bytes=Buffer.from(image,'base64');if(bytes.length>=5*1024*1024)throw Object.assign(new Error('Choose an image below 5 MB.'),{status:400});
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;if(!png&&!jpeg)throw Object.assign(new Error('Choose a JPG or PNG.'),{status:400});
  const key=createHash('sha256').update(language).update(bytes).digest('hex');if(cache.has(key))return {...cache.get(key),cacheHit:true};
  const lane=await getWorker(language);const job=lane.queue.then(()=>lane.worker.recognize(bytes));lane.queue=job.catch(()=>{});
  const {data}=await job;const value=data.text.trim();const result={value,confidence:Math.round(data.confidence),provider:'Local Tesseract OCR',task:'ocr',cacheHit:false,usesModelQuota:false};
  if(cache.size>=40)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
}
export async function recognizeSign(vars,{cloud=runTask,local=recognizeLocally}={}){
  const inputPreparation=vars.prepared===true?'prepared':vars.prepared===false?'original':'unknown';
  const localRead=async()=>{try{return {...await local(vars),inputPreparation,diagnostic:{stage:'ocr',provider:'Local Tesseract OCR',code:'LOCAL_RESULT',requestAttempted:false,providerResponded:false,inputPreparation}};}catch(e){throw contextualError(e,{stage:'ocr',provider:'Local Tesseract OCR',requestAttempted:false,recovery:'Type the visible text or choose a clearer photo. Check local OCR setup.'});}};
  if(vars.engine!=='cloud')return localRead();
  try{const {prepared,...providerVars}=vars;const result=await cloud('ocr',providerVars);
    if(isWeakOcr(result)){const evidence=result.diagnostic||{};throw serviceError({stage:'ocr',provider:result.provider||'AnuvaadHub / Bhashini',model:evidence.model,code:'UNRELIABLE_OCR_READING',requestAttempted:result.cacheHit?false:evidence.requestAttempted??null,providerResponded:result.cacheHit?false:evidence.providerResponded===true,message:`${result.cacheHit?'Cached OCR':'OCR'} reading is too short or has low confidence. This is a quality check, not proof that every recognised word is incorrect.`});}
    return {...result,inputPreparation,diagnostic:{...result.diagnostic,inputPreparation}};
  }catch(e){if(e.status===400)throw e;const failure=contextualError(e,{stage:'ocr',provider:'AnuvaadHub / Bhashini'});failure.detail.inputPreparation=inputPreparation;try{const result=await localRead();return {...result,fallback:true,warning:failure.message+' Used local OCR instead, without another cloud request.'+(isWeakOcr(result)?' Local OCR is also uncertain; type or correct the visible words.':' Confirm the reading against the sign.'),diagnostics:[failure.detail,result.diagnostic]};}catch(localFailure){localFailure.detail.inputPreparation=inputPreparation;throw Object.assign(localFailure,{message:failure.message+' Local fallback also failed. '+localFailure.message,diagnostics:[failure.detail,localFailure.detail]});}}
}
export async function closeLocalOcr(){await Promise.all([...workers.values()].map(async p=>{const {worker,queue}=await p;await queue;await worker.terminate();}));workers.clear();}
