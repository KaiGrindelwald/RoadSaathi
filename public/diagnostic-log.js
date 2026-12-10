// Log metadata only: never images, transcripts, credentials or model output.
export function diagnosticEntry({route,status,httpStatus,requestId,diagnostics=[],resultCharacters,confidence}){
  return {route,status,...(httpStatus!==undefined?{httpStatus}:{}),...(requestId?{requestId}:{}),
    diagnostics:diagnostics.filter(Boolean).map(d=>Object.fromEntries(['stage','provider','model','code','requestAttempted','providerResponded','recovery','inputPreparation'].filter(k=>d[k]!==undefined).map(k=>[k,d[k]]))),
    ...(resultCharacters!==undefined?{resultCharacters}:{}),...(confidence!==undefined?{confidence}:{})};
}
export function logDiagnostic(detail,logger=console){
  const level=detail.status==='failed'?'error':detail.status.includes('warning')?'warn':'info';
  logger[level]('[RoadSaathi service]',diagnosticEntry(detail));
}
