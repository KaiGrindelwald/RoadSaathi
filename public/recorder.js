let activeCancel=null;
let requestEpoch=0;
if(typeof document!=='undefined')document.addEventListener('roadsaathi:interrupt',()=>{requestEpoch++;activeCancel?.();});
export const isRecording=()=>Boolean(activeCancel);
export function cancelActiveRecording(){activeCancel?.();}
export async function startRecorder() {
  if(activeCancel)throw new Error('A recording is already active. Stop or cancel it first.');
  const ticket=requestEpoch;
  document.dispatchEvent(new Event('roadsaathi:recording-start'));
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(document.hidden||ticket!==requestEpoch){stream.getTracks().forEach(track=>track.stop());throw new Error('Recording was interrupted while requesting permission. Return to the app and try again.');}
  let context;try{context=new AudioContext();await context.resume();}catch(error){stream.getTracks().forEach(track=>track.stop());throw error;}
  if(ticket!==requestEpoch){stream.getTracks().forEach(track=>track.stop());await context.close();throw new Error('Recording cancelled. Type or record again.');}
  const source=context.createMediaStreamSource(stream);
  const processor=context.createScriptProcessor(4096,1,1);
  const silence=context.createGain();silence.gain.value=0;
  const chunks=[];processor.onaudioprocess=e=>chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  source.connect(processor);processor.connect(silence);silence.connect(context.destination);
  const timer=setTimeout(()=>stop(),20000);let stopped=false;
  function stop(){if(stopped)return;stopped=true;clearTimeout(timer);processor.disconnect();source.disconnect();silence.disconnect();stream.getTracks().forEach(t=>t.stop());}
  let cancelled=false;
  const cancel=()=>{cancelled=true;stop();chunks.length=0;activeCancel=null;if(context.state!=='closed')context.close().catch(()=>{});};
  activeCancel=cancel;
  const finish=async()=>{stop();activeCancel=null;if(cancelled)throw new Error('Recording interrupted. No speech recognition request was sent. Record again or type instead.');const rate=context.sampleRate;if(context.state!=='closed')await context.close();const input=new Float32Array(chunks.reduce((n,c)=>n+c.length,0));let offset=0;for(const c of chunks){input.set(c,offset);offset+=c.length;}const outputRate=16000;const count=Math.min(20*outputRate,Math.floor(input.length*outputRate/rate));if(!count)throw new Error('No audio captured. Please retry.');const bytes=new ArrayBuffer(44+count*2);const view=new DataView(bytes);const ascii=(offset,s)=>[...s].forEach((ch,i)=>view.setUint8(offset+i,ch.charCodeAt(0)));ascii(0,'RIFF');view.setUint32(4,36+count*2,true);ascii(8,'WAVE');ascii(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,outputRate,true);view.setUint32(28,outputRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);ascii(36,'data');view.setUint32(40,count*2,true);for(let i=0;i<count;i++){const pos=i*rate/outputRate;const low=Math.floor(pos);const sample=input[low]*(1-(pos-low))+(input[Math.min(low+1,input.length-1)]||0)*(pos-low);view.setInt16(44+i*2,Math.max(-1,Math.min(1,sample))*32767,true);}let binary='';const u8=new Uint8Array(bytes);for(let i=0;i<u8.length;i+=8192)binary+=String.fromCharCode(...u8.subarray(i,i+8192));chunks.length=0;return btoa(binary);};
  finish.cancel=cancel;
  return finish;
}
if(typeof document!=='undefined'){
  document.addEventListener('roadsaathi:interrupt',cancelActiveRecording);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelActiveRecording();});
}
