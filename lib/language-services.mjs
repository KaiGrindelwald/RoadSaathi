import {readProviders,selectModel,runTask,wordChunks} from './providers.mjs';
import {explainSign} from './signs.mjs';
import {reason,llmConfig} from './reasoning.mjs';
import {contextualError} from './errors.mjs';
export async function translateText(text,source,target,{task=runTask}={}) {
  if(source===target)return text;
  const translated=[];
  for(const part of wordChunks(text,50))translated.push((await task('translation',{text:part,source,target})).value);
  return translated.join(' ');
}
// TTS rejects symbols, so arrows are spoken as words before stripping: "A → B" is a route, a lone arrow is a direction.
const arrowWords={en:{then:'then',right:'arrow to the right',left:'arrow to the left',ahead:'arrow straight ahead'},hi:{then:'फिर',right:'दाईं ओर तीर',left:'बाईं ओर तीर',ahead:'सीधे आगे तीर'},te:{then:'తర్వాత',right:'కుడి వైపు బాణం',left:'ఎడమ వైపు బాణం',ahead:'ముందుకు బాణం'}};
export function cleanSpeechText(text,language='en'){
  const w=arrowWords[language]||arrowWords.en;
  return String(text)
    .replace(/([\p{L}\p{M}\p{N}])[^\S\n]*(?:→|->|➜|⟶)[^\S\n]*(?=[\p{L}\p{N}])/gu,`$1 ${w.then} `)
    .replace(/→|->|➜|⟶/g,` ${w.right} `).replace(/←|<-|⟵/g,` ${w.left} `).replace(/↑/g,` ${w.ahead} `)
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
}
export async function fetchProviderAudio(value,{transport=fetch}={}){
  let url;try{url=new URL(value);}catch{throw new Error('TTS returned an invalid audio URL.');}
  if(url.protocol!=='https:'||url.hostname!=='tto-asset.s3.ap-south-1.amazonaws.com'||url.username||url.password||url.port)throw new Error('TTS audio URL does not match the asset host in the specification.');
  const response=await transport(url,{redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw new Error(`Audio download failed with HTTP ${response.status}.`);
  const chunks=[];let size=0;for await(const bytes of response.body){size+=bytes.length;if(size>8*1024*1024){await response.body.cancel().catch(()=>{});throw new Error('Provider audio exceeds the playback size limit.');}chunks.push(Buffer.from(bytes));}
  const bytes=Buffer.concat(chunks);
  if(bytes.length<12||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw new Error('Provider did not return a WAV audio file.');
  return {value:bytes.toString('base64'),mimeType:'audio/wav'};
}
export async function synthesizeSpeech(vars,{task=runTask,audio=fetchProviderAudio}={}){
  const parts=wordChunks(cleanSpeechText(vars.text,vars.language),30);
  if(!parts.length)throw Object.assign(new Error('No speakable words were supplied.'),{status:400});
  if(parts.length>12)throw Object.assign(new Error('This explanation is too long for speech. Use Explain simpler or shorten the sign text.'),{status:400});
  const clips=[];for(const text of parts){const result=await task('tts',{...vars,text});try{clips.push(await audio(result.value));}catch(e){throw contextualError(e,{stage:'audio_download',provider:'Speech audio delivery',recovery:'Speech generation completed, but its audio could not be retrieved. Read the caption or retry playback later.'});}}
  return {clips,provider:'AnuvaadHub / Bhashini',task:'tts'};
}
// Majority script of the letters: Devanagari -> hi, Telugu -> te, otherwise en.
const SCRIPTS=[['hi',/\p{Script=Devanagari}/gu],['te',/\p{Script=Telugu}/gu],['ta',/\p{Script=Tamil}/gu],['kn',/\p{Script=Kannada}/gu],['ml',/\p{Script=Malayalam}/gu],['bn',/\p{Script=Bengali}/gu],['gu',/\p{Script=Gujarati}/gu],['pa',/\p{Script=Gurmukhi}/gu],['or',/\p{Script=Oriya}/gu],['en',/\p{Script=Latin}/gu]];
export function detectScript(text){
  const s=String(text||'');let best='en',most=0;
  for(const [code,re] of SCRIPTS){const n=(s.match(re)||[]).length;if(n>most){best=code;most=n;}}
  return best;
}
export async function explainWithTranslation(vars,{providers,task=runTask,reason:reasonFn=reason,env=process.env,transport}={}){
  const source=vars.language||'en';providers ||= await readProviders();
  const scene=String(vars.scene||'').trim().slice(0,2000);
  const base=await baselineExplain(vars,{providers,task});
  if(scene&&String(vars.text||'').trim().length<3){
    const labels={en:['Pictorial sign','No readable words were identified. The photo description explains the visible symbols.'],hi:['चित्र वाला संकेत','पढ़ने योग्य शब्द नहीं मिले। फोटो का विवरण दिखाई देने वाले चिन्हों को समझाता है।'],te:['చిత్ర సూచిక','చదవగల పదాలు గుర్తించబడలేదు. ఫోటో వివరణ కనిపించే చిహ్నాలను వివరిస్తుంది.']};
    const [title,point]=labels[source]||labels.en;Object.assign(base,{title,points:[point],needsConfirmation:!vars.confirmed});
  }
  if(vars.demo)base.translation=`Example text · ${base.translation}`;
  const config=llmConfig(env);
  if(!config.configured||(String(vars.text||'').trim().length<3&&!scene))return base;
  const label=`LLM · ${config.label} + rule baseline`;
  try{
    const destination=String(vars.destination||'').trim().slice(0,200);
    const question=`Explain in plain words what this sign tells a person who cannot read it.${destination?` The person wants to go to "${destination}"; say whether that name appears on the sign.`:''}`;
    const {answer}=await reasonFn({signText:String(vars.text||'').slice(0,6000),question,simple:Boolean(vars.simple),scene,now:vars.now},{env,...(transport?{transport}:{})});
    if(source==='en')return {...base,aiSummary:answer,aiSummaryLanguage:'en',engine:label};
    const pivot=selectModel(providers,'translation',{source:'en',target:source})?.url;
    if(!pivot)return {...base,aiSummary:answer,aiSummaryLanguage:'en',engine:label,warning:[base.warning,'AI summary is in English because translation is not connected.'].filter(Boolean).join(' ')};
    try{return {...base,aiSummary:await translateText(answer,'en',source,{task}),aiSummaryLanguage:source,engine:label};}
    catch(e){return {...base,aiSummary:answer,aiSummaryLanguage:'en',engine:label,warning:[base.warning,contextualError(e,{stage:'translation',provider:'Bhashini translation'}).message,'AI summary is shown in English.'].filter(Boolean).join(' ')};}
  }catch(e){
    return {...base,warning:[base.warning,contextualError(e,{stage:'ai',provider:'AI reasoning'}).message,'AI summary is unavailable; showing the rule-based explanation.'].filter(Boolean).join(' ')};
  }
}
async function baselineExplain(vars,{providers,task}){
  const source=vars.language||'en';
  if(source==='en')return {...explainSign(vars),engine:'Rule-based baseline',translation:'Not needed'};
  // The sign's language comes from its script, not the reader's language: an English board read by a Hindi speaker.
  const raw=String(vars.text||'').slice(0,6000),signLang=detectScript(raw),destLang=detectScript(vars.destination);
  const has=(s,t)=>s===t||Boolean(selectModel(providers,'translation',{source:s,target:t})?.url);
  const ready=has(signLang,'en')&&has(destLang,'en')&&has('en',source);
  if(!ready)return {...explainSign(vars),engine:'Rule-based baseline',translation:'Not connected; original sign text is not translated'};
  try{
    const text=await translateText(raw,signLang,'en',{task});
    const destination=vars.destination?await translateText(String(vars.destination).slice(0,200),destLang,'en',{task}):'';
    const baseline=explainSign({...vars,text,destination,language:'en'});
    const title=await translateText(baseline.title,'en',source,{task});
    // Keep observed words verbatim: translating them twice can change a direction or place name.
    const points=[explainSign(vars).points[0]];for(const point of baseline.points.slice(1))points.push(await translateText(point,'en',source,{task}));
    // Caution stays in reviewed local language wording rather than an unverified model paraphrase.
    return {...baseline,title,points,caution:explainSign({...vars}).caution,engine:'Rule-based baseline',translation:'Live AnuvaadHub translation'};
  }catch(e){
    return {...explainSign(vars),engine:'Rule-based baseline',translation:'Live translation failed; original sign text is not translated',warning:contextualError(e,{stage:'translation',provider:'Bhashini translation'}).message};
  }
}
