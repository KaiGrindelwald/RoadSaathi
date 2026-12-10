import {logDiagnostic} from './diagnostic-log.js';
import {resolveApi,authHeaders} from './api-config.js';
import {createEpoch} from './journey-state.js';
const activeRequests=new Set();
const epoch=createEpoch();
export const taskTicket=epoch.capture;
export const isCurrentTask=epoch.current;
const pendingTasks=new Set();
const announcePending=()=>{if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('roadsaathi:requests',{detail:pendingTasks.size}));};
export function cancelRequests(){epoch.invalidate();for(const controller of activeRequests)controller.abort();}
export const record=detail=>{logDiagnostic(detail);if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('service-diagnostic',{detail}));};
export async function requestApi(url,data,{transport=fetch,timeout=180000}={}){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);let requestId,httpStatus;
  activeRequests.add(controller);
  if(data!==undefined){pendingTasks.add(controller);announcePending();}
  try{
    const endpoint=resolveApi(url);
    let response;try{response=await transport(endpoint,{headers:{...authHeaders(),...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)}),signal:controller.signal});}catch(e){throw Object.assign(new Error(e.name==='AbortError'?'The request was interrupted or timed out. The server may already have contacted a model; its outcome is unknown. Keep your input and check the connection before retrying.':'Could not reach the backend. Check its HTTPS address and connection. Whether a model was called could not be confirmed.'),{diagnostic:{stage:'browser_connection',requestAttempted:null}});}
    requestId=response.headers.get('X-Request-Id');httpStatus=response.status;
    let result;try{result=await response.json();}catch{throw Object.assign(new Error(`The app server returned an unreadable response (HTTP ${response.status}). This is a server/connection problem; provider-call status is unknown. Keep your input and restart or check the server.`),{status:response.status,diagnostic:{stage:'server_response',requestAttempted:null}});}
    if(!response.ok){const message=response.status===405?'The running backend does not support this operation (HTTP 405). Restart the server with the latest code; this request did not reach a model through this route.':result.error||`The app server rejected the request (HTTP ${response.status}). Keep your input; provider-call status is unknown.`;throw Object.assign(new Error(message),{status:response.status,diagnostic:result.diagnostic,diagnostics:result.diagnostics});}
    if(controller.signal.aborted)throw Object.assign(new Error('Request cancelled. Your input is still here.'),{cancelled:true});
    if(data!==undefined)record({route:url,requestId,httpStatus,status:result.warning?'fallback/warning':'completed',message:result.warning||'App server completed the operation.',diagnostics:result.diagnostics||[result.diagnostic].filter(Boolean),resultCharacters:typeof result.value==='string'?result.value.length:undefined,confidence:result.confidence});
    return result;
  }catch(e){if(controller.signal.aborted)e.cancelled=true;record({route:url,requestId,httpStatus,status:'failed',message:e.message,diagnostics:e.diagnostics||[e.diagnostic].filter(Boolean)});throw e;}finally{clearTimeout(timer);activeRequests.delete(controller);pendingTasks.delete(controller);announcePending();}
}
