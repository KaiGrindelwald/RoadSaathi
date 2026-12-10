export const isNative=()=>Boolean(globalThis.Capacitor?.isNativePlatform?.());
let session='';
let backend='';
try{backend=globalThis.localStorage?.getItem('roadsaathi-backend')||'';}catch{}
export function validateBackend(value){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('Enter an HTTPS backend origin, for example https://api.example.org. Phone localhost is not your laptop.');
  return url.origin;
}
export const backendOrigin=()=>backend;
export function configureBackend(value){backend=validateBackend(value);session='';globalThis.localStorage?.setItem('roadsaathi-backend',backend);}
export function setSession(value){session=value||'';}
export const authHeaders=()=>session?{Authorization:`Bearer ${session}`} : {};
export function resolveApi(route){
  if(!isNative()&&/^https?:\/\//.test(route)&&new URL(route).pathname.startsWith('/api/'))return route;
  if(!route.startsWith('/api/'))throw new Error('Only RoadSaathi API routes are allowed.');
  if(!isNative())return route;
  if(!backend)throw Object.assign(new Error('Online services need a backend. Open Backend setup and enter its HTTPS address. No model call was made.'),{diagnostic:{stage:'backend_configuration',requestAttempted:false}});
  return new URL(route,backend).href;
}
