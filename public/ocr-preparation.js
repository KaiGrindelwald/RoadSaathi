export function normalizePixels(data,width,height){
  const histogram=new Uint32Array(256);const gray=new Uint8Array(width*height);
  for(let i=0;i<gray.length;i++){const a=data[i*4+3]/255;gray[i]=Math.round((0.2126*data[i*4]+0.7152*data[i*4+1]+0.0722*data[i*4+2])*a+255*(1-a));histogram[gray[i]]++;}
  let sum=0;for(let i=0;i<256;i++)sum+=i*histogram[i];let weight=0,partial=0,best=-1,threshold=127;
  for(let t=0;t<255;t++){weight+=histogram[t];partial+=t*histogram[t];if(!weight||weight===gray.length)continue;const other=gray.length-weight;const score=weight*other*(partial/weight-(sum-partial)/other)**2;if(score>best){best=score;threshold=t;}}
  let dark=0,total=0;for(let y=Math.floor(height*.15);y<height*.85;y++)for(let x=Math.floor(width*.15);x<width*.85;x++){total++;if(gray[y*width+x]<=threshold)dark++;}
  const inverted=dark>total/2;
  for(let i=0;i<gray.length;i++){const black=inverted?gray[i]>threshold:gray[i]<=threshold;const value=black?0:255;data[i*4]=data[i*4+1]=data[i*4+2]=value;data[i*4+3]=255;}
  return {inverted,threshold};
}
// Image.decode() can stall while the page is hidden (a backgrounded tab); createImageBitmap does not.
async function decode(base64){
  const type=base64.startsWith('/9j/')?'image/jpeg':'image/png';
  if(typeof createImageBitmap==='function')return createImageBitmap(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type}));
  const image=new Image();image.src=`data:${type};base64,${base64}`;await image.decode();return image;
}
export async function prepareForOcr(base64){
  const image=await decode(base64);
  const scale=Math.min(2,1600/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);normalizePixels(pixels.data,canvas.width,canvas.height);ctx.putImageData(pixels,0,0);
  // White padding gives the page OCR a clear margin, even after inversion.
  const padded=document.createElement('canvas');padded.width=canvas.width+60;padded.height=canvas.height+60;const out=padded.getContext('2d');out.fillStyle='#fff';out.fillRect(0,0,padded.width,padded.height);out.drawImage(canvas,30,30);return padded.toDataURL('image/png').split(',')[1];
}
// Photo quality for blind-first capture: blur (variance of the Laplacian), exposure and size, on a small grey copy.
export const QUALITY_LIMITS=Object.freeze({BLUR_VARIANCE:25,DARK_MEAN:45,BRIGHT_MEAN:235,BRIGHT_VARIANCE:150,MIN_SIDE:240});
export function photoQuality(gray,width,height,{originalWidth=width,originalHeight=height}={}){
  let sum=0;for(let i=0;i<gray.length;i++)sum+=gray[i];const mean=sum/gray.length;
  let total=0,square=0,n=0;
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*width+x;const lap=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-width]-gray[i+width];total+=lap;square+=lap*lap;n++;}
  const variance=n?square/n-(total/n)**2:0;const L=QUALITY_LIMITS;
  const issue=Math.min(originalWidth,originalHeight)<L.MIN_SIDE?'small':mean<L.DARK_MEAN?'dark':mean>L.BRIGHT_MEAN&&variance<L.BRIGHT_VARIANCE?'bright':variance<L.BLUR_VARIANCE?'blurry':null;
  return {issue,mean:Math.round(mean),variance:Math.round(variance)};
}
export async function assessPhoto(base64){
  const image=await decode(base64);const scale=Math.min(1,512/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(3,Math.round(image.width*scale));canvas.height=Math.max(3,Math.round(image.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);const gray=new Uint8Array(canvas.width*canvas.height);
  for(let i=0;i<gray.length;i++)gray[i]=Math.round(0.2126*data[i*4]+0.7152*data[i*4+1]+0.0722*data[i*4+2]);
  return photoQuality(gray,canvas.width,canvas.height,{originalWidth:image.width,originalHeight:image.height});
}
// Vision models need colour but not full resolution; a 1280px JPEG keeps uploads small and fast.
export async function shrinkForVision(base64,max=1280){
  const image=await decode(base64);const scale=Math.min(1,max/Math.max(image.width,image.height));
  if(scale===1&&base64.length<1.5*1024*1024)return base64;
  const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',0.85).split(',')[1];
}
// Live framing cue for the guided camera, from a small grey frame and the previous one.
// Order matters: light first, then motion, then whether anything sign-like is in the centre, then focus.
export const FRAME_LIMITS=Object.freeze({DARK_MEAN:45,BRIGHT_MEAN:235,MOTION:14,EDGE_STRENGTH:40,CENTRE_EDGES:0.02,SHARP_VARIANCE:40});
export function frameGuidance(gray,width,height,previous=null){
  const L=FRAME_LIMITS;let sum=0;for(let i=0;i<gray.length;i++)sum+=gray[i];const mean=sum/gray.length;
  let motion=0;if(previous&&previous.length===gray.length){let diff=0;for(let i=0;i<gray.length;i++)diff+=Math.abs(gray[i]-previous[i]);motion=diff/gray.length;}
  let total=0,square=0,n=0,edges=0,centre=0;
  const x0=Math.floor(width*.2),x1=Math.ceil(width*.8),y0=Math.floor(height*.2),y1=Math.ceil(height*.8);
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const i=y*width+x;const lap=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-width]-gray[i+width];total+=lap;square+=lap*lap;n++;
    if(x>=x0&&x<x1&&y>=y0&&y<y1){centre++;if(Math.abs(lap)>L.EDGE_STRENGTH)edges++;}
  }
  const variance=n?square/n-(total/n)**2:0,edgeShare=centre?edges/centre:0;
  const cue=mean<L.DARK_MEAN?'dark':mean>L.BRIGHT_MEAN&&variance<150?'bright':motion>L.MOTION?'steady':edgeShare<L.CENTRE_EDGES?'point':variance<L.SHARP_VARIANCE?'steady':'ok';
  return {cue,mean:Math.round(mean),motion:Math.round(motion),edgeShare:Math.round(edgeShare*1000)/1000,variance:Math.round(variance)};
}
