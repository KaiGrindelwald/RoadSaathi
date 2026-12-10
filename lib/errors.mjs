export function serviceError({stage='server',provider='Application',model,code='PROCESSING_FAILED',status=502,requestAttempted=null,providerResponded=false,message,recovery='Keep your input and try again, or use typed text.'}){
  const evidence=requestAttempted===false?'No provider API call was made.':providerResponded?'The provider received the request and responded.':requestAttempted===true?'A provider request was attempted; receipt by the provider could not be confirmed.':'Provider-call status is unknown.';
  const detail={stage,provider,...(model?{model}:{}),code,requestAttempted,providerResponded,recovery};
  return Object.assign(new Error(`${provider}${model?' / '+model:''} — ${message} ${evidence} ${recovery}`),{status,detail});
}
export function contextualError(error,context={}){
  if(error.detail)return error;
  const validation=error.status===400||error.status===413,quota=error.status===429;
  return serviceError({...context,status:error.status||502,code:validation?'INVALID_INPUT':quota?'LOCAL_LIMIT':error.status===503?'NOT_CONFIGURED':'PROCESSING_FAILED',requestAttempted:validation||quota||error.status===503?false:context.requestAttempted??null,message:error.message||'Processing failed.'});
}
export function remoteHttpError(status,context){
  const reason=status===401||status===403?'Access was rejected. The token may be expired, missing approval, or invalid.':status===429?'The provider rate limit was reached.':status>=500?'The provider service failed while handling the request.':'The provider rejected this request.';
  return serviceError({...context,status:status===429?429:502,code:'PROVIDER_HTTP_'+status,requestAttempted:true,providerResponded:true,message:`Provider returned HTTP ${status}. ${reason}`,recovery:status===401||status===403?'Check model approval and server-side credentials.':status===429?'Wait for the allowance to reset; use cached results or typed input. No automatic retry.':'Try a clearer input or retry once later. No automatic retry.'});
}
export function transportError(error,context){
  const timeout=['TimeoutError','AbortError'].includes(error.name);
  return serviceError({...context,code:timeout?'PROVIDER_TIMEOUT':'PROVIDER_CONNECTION',status:timeout?504:502,requestAttempted:true,message:timeout?'The provider request timed out.':'The server could not obtain a response from the provider.',recovery:'Check internet access or provider availability. Keep your input; no automatic retry.'});
}
export function errorPayload(error){
  if(error.detail)return {error:error.message,diagnostic:error.detail,...(error.diagnostics?{diagnostics:error.diagnostics}:{})};
  if(error.status===400||error.status===413)return {error:`Input rejected: ${error.message} No model API call was made for this request.`,diagnostic:{stage:'validation',code:'INVALID_INPUT',requestAttempted:false}};
  return {error:error.code==='ENOENT'?'The requested resource was not found.':'The application could not complete this operation. Keep your input and retry; provider-call status is unknown.',diagnostic:{stage:'server',code:error.code==='ENOENT'?'NOT_FOUND':'INTERNAL_ERROR',requestAttempted:null}};
}
