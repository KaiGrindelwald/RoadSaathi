// Owned by workstream A. "Ask about this sign": typed or spoken question -> /api/ask -> captioned and spoken answer.
import {$,api,notify,speak,stopSpeech,language,state,alertArrival,localNow} from './app.js';
import {taskTicket,isCurrentTask,cancelRequests} from './api-client.js';
import {startRecorder} from './recorder.js';
import {LANGUAGES,locale} from './languages.js';

const text={
  en:{title:'Ask about this sign',hint:'Type or speak a question. Answers use only the sign text above; confirm anything important with staff.',label:'Your question',placeholder:'Example: Does this bus stop at Ameerpet?',speak:'● Speak your question',finish:'■ Finish recording',send:'Send',listen:'▷ Listen',stop:'■ Stop',you:'You',bot:'RoadSaathi',log:'Conversation',summary:'AI summary',thinking:'Finding an answer…',recording:'Recording · maximum 20 seconds',transcribing:'Transcribing…',browser:'Listening — browser speech recognition, not Bhashini',empty:'Please type or speak a question.',ready:'Answer ready.',unsupported:'This browser does not support speech recognition. Please type your question.',mic:'Microphone unavailable: ',cleared:'Language changed. The conversation was cleared.',answerIn:'Answer in'},
  hi:{title:'इस संकेत के बारे में पूछें',hint:'प्रश्न लिखें या बोलें। उत्तर केवल ऊपर लिखे संकेत के पाठ पर आधारित हैं; ज़रूरी बातें कर्मचारी से पक्की करें।',label:'आपका प्रश्न',placeholder:'उदाहरण: क्या यह बस अमीरपेट रुकती है?',speak:'● अपना प्रश्न बोलें',finish:'■ रिकॉर्डिंग पूरी करें',send:'भेजें',listen:'▷ सुनें',stop:'■ रोकें',you:'आप',bot:'RoadSaathi',log:'बातचीत',summary:'AI सारांश',thinking:'उत्तर खोजा जा रहा है…',recording:'रिकॉर्डिंग · अधिकतम 20 सेकंड',transcribing:'लिखा जा रहा है…',browser:'सुन रहे हैं — ब्राउज़र स्पीच पहचान, Bhashini नहीं',empty:'कृपया प्रश्न लिखें या बोलें।',ready:'उत्तर तैयार है।',unsupported:'यह ब्राउज़र स्पीच पहचान नहीं करता। कृपया प्रश्न लिखें।',mic:'माइक्रोफ़ोन उपलब्ध नहीं: ',cleared:'भाषा बदली गई। बातचीत साफ़ कर दी गई।',answerIn:'उत्तर की भाषा'},
  te:{title:'ఈ సూచిక గురించి అడగండి',hint:'ప్రశ్నను రాయండి లేదా చెప్పండి. సమాధానాలు పైన ఉన్న సూచిక పాఠ్యం మీద మాత్రమే ఆధారపడతాయి; ముఖ్యమైన విషయాలను సిబ్బందితో నిర్ధారించండి.',label:'మీ ప్రశ్న',placeholder:'ఉదాహరణ: ఈ బస్సు అమీర్‌పేట్‌లో ఆగుతుందా?',speak:'● మీ ప్రశ్న చెప్పండి',finish:'■ రికార్డింగ్ ముగించండి',send:'పంపండి',listen:'▷ వినండి',stop:'■ ఆపండి',you:'మీరు',bot:'RoadSaathi',log:'సంభాషణ',summary:'AI సారాంశం',thinking:'సమాధానం వెతుకుతోంది…',recording:'రికార్డింగ్ · గరిష్ఠం 20 సెకన్లు',transcribing:'రాస్తోంది…',browser:'వింటోంది — బ్రౌజర్ స్పీచ్ గుర్తింపు, Bhashini కాదు',empty:'దయచేసి ప్రశ్నను రాయండి లేదా చెప్పండి.',ready:'సమాధానం సిద్ధంగా ఉంది.',unsupported:'ఈ బ్రౌజర్ స్పీచ్ గుర్తింపును సపోర్ట్ చేయదు. దయచేసి ప్రశ్నను రాయండి.',mic:'మైక్రోఫోన్ అందుబాటులో లేదు: ',cleared:'భాష మారింది. సంభాషణ తొలగించబడింది.',answerIn:'సమాధానం భాష'}
};
const t=key=>(text[language()]||text.en)[key];
const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};

const root=$('ask-root');
const title=el('h3',{id:'ask-title'});const hint=el('p',{className:'ask-hint'});
const log=el('ol',{className:'ask-log',id:'ask-log'});
const label=el('label',{htmlFor:'ask-input',className:'ask-label'});
const input=el('input',{id:'ask-input',type:'text',maxLength:500,autocomplete:'off',enterKeyHint:'send'});
const send=el('button',{type:'submit',id:'ask-send',className:'ask-send'});
const mic=el('button',{type:'button',id:'ask-mic'});mic.setAttribute('aria-pressed','false');
const stop=el('button',{type:'button',id:'ask-stop'});
const status=el('p',{id:'ask-status',className:'ask-status'});status.setAttribute('role','status');status.setAttribute('aria-live','polite');
// Speak in one language, hear the answer in the same or another.
const answerLabel=el('label',{htmlFor:'ask-answer-lang',className:'ask-label'});
const answerLang=el('select',{id:'ask-answer-lang'},...[['en','English'],['hi','हिन्दी'],['te','తెలుగు']].map(([value,name])=>el('option',{value,lang:value,textContent:name})));
const form=el('form',{className:'ask-form',noValidate:true},label,el('div',{className:'ask-row'},input,send),el('div',{className:'ask-row'},mic,stop),el('div',{className:'ask-row ask-answer-row'},answerLabel,answerLang));
root.replaceChildren(title,hint,log,form,status);
root.hidden=true;

// Next actions are opt-in and use the existing translated Q&A pipeline.
const nextActionCopy={
  en:{label:'What should I do next?',confirm:'Check the recognised words against the sign and select “I checked that these words match the sign” before asking for an action.',question:'What should I do next based on this sign? Suggest one practical next action using only the sign information. Say what needs checking with staff. Do not assume my location or a safe route.'},
  hi:{label:'अब मुझे क्या करना चाहिए?',confirm:'अगला कदम पूछने से पहले पहचाने गए शब्दों को संकेत से मिलाएँ और पाठ की पुष्टि वाला विकल्प चुनें।',question:'इस संकेत के आधार पर अब मुझे क्या करना चाहिए? केवल संकेत की जानकारी से एक व्यावहारिक अगला कदम बताएँ। कर्मचारियों से क्या जाँचना चाहिए, यह बताएँ। मेरी जगह या सुरक्षित रास्ते का अनुमान न लगाएँ।'},
  te:{label:'తర్వాత నేను ఏమి చేయాలి?',confirm:'తర్వాతి చర్య అడిగే ముందు గుర్తించిన పదాలను సూచికతో సరిపోల్చి, పదాలు సరైనవని నిర్ధారించే ఎంపికను ఎంచుకోండి.',question:'ఈ సూచిక ఆధారంగా తర్వాత నేను ఏమి చేయాలి? సూచికలోని సమాచారం ఆధారంగా ఒక ఆచరణాత్మక తదుపరి చర్య చెప్పండి. సిబ్బందితో ఏమి నిర్ధారించాలో చెప్పండి. నా స్థానం లేదా సురక్షిత మార్గాన్ని ఊహించవద్దు.'}
};
const nextCopy=()=>nextActionCopy[language()]||nextActionCopy.en;
const nextAction=el('button',{type:'button',id:'nextAction',textContent:nextCopy().label});
$('result').querySelector('.actions').append(nextAction);
nextAction.onclick=()=>{
  if(busy)return;
  return ask(nextCopy().question,undefined,{nextAction:true});
};

let history=[],busy=false,finishRecording=null,recordTimer=null,recognition=null;
function localize(){title.textContent=t('title');hint.textContent=t('hint');label.textContent=t('label');input.placeholder=t('placeholder');send.textContent=t('send');stop.textContent=t('stop');answerLabel.textContent=t('answerIn');nextAction.textContent=nextCopy().label;log.setAttribute('aria-label',t('log'));setMic(Boolean(finishRecording));for(const b of log.querySelectorAll('.ask-listen'))b.textContent=t('listen');}
function setMic(recording){mic.textContent=recording?t('finish'):t('speak');mic.setAttribute('aria-pressed',String(recording));}
function setBusy(on){busy=on;send.disabled=on;nextAction.disabled=on;mic.disabled=on&&!finishRecording;}
const ttsLabel=()=>state.tasks.tts?'TTS: AnuvaadHub requested':'TTS: browser speech, not Bhashini';
const short=provider=>String(provider).replace(' / Bhashini','');

function evidence(result,asr){
  const parts=[];if(asr)parts.push(`ASR: ${asr}`);
  const lang=result.language,from=result.questionLanguage||lang;
  for(const s of result.steps||[]){
    if(s.status==='skipped')continue;
    const name=s.step==='translate-in'?`MT ${from}→en`:s.step==='translate-out'?`MT en→${lang}`:s.provider==='Rule-based baseline'?'Rule-based baseline':'LLM';
    const detail=s.step==='reason'&&s.provider==='Rule-based baseline'?'':`: ${short(s.provider)}`;
    const suffix=s.status==='cached'?' (cached)':s.status==='failed'?' (failed)':s.ms?` (${s.ms<1000?`${s.ms} ms`:`${(s.ms/1000).toFixed(1)} s`})`:'';
    parts.push(`${name}${detail}${suffix}`);
  }
  return [parts.join(' · '),result.translation&&`Translation: ${result.translation}`].filter(Boolean).join(' — ');
}
function addTurn(role,content,{result,asr}={}){
  const li=el('li',{className:`ask-turn ask-${role}`},el('span',{className:'ask-role',textContent:role==='user'?t('you'):t('bot')}),el('p',{className:'ask-text',textContent:content,lang:result?.language||language()}));
  if(result){
    const note=el('p',{className:'ask-evidence',textContent:evidence(result,asr)});
    const listen=el('button',{type:'button',className:'ask-listen',textContent:t('listen')});
    listen.onclick=()=>play(content,note,result.language);
    li.append(note,listen);
  }
  log.append(li);li.scrollIntoView({block:'nearest'});return li;
}
function play(content,note,lang=language()){if(note&&!note.dataset.tts){note.textContent+=` · ${ttsLabel()}`;note.dataset.tts='1';}return speak(content,{lang});}

async function ask(question,asr,{nextAction:actionRequest=false}={}){
  question=question.trim();
  if(!question){notify(t('empty'));input.focus();return;}
  if(busy)return;root.hidden=false;setBusy(true);status.textContent=t('thinking');
  const ticket=taskTicket();if(!actionRequest)input.value=question;
  document.dispatchEvent(new CustomEvent('roadsaathi:question',{detail:actionRequest?nextCopy().label:question}));
  try{
    const result=await api('/api/ask',{text:$('signText').value,scene:state.scene,now:localNow(),question,language:language(),answerLanguage:actionRequest?language():answerLang.value,history:actionRequest?[]:history,confirmed:$('confirmed').checked,simple:$('simpler').getAttribute('aria-pressed')==='true'});
    if(!isCurrentTask(ticket))return;
    addTurn('user',actionRequest?nextCopy().label:question);if(input.value.trim()===question)input.value='';
    const li=addTurn('assistant',result.answer,{result,asr});
    history=[...history,{role:'user',content:result.questionEnglish||question},{role:'assistant',content:result.answerEnglish||result.answer}].slice(-6);
    status.textContent=t('ready');
    if(result.warning)notify(result.warning);alertArrival();
    if($('readAloud').checked)await play(result.answer,li.querySelector('.ask-evidence'),result.language);
  }catch(e){status.textContent='';notify(e.message);}
  finally{setBusy(false);}
}

async function finishAndTranscribe(){
  const finish=finishRecording;finishRecording=null;clearTimeout(recordTimer);setMic(false);
  setBusy(true);status.textContent=t('transcribing');
  let question='';
  try{const audio=await finish();question=(await api('/api/task/asr',{audio,language:language()})).value||'';}
  catch(e){notify(e.message);}
  finally{setBusy(false);status.textContent='';}
  if(question.trim())await ask(question,'AnuvaadHub');
}
function cancelRecording(){
  if(finishRecording){const finish=finishRecording;finishRecording=null;clearTimeout(recordTimer);finish.cancel?.();setMic(false);setBusy(false);status.textContent='';}
  if(recognition){recognition.abort();recognition=null;status.textContent='';}
}
mic.onclick=async()=>{
  if(finishRecording)return finishAndTranscribe();
  if(recognition){recognition.stop();return;}
  stopSpeech();
  if(state.tasks.asr){
    try{finishRecording=await startRecorder();setMic(true);mic.disabled=false;status.textContent=t('recording');recordTimer=setTimeout(()=>{if(finishRecording)finishAndTranscribe();},20000);}
    catch(e){finishRecording=null;notify(t('mic')+e.message);}
    return;
  }
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){notify(t('unsupported'));input.focus();return;}
  const current=recognition=new Recognition();
  current.lang=locale(language());current.interimResults=false;current.maxAlternatives=1;
  current.onstart=()=>{status.textContent=t('browser');};
  current.onresult=e=>{const heard=e.results[0][0].transcript;recognition=null;status.textContent='';ask(heard,'Browser speech recognition — not Bhashini');};
  current.onerror=e=>notify(`Speech recognition: ${e.error}. Retry or type your question.`);
  current.onend=()=>{if(recognition===current){recognition=null;status.textContent='';}};
  const cap=setTimeout(()=>{if(recognition===current)current.stop();},20000);current.addEventListener('end',()=>clearTimeout(cap));
  try{current.start();}catch(e){recognition=null;notify(e.message);}
};
form.onsubmit=e=>{e.preventDefault();ask(input.value);};
stop.onclick=()=>{cancelRequests();cancelRecording();stopSpeech();};
document.addEventListener('roadsaathi:interrupt',cancelRecording);
document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelRecording();});
$('language').addEventListener('change',()=>{cancelRecording();answerLang.value=language();status.textContent='';localize();});



function renderAnswerLanguages(list){const keep=answerLang.value||language();answerLang.replaceChildren(...list.map(value=>el('option',{value,lang:value,textContent:LANGUAGES[value].native})));answerLang.value=list.includes(keep)?keep:language();}
// app.js finishes its start-up (and may announce languages) before this module runs, so read the current list too.
document.addEventListener('roadsaathi:languages',e=>renderAnswerLanguages(e.detail));
renderAnswerLanguages(state.languages);
answerLang.value=language();
localize();

document.addEventListener('roadsaathi:reading-changed',()=>{cancelRecording();history=[];log.replaceChildren();root.hidden=true;});
