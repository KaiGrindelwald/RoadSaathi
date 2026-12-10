import {Capacitor,registerPlugin} from '@capacitor/core';
import {Camera,CameraSource,CameraResultType} from '@capacitor/camera';
import {App} from '@capacitor/app';
import {configureBackend,backendOrigin,setSession} from './api-config.js';
import {cancelRequests} from './api-client.js';
import {$,notify,usePhoto,stopSpeech,refreshServices} from './app.js';

if(Capacitor.isNativePlatform()){
  globalThis.RoadSaathiNativeSpeech=registerPlugin('DeviceSpeech');
  globalThis.RoadSaathiNativeSpeech.addListener('playbackState',({playing})=>document.dispatchEvent(new CustomEvent('roadsaathi:playback',{detail:playing})));
  document.body.classList.add('android-app');
  $('connection').textContent='Android app · bundled interface';
  const setup=document.createElement('dialog');setup.id='backendSetup';setup.setAttribute('aria-labelledby','backendTitle');
  setup.innerHTML='<h2 id="backendTitle">Backend setup</h2><p>The interface and phrase text work without a server. OCR, translation and AI require your HTTPS backend. A laptop tunnel works only while the laptop is running.</p><form><label for="backendUrl">HTTPS backend address</label><input id="backendUrl" type="url" placeholder="https://api.example.org" required><label for="accessCode">Server access code</label><input id="accessCode" type="password" autocomplete="off"><p id="backendMessage" role="status"></p><div class="row"><button type="submit">Connect</button><button type="button" id="backendClose">Close</button></div></form>';
  document.body.append(setup);
  const button=document.createElement('button');button.type='button';button.textContent='Backend setup';$('backendControls').append(button);
  function openSetup(){$('backendUrl').value=backendOrigin();setup.showModal();$('backendUrl').focus();}
  button.onclick=openSetup;$('backendClose').onclick=()=>setup.close();setup.addEventListener('close',()=>button.focus());
  setup.querySelector('form').onsubmit=async event=>{
    event.preventDefault();const submit=setup.querySelector('[type="submit"]');submit.disabled=true;
    try{
      cancelRequests();configureBackend($('backendUrl').value.trim());
      const {requestApi}=await import('./api-client.js');
      if($('accessCode').value){const response=await requestApi('/api/session',{code:$('accessCode').value});setSession(response.token);}
      $('accessCode').value='';
      await requestApi('/api/status',undefined,{timeout:15000});await refreshServices();setup.close();notify('Backend connected. Model services are configured, but not yet verified.');
    }catch(error){$('backendMessage').textContent=error.message;}
    finally{submit.disabled=false;}
  };
  if(!backendOrigin())notify('Set up your HTTPS backend in Settings to use online features.');

  async function acceptPhoto(result){
    if(!result?.webPath)throw new Error('Camera returned no image. Please try again.');
    const response=await fetch(result.webPath);if(!response.ok)throw new Error('The selected image could not be opened. Select it again.');
    const bitmap=await createImageBitmap(await response.blob(),{imageOrientation:'from-image'});
    const scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.85));if(!blob)throw new Error('Could not prepare the image. Try another photo.');
    try{await usePhoto(new File([blob],'sign.jpg',{type:'image/jpeg'}));}
    finally{if(result.path)globalThis.RoadSaathiNativeSpeech.discardPhoto({path:result.path}).catch(()=>{});}
  }
  async function takePhoto(source){
    stopSpeech();document.dispatchEvent(new Event('roadsaathi:interrupt'));notify('Opening photo picker…');
    try{await acceptPhoto(await Camera.getPhoto({source,resultType:CameraResultType.Uri,quality:85,width:2000,height:2000,correctOrientation:true,saveToGallery:false}));}
    catch(error){notify(/cancel/i.test(error.message)?'Photo selection cancelled. Your previous sign is unchanged.':`Camera/photo picker: ${error.message}. Try again, or enable the permission in Android Settings → Apps → RoadSaathi → Permissions.`);}
  }
  $('openCamera').onclick=()=>takePhoto(CameraSource.Camera);$('choosePhoto').onclick=()=>takePhoto(CameraSource.Photos);
  $('readbackRetake').onclick=()=>takePhoto(CameraSource.Camera);
  App.addListener('appRestoredResult',async result=>{if(result.pluginId==='Camera'&&result.success)try{await acceptPhoto(result.data);}catch(error){notify(error.message);}});
  App.addListener('appStateChange',({isActive})=>{if(!isActive){cancelRequests();stopSpeech();document.dispatchEvent(new Event('roadsaathi:interrupt'));}else notify('App resumed. Check the connection before retrying interrupted requests.');});
  App.addListener('backButton',()=>{
    const modal=document.activeElement?.closest('dialog[open]')||[...document.querySelectorAll('dialog[open]')].at(-1);
    if(modal){modal.close();return;}
    if(document.activeElement?.matches('input,textarea'))document.activeElement.blur();else if(!globalThis.RoadSaathiNavigation?.back())App.minimizeApp();
  });
  document.addEventListener('focusin',event=>{if(event.target.matches('input,textarea'))setTimeout(()=>event.target.scrollIntoView({block:'center',behavior:'auto'}),300);});

}
