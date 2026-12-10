// Pure, DOM-free logic for opt-in condition onboarding and confirmed inference (unit-tested in Node).
// Nothing here changes the UI: observe() only returns a *suggestion*; the person must confirm it.
export const THRESHOLDS=Object.freeze({
  ASR_FAILURES:2,SHORT_TRANSCRIPTS:2,SHORT_TRANSCRIPT_LEN:3,
  AUDIO_REACTION_MS:8000,AUDIO_REACTIONS:2,
  KEY_PRESSES:8,LISTEN_WITHOUT_EDIT:2,
  ZOOM_SCALE:1.3,LARGER_THEN_SLOW_MS:120000,SLOW_FORM_MS:60000,SLOW_FORM_MAX_CHARS:20,
  MISTAP_COUNT:3,MISTAP_WINDOW_MS:10000,POINTERDOWN_NO_CLICK:3,
  OS_LARGE_FONT_PX:20,TOAST_MIN_MS:20000,TOAST_MAX_MS:45000,DEDUPE_MS:400
});
export const CONDITIONS=Object.freeze(['visual','hearing','speech','ageing','motor']);
const ASR_FAILURE=/speech recognition|no-speech|microphone|transcript|\bASR\b/i;
const ASR_SUCCESS=/check the transcript|check the recognised/i;
export const isAsrFailureMessage=text=>typeof text==='string'&&ASR_FAILURE.test(text)&&!ASR_SUCCESS.test(text);

export function createInferenceState(){
  return {suggested:new Set(),active:new Set(),asrFailures:0,shortTranscripts:0,lastAsrText:'',lastAsrAt:-Infinity,
    lastPlay:null,audioReactions:0,keyPresses:0,pointerSeen:false,listens:0,largerAt:null,focusAt:null,
    mistaps:[],pointerDowns:[]};
}
export function setActive(state,active){state.active=new Set(active);return state;}
export function markHandled(state,condition){state.suggested.add(condition);return state;}

function fire(state,condition,reason,confidence,n){
  if(state.active.has(condition)||state.suggested.has(condition))return null;
  state.suggested.add(condition);
  const suggestion={condition,reason,confidence};
  if(n!==undefined)suggestion.evidence={n};
  return suggestion;
}
const recent=(list,at,windowMs)=>list.filter(t=>at-t<=windowMs);

/** Feed one interaction event; returns a suggestion or null. Event types:
 * asr-notice{text} transcript{length} audio-play listen stop text-edit key{key} pointer pointerdown pointercancel
 * click{interactive} zoom{scale} larger speed{value} focus-text understand{length} */
export function observe(state,event){
  const {type,at=0,detail={}}=event;const T=THRESHOLDS;
  switch(type){
    case 'asr-notice':{
      if(!isAsrFailureMessage(detail.text))return null;
      // The same message can be re-written to the live region; ignore bursts of the identical text.
      if(detail.text===state.lastAsrText&&at-state.lastAsrAt<T.DEDUPE_MS)return null;
      state.lastAsrText=detail.text;state.lastAsrAt=at;state.asrFailures++;
      return state.asrFailures>=T.ASR_FAILURES?fire(state,'speech','asr-failures','high',state.asrFailures):null;}
    case 'transcript':{
      if((detail.length??0)>=T.SHORT_TRANSCRIPT_LEN)return null;
      state.shortTranscripts++;
      return state.shortTranscripts>=T.SHORT_TRANSCRIPTS?fire(state,'speech','short-transcripts','medium',state.shortTranscripts):null;}
    case 'audio-play':{
      if(state.lastPlay!==null&&at-state.lastPlay<=T.AUDIO_REACTION_MS)state.audioReactions++;
      state.lastPlay=at;
      return state.audioReactions>=T.AUDIO_REACTIONS?fire(state,'hearing','audio-reactions','medium',state.audioReactions):null;}
    case 'stop':{
      state.listens=0;
      if(state.lastPlay!==null&&at-state.lastPlay<=T.AUDIO_REACTION_MS){state.audioReactions++;state.lastPlay=null;}
      return state.audioReactions>=T.AUDIO_REACTIONS?fire(state,'hearing','audio-reactions','medium',state.audioReactions):null;}
    case 'listen':{
      state.listens++;
      return state.listens>=T.LISTEN_WITHOUT_EDIT?fire(state,'visual','listen-twice','low',state.listens):null;}
    case 'text-edit':state.listens=0;return null;
    case 'pointer':state.pointerSeen=true;return null;
    case 'key':{
      if(state.pointerSeen||!['Tab','Enter'].includes(detail.key))return null;
      state.keyPresses++;
      return state.keyPresses>=T.KEY_PRESSES?fire(state,'visual','keyboard-only','low',state.keyPresses):null;}
    case 'zoom':return (detail.scale??1)>T.ZOOM_SCALE?fire(state,'ageing','pinch-zoom','medium'):null;
    case 'larger':if(detail.on!==false)state.largerAt=at;return null;
    case 'speed':{
      const slow=Number(detail.value)<1;
      return slow&&state.largerAt!==null&&at-state.largerAt<=T.LARGER_THEN_SLOW_MS?fire(state,'ageing','larger-then-slow','medium'):null;}
    case 'focus-text':if(state.focusAt===null)state.focusAt=at;return null;
    case 'understand':{
      const started=state.focusAt;state.focusAt=null;
      return started!==null&&at-started>T.SLOW_FORM_MS&&(detail.length??0)<T.SLOW_FORM_MAX_CHARS?fire(state,'ageing','slow-form','low'):null;}
    case 'pointerdown':{
      state.pointerSeen=true;state.pointerDowns=recent([...state.pointerDowns,at],at,T.MISTAP_WINDOW_MS);
      if(state.pointerDowns.length>=T.POINTERDOWN_NO_CLICK){const n=state.pointerDowns.length;return fire(state,'motor','pointer-no-click','medium',n);}
      return null;}
    case 'pointercancel':state.pointerDowns=[];return null;
    case 'click':{
      state.pointerDowns=[];
      if(detail.interactive!==false)return null;
      state.mistaps=recent([...state.mistaps,at],at,T.MISTAP_WINDOW_MS);
      return state.mistaps.length>=T.MISTAP_COUNT?fire(state,'motor','mistaps','medium',state.mistaps.length):null;}
    default:return null;
  }
}

/** Which conditions are already satisfied by the current settings (so they are never suggested). */
export function activeConditions({support='standard',large=false,contrast=false,speed='1',motorAssist=false}={}){
  const a=new Set();
  if(['visual','hearing','speech'].includes(support))a.add(support);
  if(large&&Number(speed)<1)a.add('ageing');
  if(motorAssist)a.add('motor');
  if(contrast)a.add('contrast');
  if(large)a.add('largeText');
  return a;
}

/** Settings each condition applies. Used identically by the onboarding buttons and the suggestion toast. */
export function actionFor(condition){
  switch(condition){
    case 'visual':case 'hearing':case 'speech':return {support:condition};
    case 'standard':return {support:'standard'};
    case 'ageing':return {large:true,speed:'0.8'};
    case 'motor':return {large:true,motorAssist:true};
    case 'contrast':return {contrast:true};
    case 'largeText':return {large:true};
    default:return {};
  }
}

/** Environment hints read from the device; the caller supplies matchMedia / font-size results. */
export function environmentHints({contrastMore=false,reducedMotion=false,rootFontPx=16,active=new Set()}={}){
  const suggestions=[];
  if(contrastMore&&!active.has('contrast'))suggestions.push({condition:'contrast',reason:'os-contrast',confidence:'high'});
  if(rootFontPx>=THRESHOLDS.OS_LARGE_FONT_PX&&!active.has('largeText'))suggestions.push({condition:'largeText',reason:'os-font',confidence:'high',evidence:{n:Math.round(rootFontPx)}});
  return {suggestions,reduceMotion:Boolean(reducedMotion)};
}

export const LANGS=['en','hi','te'];
export const MESSAGES={
en:{
  title:'How should RoadSaathi work for you?',
  intro:'Optional. Pick a starting point; you can change it any time under “How can we help?”. Nothing is sent anywhere.',
  language:'Language',
  visual:'Read everything aloud',visualHint:'Answers are spoken for you',
  hearing:'Show captions, no audio',hearingHint:'Text on screen, speech stays off',
  speech:'I prefer to type / show phrases',speechHint:'Phrase board and typing instead of speaking',
  ageing:'Large text and slower speech',ageingHint:'Bigger letters, speech at 0.8×',
  motor:'Bigger buttons, fewer taps',motorHint:'Large targets; Ctrl+Enter submits',
  standard:'Standard',standardHint:'Keep everything as it is',
  notNow:'Not now',apply:'Apply',
  suggestSpeech:'It looks like speech input is not working well. Switch to the phrase board and typing?',
  suggestHearing:'It looks like audio is being stopped or replayed. Switch to captions with no audio?',
  suggestVisual:'You seem to be using only the keyboard or repeating audio. Turn on read-aloud mode?',
  suggestAgeing:'Larger text and slower speech may be easier to follow. Turn them on?',
  suggestMotor:'Taps seem to be missing their targets. Make buttons bigger and let Ctrl+Enter submit?',
  suggestContrast:'Your device asks for higher contrast. Turn on high contrast here too?',
  suggestLargeText:'Your device uses large text. Turn on larger text here too?',
  why:'Why:',
  reason_asr_failures:'{n} speech recognition errors',reason_short_transcripts:'{n} recordings produced almost no text',
  reason_audio_reactions:'audio was stopped or replayed quickly {n} times',reason_keyboard_only:'{n} keyboard presses and no mouse or touch',
  reason_listen_twice:'Listen was pressed {n} times without editing the text',reason_pinch_zoom:'the page was pinch-zoomed in',
  reason_larger_then_slow:'larger text was turned on, then slower speech',reason_slow_form:'the sign text stayed short for over a minute',
  reason_mistaps:'{n} taps on non-buttons within 10 seconds',reason_pointer_no_click:'{n} touches that did not register as taps',
  reason_os_contrast:'your device is set to more contrast',reason_os_font:'your device font size is {n}px',
  keys:'Shortcuts: Alt+Shift+Y apply, Alt+Shift+N dismiss.',
  applied:'Applied: {what}. You can change this under “How can we help?”.',dismissed:'No change made.',
  region:'Accessibility suggestions',contrastLabel:'High contrast',largeTextLabel:'Larger text'
},
hi:{
  title:'RoadSaathi आपके लिए कैसे काम करे?',
  intro:'वैकल्पिक। एक शुरुआत चुनें; इसे कभी भी “आपको किस तरह की मदद चाहिए?” में बदल सकते हैं। कुछ भी कहीं नहीं भेजा जाता।',
  language:'भाषा',
  visual:'सब कुछ बोलकर सुनाएँ',visualHint:'जानकारी बोलकर सुनाई जाएगी',
  hearing:'कैप्शन दिखाएँ, आवाज़ नहीं',hearingHint:'स्क्रीन पर पाठ, आवाज़ बंद',
  speech:'मैं लिखना / वाक्य दिखाना पसंद करता हूँ',speechHint:'बोलने के बजाय वाक्य-पट्टी और टाइपिंग',
  ageing:'बड़ा पाठ और धीमी आवाज़',ageingHint:'बड़े अक्षर, 0.8× गति',
  motor:'बड़े बटन, कम टैप',motorHint:'बड़े लक्ष्य; Ctrl+Enter से जमा करें',
  standard:'सामान्य',standardHint:'सब कुछ जैसा है वैसा रखें',
  notNow:'अभी नहीं',apply:'लागू करें',
  suggestSpeech:'लगता है बोलकर इनपुट ठीक से काम नहीं कर रहा। वाक्य-पट्टी और टाइपिंग पर जाएँ?',
  suggestHearing:'लगता है आवाज़ बार-बार रोकी या दोबारा चलाई जा रही है। कैप्शन (बिना आवाज़) पर जाएँ?',
  suggestVisual:'लगता है आप केवल कीबोर्ड इस्तेमाल कर रहे हैं या आवाज़ दोहरा रहे हैं। बोलकर सुनाने वाला मोड चालू करें?',
  suggestAgeing:'बड़ा पाठ और धीमी आवाज़ शायद आसान रहेगी। इन्हें चालू करें?',
  suggestMotor:'लगता है टैप सही जगह नहीं लग रहे। बटन बड़े करें और Ctrl+Enter से जमा करने दें?',
  suggestContrast:'आपका डिवाइस अधिक कंट्रास्ट माँगता है। यहाँ भी अधिक कंट्रास्ट चालू करें?',
  suggestLargeText:'आपका डिवाइस बड़ा पाठ इस्तेमाल करता है। यहाँ भी बड़ा पाठ चालू करें?',
  why:'क्यों:',
  reason_asr_failures:'{n} बार बोली पहचानने में त्रुटि',reason_short_transcripts:'{n} रिकॉर्डिंग से लगभग कोई पाठ नहीं मिला',
  reason_audio_reactions:'आवाज़ {n} बार जल्दी रोकी या दोहराई गई',reason_keyboard_only:'{n} कीबोर्ड प्रेस और कोई माउस या स्पर्श नहीं',
  reason_listen_twice:'पाठ बदले बिना “सुनें” {n} बार दबाया गया',reason_pinch_zoom:'पेज को पिंच करके ज़ूम किया गया',
  reason_larger_then_slow:'पहले बड़ा पाठ, फिर धीमी आवाज़ चुनी गई',reason_slow_form:'संकेत का पाठ एक मिनट से ज़्यादा छोटा रहा',
  reason_mistaps:'10 सेकंड में बटन के बाहर {n} टैप',reason_pointer_no_click:'{n} स्पर्श टैप के रूप में दर्ज नहीं हुए',
  reason_os_contrast:'आपके डिवाइस में अधिक कंट्रास्ट चालू है',reason_os_font:'आपके डिवाइस का फ़ॉन्ट आकार {n}px है',
  keys:'शॉर्टकट: Alt+Shift+Y लागू, Alt+Shift+N बंद।',
  applied:'लागू किया गया: {what}। इसे “आपको किस तरह की मदद चाहिए?” में बदल सकते हैं।',dismissed:'कोई बदलाव नहीं किया गया।',
  region:'सुलभता सुझाव',contrastLabel:'अधिक कंट्रास्ट',largeTextLabel:'बड़ा पाठ'
},
te:{
  title:'RoadSaathi మీకు ఎలా పని చేయాలి?',
  intro:'ఐచ్ఛికం. ఒకటి ఎంచుకోండి; “ఎలా సహాయం చేయాలి?” లో ఎప్పుడైనా మార్చవచ్చు. ఏదీ ఎక్కడికీ పంపబడదు.',
  language:'భాష',
  visual:'అన్నీ చదివి వినిపించండి',visualHint:'సమాధానాలు మాటల్లో వినిపిస్తాయి',
  hearing:'క్యాప్షన్లు చూపండి, ఆడియో వద్దు',hearingHint:'తెరపై పాఠ్యం, ఆడియో ఆఫ్',
  speech:'నేను టైప్ చేయడం / వాక్యాలు చూపడం ఇష్టపడతాను',speechHint:'మాట్లాడకుండా వాక్య బోర్డు మరియు టైపింగ్',
  ageing:'పెద్ద అక్షరాలు, నెమ్మదైన ఆడియో',ageingHint:'పెద్ద అక్షరాలు, 0.8× వేగం',
  motor:'పెద్ద బటన్లు, తక్కువ ట్యాప్‌లు',motorHint:'పెద్ద లక్ష్యాలు; Ctrl+Enter తో సమర్పించండి',
  standard:'సాధారణం',standardHint:'అంతా ఉన్నట్లే ఉంచండి',
  notNow:'ఇప్పుడు కాదు',apply:'అమలు చేయండి',
  suggestSpeech:'మాటల ఇన్‌పుట్ సరిగా పని చేయడం లేదనిపిస్తోంది. వాక్య బోర్డు మరియు టైపింగ్‌కు మారాలా?',
  suggestHearing:'ఆడియో తరచుగా ఆపబడుతోంది లేదా మళ్లీ ప్లే అవుతోంది. క్యాప్షన్లకు (ఆడియో లేకుండా) మారాలా?',
  suggestVisual:'మీరు కీబోర్డ్ మాత్రమే వాడుతున్నారు లేదా ఆడియోను పునరావృతం చేస్తున్నారు. చదివి వినిపించే మోడ్ ఆన్ చేయాలా?',
  suggestAgeing:'పెద్ద అక్షరాలు మరియు నెమ్మదైన ఆడియో సులభంగా ఉండవచ్చు. ఆన్ చేయాలా?',
  suggestMotor:'ట్యాప్‌లు లక్ష్యాన్ని తప్పుతున్నట్లున్నాయి. బటన్లను పెద్దవిగా చేసి Ctrl+Enter తో సమర్పించనివ్వాలా?',
  suggestContrast:'మీ పరికరం అధిక కాంట్రాస్ట్ కోరుతోంది. ఇక్కడ కూడా ఆన్ చేయాలా?',
  suggestLargeText:'మీ పరికరం పెద్ద అక్షరాలు వాడుతోంది. ఇక్కడ కూడా పెద్ద అక్షరాలు ఆన్ చేయాలా?',
  why:'ఎందుకు:',
  reason_asr_failures:'{n} సార్లు స్పీచ్ రికగ్నిషన్ లోపాలు',reason_short_transcripts:'{n} రికార్డింగ్‌లలో దాదాపు పాఠ్యం రాలేదు',
  reason_audio_reactions:'ఆడియో {n} సార్లు వెంటనే ఆపబడింది లేదా మళ్లీ ప్లే చేయబడింది',reason_keyboard_only:'{n} కీ ప్రెస్‌లు, మౌస్ లేదా టచ్ లేదు',
  reason_listen_twice:'పాఠ్యం మార్చకుండా “వినండి” {n} సార్లు నొక్కారు',reason_pinch_zoom:'పేజీని పించ్ చేసి జూమ్ చేశారు',
  reason_larger_then_slow:'ముందు పెద్ద అక్షరాలు, తర్వాత నెమ్మది వేగం ఎంచుకున్నారు',reason_slow_form:'సూచిక పాఠ్యం నిమిషానికి పైగా చిన్నగానే ఉంది',
  reason_mistaps:'10 సెకన్లలో బటన్లు కాని చోట్ల {n} ట్యాప్‌లు',reason_pointer_no_click:'{n} స్పర్శలు ట్యాప్‌గా నమోదు కాలేదు',
  reason_os_contrast:'మీ పరికరంలో అధిక కాంట్రాస్ట్ ఆన్‌లో ఉంది',reason_os_font:'మీ పరికర ఫాంట్ పరిమాణం {n}px',
  keys:'షార్ట్‌కట్లు: Alt+Shift+Y అమలు, Alt+Shift+N మూసివేయి.',
  applied:'అమలు చేయబడింది: {what}. “ఎలా సహాయం చేయాలి?” లో మార్చవచ్చు.',dismissed:'మార్పు చేయలేదు.',
  region:'అందుబాటు సూచనలు',contrastLabel:'అధిక కాంట్రాస్ట్',largeTextLabel:'పెద్ద అక్షరాలు'
}};
const camel=s=>s.replace(/(^|-)(\w)/g,(_,__,c)=>c.toUpperCase());
export function message(lang,key,vars={}){
  const raw=MESSAGES[lang]?.[key]??MESSAGES.en[key]??key;
  return raw.replace(/\{(\w+)\}/g,(m,k)=>vars[k]??m);
}
/** Localised {prompt, why} for a suggestion; "why" always states the observed evidence. */
export function suggestionText(lang,suggestion){
  const prompt=message(lang,'suggest'+camel(suggestion.condition));
  const reason=message(lang,'reason_'+suggestion.reason.replace(/-/g,'_'),{n:suggestion.evidence?.n??''});
  return {prompt,why:`${message(lang,'why')} ${reason}`};
}
export const REASON_KEYS=['asr-failures','short-transcripts','audio-reactions','keyboard-only','listen-twice','pinch-zoom','larger-then-slow','slow-form','mistaps','pointer-no-click','os-contrast','os-font'];
