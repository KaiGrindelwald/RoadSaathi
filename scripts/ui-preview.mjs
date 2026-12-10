// Local-only, deterministic UI fixtures. Never contacts a model or reads provider credentials.
// This is a visual/interaction test harness, not the application's production backend.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {explainSign,samples} from '../lib/signs.mjs';
const root=path.resolve('public');
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');let body={};if(req.method==='POST'){let text='';for await(const part of req)text+=part;body=JSON.parse(text);}
 const json=data=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
 const scenario=new URL(req.headers.referer||'http://localhost').searchParams.get('scenario');
 if(url.pathname==='/api/status')return json({tasks:{ocr:true,asr:false,translation:false,tts:false},localOcr:false,vision:{configured:scenario==='conflict'},languages:['en','hi','te'],mode:'UI fixture'});
 if(url.pathname==='/api/samples')return json(samples);
 if(url.pathname==='/api/budget')return json({models:[],limitPerModelPerHour:40});
 if(url.pathname==='/api/explain')return json({...explainSign(body),engine:'UI test fixture — rule baseline',translation:'No live model call'});
 if(url.pathname==='/api/task/ocr')return json({value:scenario==='partial'?'I':'EXIT →',confidence:scenario==='partial'?10:90,provider:'UI test fixture — fixed reading, not OCR',diagnostic:{requestAttempted:false,providerResponded:false,stage:'ui_fixture'}});
 if(url.pathname==='/api/vision')return json({readable:true,text:'EXIT ←',symbols:['arrow points left'],summary:'Exit. Arrow points left.',summaryEnglish:'Exit. Arrow points left.',language:'en',scene:'Exit arrow left',engine:'UI fixture — deliberately conflicting, not vision'});
 if(url.pathname==='/api/interpret'){res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'UI fixture: translation is not connected. No provider call was made.'}));}
 if(url.pathname==='/api/ask'){
   if(String(body.question).includes('[fail]')){res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'UI fixture: backend unavailable. Keep your question and retry.'}));}
   if(String(body.question).includes('[slow]'))return setTimeout(()=>json({answer:'Delayed UI test fixture response',language:'en',steps:[]}),12000);
   return json({answer:'UI test fixture: ask a member of staff to confirm the sign.',language:body.answerLanguage||body.language,steps:[],engine:'UI test fixture'});
 }
 if(url.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'UI preview: this service is not connected. No provider call was made.'}));}
 const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 const bytes=await readFile(file);res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png'}[path.extname(file)]||'application/octet-stream','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; object-src 'none'"});res.end(bytes);
 }catch(error){res.writeHead(404);res.end('Not found');}
});
server.listen(3001,'127.0.0.1',()=>console.log('UI fixture preview: http://127.0.0.1:3001 — zero live model calls'));
