// Guided camera for blind and low-vision users: a live viewfinder that speaks framing cues
// (too dark, hold steady, point at the sign) and takes the photo by itself once the frame is good.
import {$,api,notify,language,state,usePhoto} from './app.js';
import {frameGuidance} from './ocr-preparation.js';
import {locale} from './languages.js';
import {deviceSpeak,stopDeviceSpeech} from './device-speech.js';

const T={
en:{open:'◎ Guided camera (speaks framing tips)',title:'Guided camera',dark:'Too dark. Move to more light.',bright:'Too much glare. Tilt the phone a little.',steady:'Hold the phone steady.',point:'Point the camera at the sign.',ok:'Good. Hold still.',captured:'Photo taken.',capture:'Take photo now',close:'Close camera',noCamera:'Camera unavailable: ',start:'Camera on. Point it at the sign and hold still. The photo is taken automatically.'},
hi:{open:'◎ निर्देश वाला कैमरा (बोलकर बताता है)',title:'निर्देश वाला कैमरा',dark:'बहुत अंधेरा है। रोशनी की ओर जाएँ।',bright:'बहुत चमक है। फोन थोड़ा तिरछा करें।',steady:'फोन स्थिर रखें।',point:'कैमरा संकेत की ओर करें।',ok:'ठीक है। स्थिर रहें।',captured:'फोटो ले ली गई।',capture:'अभी फोटो लें',close:'कैमरा बंद करें',noCamera:'कैमरा उपलब्ध नहीं: ',start:'कैमरा चालू है। इसे संकेत की ओर करके स्थिर रखें। फोटो अपने आप ली जाएगी।'},
te:{open:'◎ సూచనలతో కెమెరా (మాటల్లో చెబుతుంది)',title:'సూచనలతో కెమెరా',dark:'చాలా చీకటిగా ఉంది. వెలుతురు వైపు వెళ్లండి.',bright:'మెరుపు ఎక్కువగా ఉంది. ఫోన్‌ను కొద్దిగా వంచండి.',steady:'ఫోన్‌ను స్థిరంగా పట్టుకోండి.',point:'కెమెరాను సూచిక వైపు చూపండి.',ok:'బాగుంది. కదలకండి.',captured:'ఫోటో తీశాం.',capture:'ఇప్పుడే ఫోటో తీయండి',close:'కెమెరా మూసివేయండి',noCamera:'కెమెరా అందుబాటులో లేదు: ',start:'కెమెరా ఆన్ అయింది. సూచిక వైపు చూపి కదలకుండా ఉంచండి. ఫోటో దానంతట అదే తీయబడుతుంది.'}
};
const t=key=>(T[language()]||T.en)[key];
const CUES=['dark','bright','steady','point','ok'];
const GOOD_FRAMES=3,TICK_MS=450,REPEAT_MS=3500;

const open=Object.assign(document.createElement('button'),{type:'button',id:'guidedCamera',className:'guided-open'});
$('photo').closest('label').after(open);
const dialog=document.createElement('dialog');dialog.id='viewfinder';dialog.className='viewfinder';dialog.setAttribute('aria-labelledby','vfTitle');
dialog.innerHTML='<h2 id="vfTitle"></h2><video id="vfVideo" playsinline muted aria-hidden="true"></video><p id="vfCue" class="vf-cue" role="status" aria-live="assertive"></p><div class="row"><button type="button" id="vfCapture" class="primary"></button><button type="button" id="vfClose"></button></div>';
document.body.append(dialog);
const video=$('vfVideo'),cueText=$('vfCue');
const localize=()=>{open.textContent=t('open');$('vfTitle').textContent=t('title');$('vfCapture').textContent=t('capture');$('vfClose').textContent=t('close');};

// Cue audio: Bhashini voices fetched once per language, browser speech otherwise. Short, so they are pre-fetched.
const voices={};
async function prepareVoices(lang){
  if(voices[lang]||!state.tasks.tts)return;voices[lang]={};
  await Promise.all(CUES.map(async cue=>{try{const {clips}=await api('/api/task/tts',{text:(T[lang]||T.en)[cue],language:lang});if(clips?.[0]?.value)voices[lang][cue]=`data:audio/wav;base64,${clips[0].value}`;}catch{}}));
}
let player=null;
async function say(cue,text){
  if(!$('readAloud').checked)return;
  const lang=language(),clip=voices[lang]?.[cue];
  if(clip){player?.pause();player=new Audio(clip);player.playbackRate=Number($('speed').value);player.play().catch(()=>{});return;}
  try{if(await deviceSpeak(text,lang,Number($('speed').value)))return;}catch{}
  if('speechSynthesis' in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=locale(lang);u.rate=Number($('speed').value);speechSynthesis.speak(u);}
}

let stream=null,timer=null,previous=null,good=0,lastCue='',lastSpoken=0,busy=false;
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
function tick(){
  if(!video.videoWidth||busy)return;
  const scale=160/Math.max(video.videoWidth,video.videoHeight);canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
  ctx.drawImage(video,0,0,canvas.width,canvas.height);const {data}=ctx.getImageData(0,0,canvas.width,canvas.height);
  const gray=new Uint8Array(canvas.width*canvas.height);for(let i=0;i<gray.length;i++)gray[i]=Math.round(0.2126*data[i*4]+0.7152*data[i*4+1]+0.0722*data[i*4+2]);
  const {cue}=frameGuidance(gray,canvas.width,canvas.height,previous);previous=gray;
  good=cue==='ok'?good+1:0;
  if(good>=GOOD_FRAMES){capture();return;}
  const now=Date.now();
  if(cue!==lastCue||now-lastSpoken>REPEAT_MS){cueText.textContent=t(cue);if(cue!=='ok'||lastCue!=='ok')say(cue,t(cue));lastCue=cue;lastSpoken=now;}
}
async function capture(){
  if(busy||!video.videoWidth)return;busy=true;clearInterval(timer);
  // Full-resolution frame, capped so the JPEG stays well under the 5 MB upload limit.
  const scale=Math.min(1,2000/Math.max(video.videoWidth,video.videoHeight));const full=document.createElement('canvas');
  full.width=Math.round(video.videoWidth*scale);full.height=Math.round(video.videoHeight*scale);full.getContext('2d').drawImage(video,0,0,full.width,full.height);
  const blob=await new Promise(resolve=>full.toBlob(resolve,'image/jpeg',0.9));
  navigator.vibrate?.([80,40,80]);say('captured',t('captured'));cueText.textContent=t('captured');
  stop();dialog.close();
  if(blob)await usePhoto(new File([blob],'camera.jpg',{type:'image/jpeg'}),{guided:true});
}
function stop(){clearInterval(timer);timer=null;stream?.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;player?.pause();stopDeviceSpeech();window.speechSynthesis?.cancel();}
open.onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia){notify(t('noCamera')+'getUserMedia');return;}
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});}
  catch(e){notify(t('noCamera')+e.message);return;}
  previous=null;good=0;lastCue='';busy=false;video.srcObject=stream;await video.play().catch(()=>{});
  dialog.showModal();$('vfCapture').focus();cueText.textContent=t('start');say('start',t('start'));lastSpoken=Date.now();
  // Framing cues use device/browser speech when opted in; do not pre-spend five cloud calls.
  timer=setInterval(tick,TICK_MS);
};
$('vfCapture').onclick=capture;
$('vfClose').onclick=()=>{stop();dialog.close();};
dialog.addEventListener('close',()=>{stop();($('captureScreen').hidden?$('openCamera'):open).focus();});
document.addEventListener('roadsaathi:interrupt',()=>{stop();if(dialog.open)dialog.close();});
document.addEventListener('roadsaathi:recording-start',()=>{stop();if(dialog.open)dialog.close();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if(dialog.open)dialog.close();}});
$('language').addEventListener('change',localize);
localize();
