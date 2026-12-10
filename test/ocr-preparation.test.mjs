import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePixels} from '../public/ocr-preparation.js';
test('light letters on a dark field become dark letters on white',()=>{const data=new Uint8ClampedArray(10*10*4);for(let i=0;i<100;i++){data.set([30,90,65,255],i*4);}data.set([245,245,210,255],44*4);const r=normalizePixels(data,10,10);assert.equal(r.inverted,true);assert.equal(data[44*4],0);assert.equal(data[45*4],255);});
test('dark text on white remains dark and transparency becomes white',()=>{const data=new Uint8ClampedArray(10*10*4);for(let i=0;i<100;i++)data.set([255,255,255,255],i*4);data.set([0,0,0,255],44*4);data.set([0,0,0,0],45*4);const r=normalizePixels(data,10,10);assert.equal(r.inverted,false);assert.equal(data[44*4],0);assert.equal(data[45*4],255);});
test('photo quality flags blur, darkness and tiny images but passes sharp text',async()=>{
  const {photoQuality}=await import('../public/ocr-preparation.js');
  const w=64,h=64,sharp=new Uint8Array(w*h).fill(240);for(let y=20;y<44;y++)for(let x=0;x<w;x+=4){sharp[y*w+x]=10;sharp[y*w+x+1]=10;}
  assert.equal(photoQuality(sharp,w,h,{originalWidth:1000,originalHeight:800}).issue,null);
  const flat=new Uint8Array(w*h).fill(128);assert.equal(photoQuality(flat,w,h,{originalWidth:1000,originalHeight:800}).issue,'blurry');
  assert.equal(photoQuality(new Uint8Array(w*h).fill(20),w,h,{originalWidth:1000,originalHeight:800}).issue,'dark');
  assert.equal(photoQuality(sharp,w,h,{originalWidth:200,originalHeight:150}).issue,'small');
});
test('guided camera cues: dark, moving, nothing in the centre, then ready',async()=>{
  const {frameGuidance}=await import('../public/ocr-preparation.js');
  const w=40,h=40;const text=()=>{const g=new Uint8Array(w*h).fill(235);for(let y=12;y<28;y++)for(let x=8;x<32;x+=3)g[y*w+x]=15;return g;};
  assert.equal(frameGuidance(new Uint8Array(w*h).fill(10),w,h).cue,'dark');
  assert.equal(frameGuidance(new Uint8Array(w*h).fill(140),w,h).cue,'point');
  const frame=text();assert.equal(frameGuidance(frame,w,h,frame).cue,'ok');
  const shifted=new Uint8Array(w*h).fill(30);assert.equal(frameGuidance(frame,w,h,shifted).cue,'steady');
});
