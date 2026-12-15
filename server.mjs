import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {explainSign,samples} from './lib/signs.mjs';
import {readProviders,runTask,configuredTasks,usableLanguages} from './lib/providers.mjs';
import {LANGUAGES,CORE_LANGUAGES} from './public/languages.js';
import {translateText,synthesizeSpeech,explainWithTranslation} from './lib/language-services.mjs';
import {providerBudget} from './lib/call-budget.mjs';
import {recognizeSign,localOcrReady} from './lib/local-ocr.mjs';
import {askRoute,reasoningStatus,plainAssistant} from './lib/reasoning.mjs';
import {describePhoto,visionStatus} from './lib/vision.mjs';
import {interpretRoute} from './lib/interpreter.mjs';
import {errorPayload} from './lib/errors.mjs';
import {randomUUID} from 'node:crypto';
import {logDiagnostic} from './public/diagnostic-log.js';
import {createAccessGuard} from './lib/backend-access.mjs';
const access=createAccessGuard();
const root=path.resolve(fileURLToPath(new URL('./public/',import.meta.url)));
const send=(res,status,data)=>{
  if(res.serviceRequest){const weak=res.serviceRequest.route==='/api/task/ocr'&&typeof data.value==='string'&&(data.value.replace(/[^\p{L}\p{N}]/gu,'').length<3||(data.confidence!==undefined&&data.confidence<50));
    const diagnostics=data.diagnostics||[data.diagnostic].filter(Boolean);
    logDiagnostic({...res.serviceRequest,httpStatus:status,status:status>=400?'failed':data.warning||weak?'fallback/warning':'completed',diagnostics:[...diagnostics,...(weak?[{stage:'reading_check',code:'UNRELIABLE_OCR_READING',requestAttempted:false}]:[])],resultCharacters:typeof data.value==='string'?data.value.length:undefined,confidence:data.confidence});}
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const MAX_BODY=10*1024*1024;
// Collect raw bytes and decode once: appending chunks to a string decodes each chunk on its own,
// which corrupts a Hindi/Telugu character whose UTF-8 bytes straddle a chunk boundary.
export async function body(req) {const parts=[];let size=0;for await(const part of req){size+=part.length;if(size>MAX_BODY){const e=new Error('File is too large. Maximum request size is 10 MB.');e.status=413;throw e;}parts.push(part);}const data=Buffer.concat(parts).toString('utf8');try{return JSON.parse(data);}catch{const e=new Error('Invalid JSON request.');e.status=400;throw e;}}
export const server=http.createServer(async(req,res)=>{try {
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(!access.check(req,res,pathname))return;
  if(req.method==='POST'&&pathname==='/api/session')return send(res,200,access.signIn(req,await body(req)));
  if(pathname.startsWith('/api/')&&req.method!=='GET'){const requestId=randomUUID();res.setHeader('X-Request-Id',requestId);res.serviceRequest={route:pathname,requestId};console.info('[RoadSaathi request]',{...res.serviceRequest,status:'received',method:req.method});}
  if(req.method==='GET'&&pathname==='/api/budget')return send(res,200,await providerBudget.summary());
  if(req.method==='GET'&&pathname==='/api/status') {const p=await readProviders();return send(res,200,{tasks:configuredTasks(p),languages:usableLanguages(p,{core:CORE_LANGUAGES,all:Object.keys(LANGUAGES)}),localOcr:await localOcrReady(),reasoning:await reasoningStatus(),vision:await visionStatus(),mode:'local prototype'});}
  if(req.method==='GET'&&pathname==='/api/samples') return send(res,200,samples);
  if(req.method==='POST'&&pathname==='/api/explain') return send(res,200,await explainWithTranslation(await body(req)));
  if(req.method==='POST'&&pathname==='/api/ask') return send(res,200,await askRoute(await body(req)));
  if(req.method==='POST'&&pathname==='/api/vision') return send(res,200,await describePhoto(await body(req)));
  if(req.method==='POST'&&pathname==='/api/compare') {const b=await body(req);if(typeof b?.text!=='string'&&typeof b?.scene!=='string')return send(res,400,{error:'Add sign text or a photo first.'});return send(res,200,await plainAssistant({signText:String(b.text||'').slice(0,6000),scene:String(b.scene||'').slice(0,2000)}));}
  if(req.method==='POST'&&pathname==='/api/interpret') return send(res,200,await interpretRoute(await body(req)));
  if(req.method==='POST'&&pathname.startsWith('/api/task/')) {const task=pathname.split('/').at(-1);if(!['ocr','asr','translation','tts'].includes(task)) return send(res,404,{error:'Unknown task'});const vars=await body(req);if(task==='ocr')return send(res,200,await recognizeSign(vars));if(task==='tts')return send(res,200,await synthesizeSpeech(vars));if(task==='translation'){if(typeof vars.text!=='string'||vars.text.length>6000)return send(res,400,{error:'Translation text must be at most 6000 characters.'});return send(res,200,{value:await translateText(vars.text,vars.source||'en',vars.target||vars.language||'en'),task,provider:'AnuvaadHub / Bhashini'});}return send(res,200,await runTask(task,vars));}
  if(req.method!=='GET') return send(res,405,{error:'Method not allowed'});
  let decoded;try{decoded=decodeURIComponent(pathname==='/'?'/index.html':pathname);}catch{return send(res,400,{error:'Malformed URL.'});}
  const file=path.resolve(root,'.'+decoded);
  if(!file.startsWith(root+path.sep)) return send(res,403,{error:'Forbidden'});
  const bytes=await readFile(file);const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png','.ico':'image/x-icon'};
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(bytes);
}catch(e){send(res,e.status||(e.code==='ENOENT'||e.code==='EISDIR'?404:500),errorPayload(e));}});
if(process.argv[1]===fileURLToPath(import.meta.url)) server.listen(Number(process.env.PORT)||3000,process.env.HOST||'127.0.0.1',()=>console.log(`RoadSaathi is ready at http://${process.env.HOST||'127.0.0.1'}:${Number(process.env.PORT)||3000}`));
