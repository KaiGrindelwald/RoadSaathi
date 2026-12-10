import {$,notify,language} from '/app.js';
import {isNative} from './api-config.js';

const text={
  en:{install:'Install app',insecure:'Camera and microphone are blocked because this page is not served over https or localhost. Open the app via https or localhost (see docs/phone-demo.md).',offline:'You are offline. Local OCR and examples still work while the laptop server runs; live Bhashini services need internet.',online:'Back online. Live Bhashini services are available again.'},
  hi:{install:'ऐप इंस्टॉल करें',insecure:'यह पेज https या localhost पर नहीं है, इसलिए कैमरा और माइक्रोफ़ोन बंद हैं। ऐप को https या localhost से खोलें (docs/phone-demo.md देखें)।',offline:'आप ऑफ़लाइन हैं। लैपटॉप सर्वर चलने तक लोकल OCR और उदाहरण काम करेंगे; लाइव Bhashini सेवाओं के लिए इंटरनेट चाहिए।',online:'फिर से ऑनलाइन। लाइव Bhashini सेवाएँ उपलब्ध हैं।'},
  te:{install:'యాప్ ఇన్‌స్టాల్ చేయండి',insecure:'ఈ పేజీ https లేదా localhost లో లేనందున కెమెరా, మైక్రోఫోన్ నిలిపివేయబడ్డాయి. యాప్‌ను https లేదా localhost ద్వారా తెరవండి (docs/phone-demo.md చూడండి).',offline:'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. ల్యాప్‌టాప్ సర్వర్ నడుస్తున్నంత వరకు లోకల్ OCR, ఉదాహరణలు పనిచేస్తాయి; లైవ్ Bhashini సేవలకు ఇంటర్నెట్ కావాలి.',online:'మళ్లీ ఆన్‌లైన్‌లో ఉన్నారు. లైవ్ Bhashini సేవలు అందుబాటులో ఉన్నాయి.'}
};
const t=key=>(text[language()]||text.en)[key];

if(!window.isSecureContext){
  notify(t('insecure'));
  $('connection').textContent='Insecure: no camera/mic';
}else if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){
  $('connection').textContent='Installed app';
}

if(!isNative()&&'serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.register('/sw.js').catch(()=>{/* the app works without offline caching */});
}

let deferredPrompt=null,installButton=null;
addEventListener('beforeinstallprompt',event=>{
  if(isNative())return;
  event.preventDefault();
  deferredPrompt=event;
  if(!installButton){
    installButton=document.createElement('button');
    installButton.type='button';
    installButton.id='installApp';
    installButton.className='install-app';
    installButton.onclick=async()=>{
      if(!deferredPrompt)return;
      const prompt=deferredPrompt;deferredPrompt=null;
      prompt.prompt();
      await prompt.userChoice.catch(()=>{});
      installButton.hidden=true;
    };
    document.querySelector('header').append(installButton);
  }
  installButton.textContent=t('install');
  installButton.hidden=false;
});
addEventListener('appinstalled',()=>{
  deferredPrompt=null;
  if(installButton)installButton.hidden=true;
  $('connection').textContent='Installed app';
});
$('language').addEventListener('change',()=>{if(installButton)installButton.textContent=t('install');});

const connectionCopy={en:{offline:'Offline. Interface, saved text and phrase text remain available. Server OCR, translation, speech recognition and AI need a reachable backend.',online:'Network connection restored. Backend and model availability have not been verified.'},hi:{offline:'ऑफ़लाइन। इंटरफ़ेस, सहेजा पाठ और वाक्य उपलब्ध हैं। OCR, अनुवाद, आवाज़ पहचान और AI के लिए सर्वर चाहिए।',online:'नेटवर्क वापस आया। सर्वर और मॉडल की उपलब्धता जाँची नहीं गई है।'},te:{offline:'ఆఫ్‌లైన్. ఇంటర్‌ఫేస్, సేవ్ చేసిన పాఠ్యం, పదబంధాలు అందుబాటులో ఉన్నాయి. OCR, అనువాదం, మాట గుర్తింపు, AIకి సర్వర్ అవసరం.',online:'నెట్‌వర్క్ తిరిగి వచ్చింది. సర్వర్, మోడళ్ల అందుబాటు ఇంకా నిర్ధారించలేదు.'}};
addEventListener('offline',()=>notify((connectionCopy[language()]||connectionCopy.en).offline));
addEventListener('online',()=>notify((connectionCopy[language()]||connectionCopy.en).online));
