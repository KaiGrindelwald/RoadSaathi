import {cancelRequests} from './api-client.js';
import {journeyText as t} from './journey-copy.js';
const $=id=>document.getElementById(id),lang=()=>$('language').value;
const controls=document.createElement('div');controls.className='activity-controls';
const stop=document.createElement('button');stop.id='stopActivity';stop.type='button';stop.onclick=()=>{cancelRequests();document.dispatchEvent(new Event('roadsaathi:interrupt'));$('notice').textContent=t('kept',lang());};
const status=document.createElement('p');status.id='activityStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
controls.append(stop,$('cancelTask'),status);document.querySelector('.app-bar').after(controls);
let slowTimer;
document.addEventListener('roadsaathi:requests',e=>{clearTimeout(slowTimer);status.textContent=e.detail?t('waiting',lang()):'';if(e.detail)slowTimer=setTimeout(()=>{status.textContent=t('slow',lang());},10000);});
const summary=document.createElement('aside');summary.id='taskSummary';summary.className='task-summary';summary.hidden=true;summary.setAttribute('aria-label','Current task');$('workspace').prepend(summary);
let lastQuestion='';
function update(){const parts=[];const destination=$('destination').value.trim(),reading=$('signText').value.trim();if(destination)parts.push(`${t('goal',lang())}: ${destination}`);if(lastQuestion)parts.push(`${t('question',lang())}: ${lastQuestion}`);else if(reading)parts.push(`${t('reading',lang())}: ${reading.slice(0,160)}${reading.length>160?'…':''}`);summary.textContent=parts.join(' · ');summary.hidden=!parts.length||!$('settingsScreen').hidden;}
for(const id of ['destination','signText'])$(id).addEventListener('input',update);
document.addEventListener('roadsaathi:question',e=>{lastQuestion=e.detail;update();});
document.addEventListener('roadsaathi:reading-changed',()=>{lastQuestion='';update();});
document.addEventListener('roadsaathi:reading-ready',update);
new MutationObserver(update).observe($('settingsScreen'),{attributes:true,attributeFilter:['hidden']});
function localize(){stop.textContent=t('stop',lang());update();}
$('language').addEventListener('change',()=>{cancelRequests();document.dispatchEvent(new Event('roadsaathi:interrupt'));localize();});
document.addEventListener('roadsaathi:ready',localize);localize();
