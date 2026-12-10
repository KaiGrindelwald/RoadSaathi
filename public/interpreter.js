// Owned by workstream B. "Talk with someone nearby": ASR -> MT (pivot via English) -> TTS, two parties.
import {$,api,notify,speak,language,state} from './app.js';
import {taskTicket,isCurrentTask,cancelRequests} from './api-client.js';
import {journeyText} from './journey-copy.js';
import {startRecorder,isRecording} from './recorder.js';
import {deviceSpeak,stopDeviceSpeech} from './device-speech.js';
import {LANGUAGES as REGISTRY,locale} from './languages.js';
import {showMessage,showScreen} from './shell.js';
import {uiText} from './ui-copy.js';
const NAMES=Object.fromEntries(Object.entries(REGISTRY).map(([code,l])=>[code,l.native]));
const LOCALES=new Proxy({},{get:(_,code)=>locale(String(code))});
const BROWSER_SPEECH='Browser speech fallback — not a Bhashini exchange';
const T={
en:{title:'Talk with someone nearby',hint:'Speak or type. The other person sees and hears it in their language.',you:'You',them:'Them',theirLanguage:'Their language',speak:'● Speak',finish:'■ Finish',typeInstead:'Type instead',typeThem:'They can type here',send:'Send',show:'Show them ⤢',listen:'▷ Listen',stop:'■ Stop',swap:'⇄ Swap',close:'Close',quick:'Quick phrases',transcript:'Conversation',empty:'Your conversation will appear here, with both languages as captions.',displayEmpty:'Translations appear here in large text.',forThem:'For them',forYou:'For you',translating:'Translating…',recording:'Recording · maximum 20 seconds',transcribing:'Transcribing…',listening:'Listening — browser fallback',untranslated:'Live translation not connected — showing your words untranslated',failed:'Translation failed — showing the original words',fill:'Replace … with your destination first.'},
hi:{title:'पास वाले व्यक्ति से बात करें',hint:'बोलें या लिखें। सामने वाला व्यक्ति इसे अपनी भाषा में देखेगा और सुनेगा।',you:'आप',them:'सामने वाले',theirLanguage:'उनकी भाषा',speak:'● बोलें',finish:'■ समाप्त करें',typeInstead:'लिखकर बताएँ',typeThem:'वे यहाँ लिख सकते हैं',send:'भेजें',show:'उन्हें दिखाएँ ⤢',listen:'▷ सुनें',stop:'■ रोकें',swap:'⇄ भाषाएँ बदलें',close:'बंद करें',quick:'तैयार वाक्य',transcript:'बातचीत',empty:'आपकी बातचीत दोनों भाषाओं में यहाँ दिखेगी।',displayEmpty:'अनुवाद यहाँ बड़े अक्षरों में दिखेगा।',forThem:'उनके लिए',forYou:'आपके लिए',translating:'अनुवाद हो रहा है…',recording:'रिकॉर्डिंग · अधिकतम 20 सेकंड',transcribing:'शब्द लिखे जा रहे हैं…',listening:'सुन रहे हैं — ब्राउज़र विकल्प',untranslated:'लाइव अनुवाद जुड़ा नहीं है — आपके शब्द बिना अनुवाद दिखाए जा रहे हैं',failed:'अनुवाद विफल — मूल शब्द दिखाए जा रहे हैं',fill:'पहले … की जगह अपनी मंज़िल लिखें।'},
te:{title:'దగ్గరలో ఉన్నవారితో మాట్లాడండి',hint:'మాట్లాడండి లేదా టైప్ చేయండి. ఎదుటివారు తమ భాషలో చూస్తారు, వింటారు.',you:'మీరు',them:'ఎదుటివారు',theirLanguage:'వారి భాష',speak:'● మాట్లాడండి',finish:'■ ముగించండి',typeInstead:'టైప్ చేయండి',typeThem:'వారు ఇక్కడ టైప్ చేయవచ్చు',send:'పంపండి',show:'వారికి చూపించండి ⤢',listen:'▷ వినండి',stop:'■ ఆపండి',swap:'⇄ భాషలు మార్చండి',close:'మూసివేయండి',quick:'సిద్ధ వాక్యాలు',transcript:'సంభాషణ',empty:'మీ సంభాషణ రెండు భాషల్లో ఇక్కడ కనిపిస్తుంది.',displayEmpty:'అనువాదం ఇక్కడ పెద్ద అక్షరాల్లో కనిపిస్తుంది.',forThem:'వారి కోసం',forYou:'మీ కోసం',translating:'అనువదిస్తోంది…',recording:'రికార్డింగ్ · గరిష్టంగా 20 సెకన్లు',transcribing:'పాఠ్యంగా మారుస్తోంది…',listening:'వింటోంది — బ్రౌజర్ ప్రత్యామ్నాయం',untranslated:'లైవ్ అనువాదం కనెక్ట్ కాలేదు — మీ పదాలు అనువాదం లేకుండా చూపిస్తున్నాం',failed:'అనువాదం విఫలమైంది — అసలు పదాలు చూపిస్తున్నాం',fill:'ముందుగా … స్థానంలో మీ గమ్యం రాయండి.'}
};
// Quick phrases exist for the core languages; other languages start from the English ones.
const PHRASES={en:['Does this bus go to …?','Please help me read this sign.','Where is the accessible entrance?'],hi:['क्या यह बस … जाती है?','कृपया यह संकेत पढ़ने में मेरी मदद करें।','सुलभ प्रवेश द्वार कहाँ है?'],te:['ఈ బస్సు … వెళ్తుందా?','దయచేసి ఈ సూచిక చదవడంలో సహాయం చేయండి.','అందరికీ అందుబాటులో ఉన్న ప్రవేశం ఎక్కడ ఉంది?']};
const root=$('interpreter-root');
root.innerHTML=`<div class="section-number">04 / TALK</div><h2 id="interpreter-title" data-t="title"></h2><p class="interpreter-hint" data-t="hint"></p>
<div class="interpreter-sides">
<div class="interpreter-side" data-side="you"><h3><span data-t="you"></span> · <span id="interpYouLang"></span></h3>
<div class="interpreter-row"><button type="button" class="interpreter-mic" id="interpYouMic" data-t="speak"></button><span class="interpreter-status" id="interpYouStatus" role="status"></span></div>
<label for="interpYouText" data-t="typeInstead"></label><textarea id="interpYouText" rows="2" maxlength="1000"></textarea>
<div class="interpreter-row"><button type="button" class="primary interpreter-send" id="interpYouSend" data-t="send"></button></div>
<div class="interpreter-quick" role="group" aria-labelledby="interpQuickLabel"><span id="interpQuickLabel" data-t="quick"></span><div id="interpPhrases"></div></div></div>
<div class="interpreter-swap-wrap"><button type="button" id="interpSwap" class="interpreter-swap" data-t="swap"></button></div>
<div class="interpreter-side" data-side="them"><h3 data-t="them"></h3>
<label for="interpThemLang" data-t="theirLanguage"></label><select id="interpThemLang"></select>
<div class="interpreter-row"><button type="button" class="interpreter-mic" id="interpThemMic" data-t="speak"></button><span class="interpreter-status" id="interpThemStatus" role="status"></span></div>
<label for="interpThemText" data-t="typeThem"></label><textarea id="interpThemText" rows="2" maxlength="1000"></textarea>
<div class="interpreter-row"><button type="button" class="primary interpreter-send" id="interpThemSend" data-t="send"></button></div></div>
</div>
<div class="interpreter-show"><p class="interpreter-display-label" id="interpDisplayLabel"></p><div class="interpreter-display" id="interpDisplay"></div><p class="interpreter-fallback" id="interpFallback" hidden></p>
<div class="interpreter-row"><button type="button" id="interpFull" data-t="show"></button><button type="button" id="interpListen" data-t="listen"></button><button type="button" id="interpStop" data-t="stop" data-keep="1"></button></div></div>
<h3 class="interpreter-transcript-title" id="interpTranscriptTitle" data-t="transcript"></h3><p class="interpreter-empty" id="interpEmpty" data-t="empty"></p>
<ol class="interpreter-transcript" id="interpTranscript" aria-labelledby="interpTranscriptTitle" aria-live="polite" aria-relevant="additions"></ol>
<audio id="interpAudio" hidden></audio>
<dialog class="interpreter-dialog" id="interpDialog" aria-labelledby="interpDialogText"><p class="interpreter-dialog-text" id="interpDialogText"></p><button type="button" id="interpClose" data-t="close"></button></dialog>`;
root.hidden=false;
const audio=$('interpAudio');
const ui=()=>T[language()]||T.en;
let youLang=language(),themLang='',busy=false,recording=null,recognition=null,generation=0,lastTurn=null;
const input={you:'typed',them:'typed'};
const side=s=>({mic:$(s==='you'?'interpYouMic':'interpThemMic'),text:$(s==='you'?'interpYouText':'interpThemText'),send:$(s==='you'?'interpYouSend':'interpThemSend'),status:$(s==='you'?'interpYouStatus':'interpThemStatus')});
const langOf=s=>s==='you'?youLang:themLang;
function renderLanguages(){
  if(!themLang||themLang===youLang||!state.languages.includes(themLang))themLang=state.languages.find(l=>l!==youLang);
  $('interpYouLang').textContent=NAMES[youLang];$('interpYouText').lang=youLang;$('interpThemText').lang=themLang;
  $('interpThemLang').replaceChildren(...state.languages.filter(l=>l!==youLang).map(l=>{const o=document.createElement('option');o.value=l;o.textContent=NAMES[l];o.lang=l;return o;}));
  $('interpThemLang').value=themLang;
  $('interpPhrases').replaceChildren(...(PHRASES[youLang]||PHRASES.en).map(text=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.lang=youLang;b.onclick=()=>prefill(text.includes('…')&&$('destination').value.trim()?text.replace('…',$('destination').value.trim()):text);return b;}));
}
function localize(){
  const t=ui();root.querySelectorAll('[data-t]').forEach(el=>{el.textContent=t[el.dataset.t];});
  if(recording)side(recording.side).mic.textContent=t.finish;
  if(!lastTurn){$('interpDisplay').textContent=t.displayEmpty;$('interpDisplayLabel').textContent=t.forThem;}
  else $('interpDisplayLabel').textContent=`${lastTurn.side==='you'?t.forThem:t.forYou} · ${NAMES[lastTurn.speakLang]}`;
}
function prefill(text){
  if(currentSpeaker!=='you')setSpeaker('you');
  const box=$('interpYouText');input.you='typed';box.value=text;box.focus();
  const gap=text.indexOf('…');if(gap>=0)box.setSelectionRange(gap,gap+1);else box.setSelectionRange(text.length,text.length);
}
function setBusy(on){busy=on;root.querySelectorAll('button,select,textarea').forEach(el=>{if(!el.dataset.keep)el.disabled=on;});}
function lockForRecording(active){root.querySelectorAll('button,select,textarea').forEach(el=>{if(!el.dataset.keep)el.disabled=Boolean(active)&&el!==active;});}
async function interpret(data){
  return api('/api/interpret',data);
}
function evidence(turn){
  const live=[],notes=[],source=turn.input==='asr'?'':turn.input==='browser'?'Browser speech recognition — not Bhashini':'Typed';
  if(turn.input==='asr')live.push(`ASR ${turn.from}`);
  for(const s of turn.steps||[]){const name=s.step==='tts'?`TTS ${s.language}`:`MT ${s.from}→${s.to}`;if(s.status==='ok')live.push(name);else notes.push(`${name} failed`);}
  if(turn.playback==='provider'&&!live.some(x=>x.startsWith('TTS')))live.push(`TTS ${turn.speakLang}`);
  if(turn.status==='same')notes.push('Same language — no translation needed');
  if(turn.status==='untranslated')notes.push('Not translated — live translation not connected');
  if(turn.status==='failed')notes.push('Not translated — live translation failed');
  if(turn.playback==='browser')notes.push(BROWSER_SPEECH);
  if(turn.playback==='device')notes.push('Android device speech — not a Bhashini exchange');
  return [source,live.length?`${live.join(' · ')} — AnuvaadHub / Bhashini`:'',...notes].filter(Boolean).join(' · ');
}
function addTurn(turn){
  const t=ui(),li=document.createElement('li');li.className=`interpreter-turn from-${turn.side}`;
  const who=document.createElement('p');who.className='interpreter-who';who.textContent=`${turn.side==='you'?t.you:t.them} · ${NAMES[turn.from]} → ${NAMES[turn.to]}`;
  const original=document.createElement('p');original.className='interpreter-original';original.lang=turn.from;original.textContent=turn.original;
  const translated=document.createElement('p');translated.className='interpreter-translated';translated.lang=turn.speakLang;translated.textContent=turn.shown;
  turn.evidenceEl=document.createElement('p');turn.evidenceEl.className='interpreter-evidence';turn.evidenceEl.textContent=evidence(turn);
  li.append(who,original);if(turn.status!=='untranslated'&&turn.status!=='failed'&&turn.status!=='same')li.append(translated);li.append(turn.evidenceEl);
  $('interpTranscript').append(li);$('interpEmpty').hidden=true;li.scrollIntoView({block:'nearest'});
}
function showTurn(turn){
  const t=ui();lastTurn=turn;$('interpDisplay').textContent=turn.shown;$('interpDisplay').lang=turn.speakLang;
  $('interpDisplayLabel').textContent=`${turn.side==='you'?t.forThem:t.forYou} · ${NAMES[turn.speakLang]}`;
  const fallback=turn.status==='untranslated'?t.untranslated:turn.status==='failed'?t.failed:'';
  $('interpFallback').textContent=fallback;$('interpFallback').hidden=!fallback;
}
function stopPlayback(){generation++;stopDeviceSpeech();window.speechSynthesis?.cancel();audio.pause();audio.onended=null;}
function playClips(clips,current){
  let index=0;
  const next=async()=>{if(current!==generation)return;const clip=clips[index];if(!clip||!/^[A-Za-z0-9+/=\s]+$/.test(clip.value))throw new Error('TTS returned invalid audio.');audio.src=`data:audio/wav;base64,${clip.value}`;audio.playbackRate=Number($('speed').value);await audio.play();};
  audio.onended=()=>{index++;if(index<clips.length)next().catch(e=>notify(e.message));};
  audio.onerror=()=>notify('Audio playback failed. The caption is still on screen.');
  return next();
}
async function browserSpeak(text,lang){
  try{if(await deviceSpeak(text,lang,Number($('speed').value))){notify('Android device speech — not Bhashini.');return true;}}catch(error){notify(error.message);return false;}
  if(!('speechSynthesis' in window)){notify('Speech playback is unavailable. The caption remains on screen.');return false;}
  const utter=new SpeechSynthesisUtterance(text);utter.lang=LOCALES[lang];utter.rate=Number($('speed').value);
  const voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith(lang));if(voice)utter.voice=voice;
  utter.onerror=()=>notify('Browser speech failed. Read the caption or retry.');speechSynthesis.speak(utter);
  notify(voice?`${BROWSER_SPEECH}.`:`${BROWSER_SPEECH} — a matching language voice may need installation.`);return true;
}
async function playTurn(turn,{fetchClips=false}={}){
  if(isRecording()){notify('Stop or cancel recording before playing speech.');return;}
  stopPlayback();const current=generation;
  const live=turn.status==='live';
  if(live&&!turn.clips?.length&&fetchClips&&state.tasks.tts){
    try{notify('Preparing provider audio…');turn.clips=(await api('/api/task/tts',{text:turn.shown,language:turn.speakLang})).clips;}
    catch(e){if(current===generation)notify(`${e.message} Using browser speech fallback.`);}
  }
  if(current!==generation)return;
  if(live&&turn.clips?.length){
    try{await playClips(turn.clips,current);turn.playback='provider';turn.evidenceEl.textContent=evidence(turn);notify('Playing AnuvaadHub / Bhashini audio.');return;}
    catch(e){if(current!==generation)return;notify(`${e.message} Using browser speech fallback.`);}
  }
  if(await browserSpeak(turn.shown,turn.speakLang)&&turn.playback!=='provider'){turn.playback=globalThis.Capacitor?.isNativePlatform?.()?'device':'browser';turn.evidenceEl.textContent=evidence(turn);}
}
async function send(who){
  if(busy)return;const box=side(who).text,text=box.value.trim(),t=ui();
  if(!text){box.focus();return;}
  if(text.includes('…')){notify(t.fill);box.focus();return;}
  const from=langOf(who),to=langOf(who==='you'?'them':'you');
  const autoplay=$('readAloud').checked;
  const turn={side:who,from,to,original:text,input:input[who],speakLang:to};
  const ticket=taskTicket();stopPlayback();setBusy(true);side(who).status.textContent=t.translating;
  try{
    const r=await interpret({text,from,to,speak:Boolean(state.tasks.tts&&autoplay)});
    if(!isCurrentTask(ticket))return;
    Object.assign(turn,{shown:r.translated,steps:r.steps,clips:r.clips,status:r.translation==='Not needed'?'same':'live'});
    if(r.warning)notify(r.warning);
    box.value='';input[who]='typed';
  }catch(e){
    if(e.cancelled||!isCurrentTask(ticket))return;
    if(e.status===400||e.status===413){notify(e.message);return;}
    Object.assign(turn,{shown:text,speakLang:from,steps:e.steps||[],status:e.status===503?'untranslated':'failed'});
    notify(e.message);
  }finally{setBusy(false);side(who).status.textContent='';}
  addTurn(turn);showTurn(turn);
  if(autoplay&&turn.status==='live')await playTurn(turn);
}
async function finishRecording(discard=false){
  if(!recording)return;const {side:who,finish,timer}=recording;recording=null;clearTimeout(timer);
  const s=side(who),t=ui();s.mic.textContent=t.speak;lockForRecording(null);
  if(discard){s.status.textContent='';finish.cancel?.();return;}
  const ticket=taskTicket();setBusy(true);s.status.textContent=t.transcribing;let value='';
  try{value=(await api('/api/task/asr',{audio:await finish(),language:langOf(who)})).value;}
  catch(e){notify(`${e.message} You can type instead.`);}
  finally{setBusy(false);s.status.textContent='';}
  if(value&&isCurrentTask(ticket)){s.text.value=value;input[who]='asr';await send(who);}
}
async function mic(who){
  const s=side(who),t=ui();
  if(recording){if(recording.side===who)await finishRecording();return;}
  if(recognition){recognition.stop();return;}
  stopPlayback();
  if(state.tasks.asr){
    try{const finish=await startRecorder();recording={side:who,finish,timer:setTimeout(()=>finishRecording(),20000)};s.mic.textContent=t.finish;s.status.textContent=t.recording;lockForRecording(s.mic);}
    catch(e){notify(`Microphone unavailable: ${e.message}. You can type instead.`);}
    return;
  }
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){notify('This browser does not support speech recognition. Type instead or use a quick phrase.');return;}
  recognition=new Recognition();recognition.lang=LOCALES[langOf(who)];recognition.interimResults=false;
  recognition.onstart=()=>{s.status.textContent=t.listening;s.mic.textContent=t.finish;};
  recognition.onresult=e=>{s.text.value=e.results[0][0].transcript;input[who]='browser';notify('Browser speech recognition — not Bhashini. Sending the recognised words.');send(who);};
  recognition.onerror=e=>notify(`Speech recognition: ${e.error}. Retry or type instead.`);
  recognition.onend=()=>{recognition=null;s.status.textContent='';s.mic.textContent=ui().speak;};
  try{recognition.start();}catch(e){recognition=null;notify(e.message);}
}
function openDialog(){
  const text=$('interpDisplay').textContent;if(!lastTurn||!text)return;
  showMessage({text,original:lastTurn.original,language:lastTurn.speakLang,notice:lastTurn.status==='untranslated'?ui().untranslated:lastTurn.status==='failed'?ui().failed:'',play:()=>playTurn(lastTurn,{fetchClips:true}),reply:()=>setSpeaker(lastTurn.side==='you'?'them':'you')});
}
for(const who of ['you','them']){
  const s=side(who);s.mic.onclick=()=>mic(who);s.send.onclick=()=>send(who);
  s.text.oninput=()=>{input[who]='typed';};
  s.text.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send(who);}};
}
$('interpThemLang').onchange=()=>{themLang=$('interpThemLang').value;renderLanguages();};
$('interpSwap').onclick=()=>{[youLang,themLang]=[themLang,youLang];renderLanguages();notify(`${ui().you}: ${NAMES[youLang]} · ${ui().them}: ${NAMES[themLang]}`);};
$('interpFull').onclick=openDialog;$('interpDisplay').onclick=openDialog;
$('interpClose').onclick=()=>$('interpDialog').close();$('interpDialogText').onclick=()=>$('interpDialog').close();
$('interpListen').onclick=()=>{if(lastTurn)playTurn(lastTurn,{fetchClips:true});};
$('interpStop').onclick=()=>{cancelRequests();document.dispatchEvent(new Event('roadsaathi:interrupt'));};
document.addEventListener('roadsaathi:recording-start',stopPlayback);
document.addEventListener('roadsaathi:recording-start',stopDeviceSpeech);
document.addEventListener('roadsaathi:interrupt',stopDeviceSpeech);
document.addEventListener('roadsaathi:interrupt',()=>{stopPlayback();recognition?.abort?.();if(recording)finishRecording(true);});
$('language').addEventListener('change',()=>{youLang=language();renderLanguages();localize();});
$('support').addEventListener('change',()=>{if($('support').value==='hearing')stopPlayback();});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;stopPlayback();recognition?.stop();if(recording)finishRecording(true);});
document.addEventListener('roadsaathi:languages',()=>renderLanguages());
// A single current speaker on a phone; both languages stay visible above the composer.
let currentSpeaker='you';
const pair=document.createElement('div');pair.className='language-pair';
const mine=document.createElement('div');mine.innerHTML='<p id="myLanguageLabel"></p><p id="myLanguageValue"></p>';
const theirs=document.createElement('div');const theirLabel=document.createElement('label');theirLabel.htmlFor='interpThemLang';theirLabel.id='theirLanguageLabel';
theirs.append(theirLabel,$('interpThemLang'));pair.append(mine,theirs);root.querySelector('.interpreter-sides').before(pair);
const speakerTabs=document.createElement('div');speakerTabs.className='speaker-tabs';speakerTabs.setAttribute('role','group');speakerTabs.setAttribute('aria-label','Current speaker');
for(const who of ['you','them']){const b=document.createElement('button');b.id=who+'Turn';b.type='button';b.onclick=()=>setSpeaker(who);speakerTabs.append(b);}pair.after(speakerTabs);
function setSpeaker(who){
 if(recording||busy){notify('Finish or cancel the current recording or translation before changing speaker.');return;}
 stopPlayback();currentSpeaker=who;
 for(const name of ['you','them']){root.querySelector(`[data-side="${name}"]`).hidden=name!==who;$(name+'Turn').setAttribute('aria-pressed',String(name===who));}
 side(who).text.focus();
}
function localizeTalkShell(){const l=language();for(const who of ['you','them'])side(who).send.textContent=journeyText('translate',l);$('myLanguageLabel').textContent=uiText('myLanguage',l);$('myLanguageValue').textContent=NAMES[youLang];$('theirLanguageLabel').textContent=uiText('theirLanguage',l);$('youTurn').textContent=uiText('myTurn',l);$('themTurn').textContent=uiText('theirTurn',l);}
root.querySelector('.interpreter-swap-wrap').hidden=true;
for(const who of ['you','them']){const s=side(who),oldRow=s.mic.parentElement;s.send.parentElement.append(s.mic);s.text.after(s.status);oldRow.remove();}
const quickGroup=root.querySelector('.interpreter-quick');quickGroup.id='preparedQuestions';const quickDetails=document.createElement('details');const quickSummary=document.createElement('summary');quickSummary.textContent=journeyText('prepared',language());quickGroup.before(quickDetails);quickDetails.append(quickSummary,quickGroup);quickDetails.open=true;
root.querySelector('[data-side="them"] label[for="interpThemLang"]').hidden=true;
// Conversation history remains optional; the hand-over view never includes it.
const historyDetails=document.createElement('details');const historySummary=document.createElement('summary');historySummary.textContent=ui().transcript;
$('interpTranscriptTitle').before(historyDetails);historyDetails.append(historySummary,$('interpTranscriptTitle'),$('interpEmpty'),$('interpTranscript'));
root.querySelector('.interpreter-show').hidden=true;
// Observe an actual completed turn, not a fabricated translation.
new MutationObserver(()=>{if(lastTurn){root.querySelector('.interpreter-show').hidden=false;openDialog();}}).observe($('interpDisplay'),{childList:true});
const typeReply=document.createElement('button');typeReply.type='button';typeReply.textContent=uiText('typeReply',language());typeReply.onclick=()=>prefill(uiText('typeReply',youLang));$('interpPhrases').after(typeReply);
document.addEventListener('roadsaathi:edit-phrase',e=>{showScreen('talk');prefill(e.detail);});
document.addEventListener('roadsaathi:reply',e=>{if(e.detail?.language&&e.detail.language!==youLang&&state.languages.includes(e.detail.language)){themLang=e.detail.language;renderLanguages();}showScreen('talk');setSpeaker('them');});
document.addEventListener('roadsaathi:talk-sign',e=>{setSpeaker('you');const ask=e.detail.question||(PHRASES[youLang]||PHRASES.en)[1];prefill(`${ask}${e.detail.text?' '+e.detail.text:''}${e.detail.destination?' — '+e.detail.destination:''}`);});
document.addEventListener('roadsaathi:stop-playback',stopPlayback);
$('language').addEventListener('change',()=>{localizeTalkShell();historySummary.textContent=ui().transcript;quickSummary.textContent=journeyText('prepared',language());typeReply.textContent=uiText('typeReply',language());});
renderLanguages();localize();localizeTalkShell();
for(const who of ['you','them']){const s=side(who);const show=document.createElement('button');show.id=who+'ShowOriginal';show.type='button';show.textContent=journeyText('show',language());show.onclick=()=>{const value=s.text.value.trim();if(!value){s.text.focus();return;}stopPlayback();showMessage({text:value,notice:journeyText('original',language()),language:langOf(who),play:()=>speak(value,{lang:langOf(who)}),reply:()=>setSpeaker(who==='you'?'them':'you')});};s.send.before(show);}
$('language').addEventListener('change',()=>{for(const who of ['you','them'])$(who+'ShowOriginal').textContent=journeyText('show',language());});
root.querySelector('[data-side="them"]').hidden=true;$('youTurn').setAttribute('aria-pressed','true');$('themTurn').setAttribute('aria-pressed','false');
