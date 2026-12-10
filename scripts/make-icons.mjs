// Generates PWA icons with a dependency-free PNG encoder: node scripts/make-icons.mjs
import {deflateSync} from 'node:zlib';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const out=path.resolve(fileURLToPath(new URL('../public/icons/',import.meta.url)));
const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const crc32=buf=>{let c=0xffffffff;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
const chunk=(type,data)=>{const t=Buffer.from(type,'ascii');const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc]);};
function png(size,rgba){const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;const raw=Buffer.alloc((size*4+1)*size);for(let y=0;y<size;y++){raw[y*(size*4+1)]=0;rgba.copy(raw,y*(size*4+1)+1,y*size*4,(y+1)*size*4);}
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
const distSeg=(px,py,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay;const t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(px-ax-t*dx,py-ay-t*dy);};
// Up-right arrow in unit coordinates, scaled about the centre.
const arrow=[[.30,.70,.69,.31],[.31,.31,.69,.31],[.69,.31,.69,.69]];
const inArrow=(u,v,scale,half)=>{const x=(u-.5)/scale+.5,y=(v-.5)/scale+.5;return arrow.some(([a,b,c,d])=>distSeg(x,y,a,b,c,d)<=half);};
const inRounded=(u,v,r)=>{const cx=Math.min(Math.max(u,r),1-r),cy=Math.min(Math.max(v,r),1-r);return Math.hypot(u-cx,v-cy)<=r;};
function render(size,{maskable}){const buf=Buffer.alloc(size*size*4);const SS=3;const bg=[0x14,0x3d,0x32];const scale=maskable?1:1.3;const half=.048;const radius=.2;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){let cov=0,mark=0;for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){const u=(x+(i+.5)/SS)/size,v=(y+(j+.5)/SS)/size;if(maskable||inRounded(u,v,radius)){cov++;if(inArrow(u,v,scale,half))mark++;}}
    const o=(y*size+x)*4;const n=SS*SS;if(!cov)continue;const m=mark/cov;buf[o]=Math.round(bg[0]*(1-m)+255*m);buf[o+1]=Math.round(bg[1]*(1-m)+255*m);buf[o+2]=Math.round(bg[2]*(1-m)+255*m);buf[o+3]=Math.round(255*cov/n);}
  return png(size,buf);}
mkdirSync(out,{recursive:true});
for(const [name,size,maskable] of [['icon-192.png',192,false],['icon-512.png',512,false],['maskable-512.png',512,true]]){const data=render(size,{maskable});writeFileSync(path.join(out,name),data);console.log(name,data.length,'bytes');}
