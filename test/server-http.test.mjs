import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {Readable} from 'node:stream';
import {server,body} from '../server.mjs';

function listen(){return new Promise(r=>{const s=server.listen(0,'127.0.0.1',()=>r(s.address().port));});}
function request(port,{method='GET',path='/',chunks=[]}={}){
  return new Promise((resolve,reject)=>{
    const req=http.request({host:'127.0.0.1',port,method,path,headers:{'Content-Type':'application/json'}},res=>{let d='';res.setEncoding('utf8');res.on('data',c=>d+=c);res.on('end',()=>resolve({status:res.statusCode,body:d}));});
    req.on('error',reject);
    (async()=>{for(const c of chunks){req.write(c);await new Promise(r=>setTimeout(r,15));}req.end();})();
  });
}

test('request bodies split inside a multi-byte character decode correctly', async ()=>{
  const text='प्लेटफ़ॉर्म 2 / ప్లాట్‌ఫారం';
  const payload=Buffer.from(JSON.stringify({text}));
  const cut=payload.indexOf(Buffer.from('प'))+1; // inside the 3-byte sequence
  const parsed=await body(Readable.from([payload.subarray(0,cut),payload.subarray(cut)]));
  assert.equal(parsed.text,text);
});

test('oversized bodies are rejected with 413', async ()=>{
  const big=Buffer.alloc(1024*1024,0x20);
  await assert.rejects(body(Readable.from(Array(11).fill(big))),e=>e.status===413);
});

test('malformed percent-encoding is a 400, a directory is a 404', async t=>{
  const port=await listen();t.after(()=>server.close());
  assert.equal((await request(port,{path:'/%E0%A4'})).status,400);
  assert.equal((await request(port,{path:'/icons/'})).status,404);
});
