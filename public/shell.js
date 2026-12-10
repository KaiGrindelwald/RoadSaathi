import {uiText} from './ui-copy.js';
import {cancelRequests} from './api-client.js';
import './journey-ui.js';
import {encodeSavedText,decodeSavedText} from './journey-state.js';
import {journeyText} from './journey-copy.js';
const $=id=>document.getElementById(id),lang=()=>$('language').value;
let screen='read',readStep='home',focusBeforeMessage=null,speechActive=false;
export function localizeShell(){document.querySelectorAll('[data-ui]').forEach(n=>{if(n.dataset.ui!=='languageShort')n.textContent=uiText(n.dataset.ui,lang());});$('changeLanguage').textContent=$('language').selectedOptions[0]?.textContent||'English';$('stop').hidden=$('audio').paused;for(const option of $('speed').options){option.textContent=({en:{'0.8':'Slow','1':'Normal','1.2':'Fast'},hi:{'0.8':'धीरे','1':'सामान्य','1.2':'तेज़'},te:{'0.8':'నెమ్మదిగా','1':'సాధారణం','1.2':'వేగంగా'}}[lang()]||{'0.8':'Slow','1':'Normal','1.2':'Fast'})[option.value];}}
export function showScreen(next,{focus=true}={}){
 if(!['read','talk','settings'].includes(next))return;
 if(screen!==next){document.dispatchEvent(new Event('roadsaathi:interrupt'));cancelRequests();}
 screen=next;for(const name of ['read','talk','settings'])$(name+'Screen').hidden=name!==next;
 document.querySelectorAll('[data-screen]').forEach(n=>{if(n.dataset.screen===next)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');});
 if(focus){$(next==='read'?(readStep==='home'?'readTitle':readStep==='capture'?'captureTitle':'output-title'):next+'Title').focus();window.scrollTo(0,0);}
}
export function showRead(step,{focus=true}={}){readStep=step;for(const [id,key] of [['readHome','home'],['captureScreen','capture'],['resultScreen','result']])$(id).hidden=step!==key;showScreen('read',{focus});}
export function backInApp(){if(screen!=='read'){showScreen('read');return true;}if(readStep!=='home'){showRead('home');return true;}return false;}
globalThis.RoadSaathiNavigation={showScreen,showRead,back:backInApp};
for(const n of document.querySelectorAll('[data-screen]'))n.onclick=()=>showScreen(n.dataset.screen);
$('changeLanguage').onclick=()=>{showScreen('settings');$('language').focus();};
document.querySelector('.brand').onclick=e=>{e.preventDefault();showRead('home');};
for(const id of ['captureBack','resultBack','readAnother'])$(id).onclick=()=>showRead('home');
$('continueReading').onclick=()=>showRead($('result').hidden?'capture':'result');
$('enterText').onclick=()=>{showRead('capture');$('signText').focus();};
$('choosePhoto').onclick=()=>{$('photo').click();};
$('openCamera').onclick=()=>{const guided=$('guidedCamera');if(guided)guided.click();else{$('cameraPhoto')?.click();}};
$('correctReading').onclick=()=>{showRead('capture');$('signText').focus();};
$('openQuestion').onclick=()=>{$('ask-root').hidden=false;$('ask-input')?.focus();};
function askSomeone(){const question=$('ask-input')?.value.trim()||'';showScreen('talk');document.dispatchEvent(new CustomEvent('roadsaathi:talk-sign',{detail:{text:$('signText').value,destination:$('destination').value,question}}));}
for(const id of ['reviewAskSomeone','resultAskSomeone','talkSign'])$(id).onclick=askSomeone;
$('readbackEdit').addEventListener('click',()=>{$('textEditor').hidden=false;$('signText').focus();});
// Preserve correction in the review; accepting a reading never modifies confirmed.
document.querySelectorAll('[data-sample]').forEach(b=>b.addEventListener('click',()=>showRead('capture')));
$('photo').addEventListener('change',()=>{if($('photo').files.length)showRead('capture');});
// Keep details and developer evidence out of the essential answer.
const details=document.createElement('details');details.innerHTML='<summary data-ui="details">More details</summary>';
$('audio').before(details);details.append($('detailsHeading'),$('points'),$('simpler'));
const fullCaution=document.createElement('p');fullCaution.id='fullCaution';details.append(fullCaution);
const resultActions=$('result').querySelector('.actions');$('aiLead').after(resultActions);
const retranslate=document.createElement('button');retranslate.id='translateReading';retranslate.hidden=true;retranslate.onclick=()=>{$('understand').click();};$('aiLead').before(retranslate);
$('photo').closest('label').hidden=true;
$('source').remove();const source=document.createElement('p');source.id='source';$('developerSettings').prepend(source);
$('ask-root').hidden=true;
const captureFile=document.createElement('input');captureFile.id='cameraPhoto';captureFile.type='file';captureFile.accept='image/jpeg,image/png';captureFile.setAttribute('capture','environment');captureFile.hidden=true;document.body.append(captureFile);
// Combinable preferences; legacy support is only a compatibility bridge, never a medical inference.
const STORE='roadsaathi-interaction-preferences';let preferences={};try{preferences=JSON.parse(localStorage.getItem(STORE)||'{}');}catch{}
for(const [id,cls] of [['readAloud',null],['preferTyping','prefer-typing'],['largerControls','motor-assist'],['reducedMotion','reduced-motion']]){
 $(id).checked=Boolean(preferences[id]);if(cls)document.body.classList.toggle(cls,$(id).checked);
 $(id).onchange=()=>{preferences[id]=$(id).checked;try{localStorage.setItem(STORE,JSON.stringify(preferences));}catch{}if(cls)document.body.classList.toggle(cls,$(id).checked);if(id==='readAloud')$('support').value=$(id).checked?'visual':'standard';};
}
$('saveSign').onclick=()=>{if(!$('signText').value.trim())return;try{localStorage.setItem('roadsaathi-saved-text',encodeSavedText($('signText').value));$('savedStatus').textContent=uiText('savedOk',lang());}catch{$('savedStatus').textContent='Storage unavailable. Your text is still here.';}};
$('loadSign').onclick=()=>{const saved=decodeSavedText(localStorage.getItem('roadsaathi-saved-text'));if(!saved){$('savedStatus').textContent=uiText('noSaved',lang());return;}$('signText').value=saved.text;$('signText').dispatchEvent(new Event('input'));$('savedReadingNote').textContent=journeyText('saved',lang())+' '+(saved.savedAt?new Date(saved.savedAt).toLocaleDateString(lang()):journeyText('unknownDate',lang()));$('savedReadingNote').hidden=false;showRead('capture');$('signText').focus();};
$('deleteSign').onclick=()=>{localStorage.removeItem('roadsaathi-saved-text');$('savedStatus').textContent=uiText('deleted',lang());};
$('language').addEventListener('change',localizeShell);
$('cancelTask').onclick=()=>{cancelRequests();document.dispatchEvent(new Event('roadsaathi:interrupt'));$('notice').textContent=uiText('cancelled',lang());$('cancelTask').hidden=true;};
document.addEventListener('roadsaathi:requests',e=>{$('cancelTask').hidden=e.detail===0;});
const resultObserver=new MutationObserver(()=>{if(!$('result').hidden){$('originalReading').textContent=$('signText').value||$('sceneText').textContent;$('ask-root').hidden=true;$('continueReading').hidden=false;showRead('result');}});resultObserver.observe($('result'),{attributes:true,attributeFilter:['hidden']});
document.addEventListener('roadsaathi:photo-selected',()=>{showRead('capture');$('continueReading').hidden=false;});
document.addEventListener('roadsaathi:ready',()=>{localizeShell();$('support').value=$('readAloud').checked?'visual':'standard';});
for(const type of ['play','pause','ended'])$('audio').addEventListener(type,()=>{$('listen').hidden=!$('audio').paused;$('stop').hidden=$('audio').paused;});
function playbackChanged(playing){speechActive=playing;$('listen').hidden=playing;$('stop').hidden=!playing;if($('messageDialog').open)$('messagePlay').textContent=playing?({en:'Stop audio',hi:'आवाज़ रोकें',te:'ఆడియో ఆపండి'})[lang()]||'Stop audio':uiText('play',lang());}
document.addEventListener('roadsaathi:playback',e=>playbackChanged(e.detail));
for(const type of ['play','pause','ended'])document.addEventListener(type,e=>{if(e.target.tagName==='AUDIO')playbackChanged(type==='play');},true);
const messageNotice=document.createElement('p');messageNotice.id='messageNotice';messageNotice.className='message-language-note';$('messageLanguage').after(messageNotice);
const editMessage=document.createElement('button');editMessage.id='messageEdit';editMessage.type='button';$('messageDone').before(editMessage);
export function showMessage({text,original='',language='',notice='',play,reply,edit}){
 focusBeforeMessage=document.activeElement;
 $('messageText').textContent=text;$('messageText').lang=language;
 $('messageLanguage').textContent=language==='hi'?'हिन्दी':language==='te'?'తెలుగు':language==='en'?'English':language;
 $('messageOriginal').textContent=original;
 messageNotice.textContent=notice;messageNotice.hidden=!notice;
 editMessage.hidden=!edit;editMessage.textContent=journeyText('editPhrase',lang());editMessage.onclick=()=>{focusBeforeMessage=null;$('messageDialog').close();edit?.();};
 $('messageOriginal').parentElement.hidden=!original||original===text;
 $('messagePlay').onclick=()=>{if(speechActive)document.dispatchEvent(new Event('roadsaathi:stop-playback'));else play?.();};
 $('messagePlay').hidden=!play;$('messagePlay').textContent=uiText('play',lang());
 $('messageReply').onclick=()=>{focusBeforeMessage=null;$('messageDialog').close();reply?.();};
 $('messageReply').hidden=!reply;
 $('messageDone').onclick=()=>$('messageDialog').close();
 if(!$('messageDialog').open)$('messageDialog').showModal();$('messageDone').focus();
}
$('messageDialog').addEventListener('close',()=>{document.dispatchEvent(new Event('roadsaathi:stop-playback'));focusBeforeMessage?.focus();});
const preview=document.createElement('button');preview.id='preferencePreview';preview.type='button';preview.textContent=journeyText('preview',lang());$('reducedMotion').closest('label').after(preview);
preview.onclick=()=>showMessage({text:journeyText('previewText',lang()),language:lang(),play:()=>document.dispatchEvent(new Event('roadsaathi:preview-speech'))});
$('language').addEventListener('change',()=>{preview.textContent=journeyText('preview',lang());});
document.addEventListener('roadsaathi:show-message',e=>showMessage(e.detail));
localizeShell();
