import {isNative} from './api-config.js';
export async function deviceSpeak(text,language,rate=1){
  if(!isNative()||!globalThis.RoadSaathiNativeSpeech)return false;
  await globalThis.RoadSaathiNativeSpeech.speak({text,language,rate});return true;
}
export function stopDeviceSpeech(){globalThis.RoadSaathiNativeSpeech?.stop().catch(()=>{});}
