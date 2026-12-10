// RoadSaathi service worker: offline app shell only. API traffic is never cached.
const VERSION='roadsaathi-shell-v17-complete-journeys';
const SHELL=['/','/index.html','/style.css','/shell.js','/journey-ui.js','/journey-copy.js','/journey-state.js','/ui-copy.js','/app.js','/api-client.js','/api-config.js','/device-speech.js','/bundled-samples.js','/diagnostic-log.js','/ocr-feedback.js','/recorder.js','/ocr-preparation.js','/viewfinder.js','/languages.js','/ask.js','/ask.css','/interpreter.js','/interpreter.css','/condition.js','/condition-logic.js','/condition.css','/output.css','/mobile.css','/pwa.js','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/maskable-512.png'];

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    // allSettled: a missing or not-yet-written file must not block installation.
    await Promise.allSettled(SHELL.map(url=>cache.add(new Request(url,{cache:'reload'}))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(n=>n!==VERSION).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});

// Fresh modules first: a cached dependency must not break a newly updated importer.
// Offline fallback keeps the last successfully fetched app assets available.
const networkFirstAsset=async request=>{
  const cache=await caches.open(VERSION);
  try{
    const res=await fetch(new Request(request,{cache:'no-cache'}));
    if(res.ok&&res.type==='basic')await cache.put(request,res.clone());
    return res;
  }catch{
    return (await cache.match(request))||Response.error();
  }
};

const networkFirstNavigation=async request=>{
  const cache=await caches.open(VERSION);
  try{
    const res=await fetch(request);
    if(res.ok&&res.type==='basic')cache.put('/index.html',res.clone());
    return res;
  }catch{
    return (await cache.match('/index.html'))||(await cache.match('/'))||Response.error();
  }
};

self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET')return; // POST and everything else go straight to the network.
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  // NETWORK-ONLY: API responses (OCR, translation, speech, budget) are never read from or written to a cache.
  if(url.pathname.startsWith('/api/')){event.respondWith(fetch(request));return;}
  if(request.mode==='navigate'){event.respondWith(networkFirstNavigation(request));return;}
  event.respondWith(networkFirstAsset(request));
});
