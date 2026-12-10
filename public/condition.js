// Optional setup, with user-selected, combinable preferences. No condition inference.
import {$,language} from './app.js';
import {showScreen} from './shell.js';
import {uiText} from './ui-copy.js';
const key='roadsaathi-preference-setup-v2';
if(!localStorage.getItem(key)){
 const box=document.createElement('dialog');box.id='preferenceSetup';box.setAttribute('aria-labelledby','setupTitle');
 const title=document.createElement('h2');title.id='setupTitle';title.textContent=uiText('setupTitle',language());
 const hint=document.createElement('p');hint.textContent=uiText('setupHint',language());
 const choose=document.createElement('button');choose.textContent=uiText('setup',language());
 const skip=document.createElement('button');skip.textContent=uiText('notNow',language());
 box.append(title,hint,choose,skip);$('condition-root').append(box);
 choose.onclick=()=>{box.close();showScreen('settings');};skip.onclick=()=>box.close();
 box.addEventListener('close',()=>{localStorage.setItem(key,'done');$('readTitle').focus();});
 // No forced modal on launch: the optional setup is an ordinary secondary action.
 const open=document.createElement('button');open.id='optionalSetup';open.textContent=uiText('setup',language());open.onclick=()=>{box.showModal();skip.focus();};$('readHome').append(open);
 $('language').addEventListener('change',()=>{open.textContent=uiText('setup',language());choose.textContent=open.textContent;skip.textContent=uiText('notNow',language());title.textContent=uiText('setupTitle',language());hint.textContent=uiText('setupHint',language());});
}
$('signText').setAttribute('aria-keyshortcuts','Control+Enter');
$('signText').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('understand').click();}});
