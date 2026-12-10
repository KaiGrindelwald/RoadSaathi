import {randomBytes,timingSafeEqual} from 'node:crypto';
// A user-entered code is exchanged for a short-lived server-side session.
// No shared credential is built into the APK. Use TLS and rotate the server code.
export function createAccessGuard({env=process.env,now=()=>Date.now()}={}){
  const sessions=new Map(),rates=new Map();
  const publicMode=()=>env.PUBLIC_BACKEND==='true';
  function failure(res,status,message){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:message,diagnostic:{stage:'backend_access',requestAttempted:false,providerResponded:false}}));}
  function limited(key,limit,period){const time=now();const entries=(rates.get(key)||[]).filter(t=>t>time-period);if(entries.length>=limit)return true;entries.push(time);rates.set(key,entries);if(rates.size>10000)for(const [k,v] of rates)if(v.at(-1)<time-3600000)rates.delete(k);return false;}
  function originAllowed(req){
    const origin=req.headers.origin;if(!origin)return true;
    const allowed=new Set(['https://localhost',...(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)]);
    const host=req.headers.host;
    return allowed.has(origin)||origin===`https://${host}`||(!publicMode()&&origin===`http://${host}`);
  }
  function check(req,res,path){
    if(!path.startsWith('/api/'))return true;
    if(!originAllowed(req)){failure(res,403,'This app origin is not allowed by the backend. No model call was made.');return false;}
    if(req.headers.origin){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Expose-Headers','X-Request-Id');}
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'600'});res.end();return false;
    }
    if(!publicMode())return true;
    if(!env.APP_ACCESS_CODE||env.APP_ACCESS_CODE.length<16){failure(res,503,'Public backend access is not configured. The owner must set APP_ACCESS_CODE (at least 16 characters). No model call was made.');return false;}
    const ip=req.socket.remoteAddress||'unknown';
    if(limited(ip,120,60000)){failure(res,429,'Too many app requests. Wait a minute before retrying. No model call was made.');return false;}
    if(path==='/api/session')return true;
    const token=(req.headers.authorization||'').replace(/^Bearer /,'');
    const expires=sessions.get(token);if(!expires||expires<=now()){sessions.delete(token);failure(res,401,'Backend sign-in is required or expired. Open Backend setup and enter the server access code. No model call was made.');return false;}
    if(req.method==='POST'&&limited(`session:${token}`,12,60000)){failure(res,429,'Too many operations. Wait a minute before retrying. No model call was made.');return false;}
    return true;
  }
  function signIn(req,{code}={}){
    if(!publicMode())throw Object.assign(new Error('Access-code sessions are enabled only when PUBLIC_BACKEND=true.'),{status:400});
    const ip=req.socket.remoteAddress||'unknown';if(limited(`login:${ip}`,5,60000))throw Object.assign(new Error('Too many sign-in attempts. Wait one minute.'),{status:429});
    const actual=Buffer.from(typeof code==='string'?code:''),expected=Buffer.from(env.APP_ACCESS_CODE||'');
    if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw Object.assign(new Error('The backend access code is incorrect. No model call was made.'),{status:401});
    for(const [token,expires] of sessions)if(expires<=now())sessions.delete(token);
    const token=randomBytes(32).toString('hex');sessions.set(token,now()+2*3600000);return {token,expiresIn:7200};
  }
  return {check,signIn};
}
