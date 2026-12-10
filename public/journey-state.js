// Shared data primitives; no synthetic provider behavior.
export function createEpoch(){let value=0;return {capture:()=>value,invalidate:()=>++value,current:ticket=>ticket===value};}
export function encodeSavedText(text,now=new Date()){return JSON.stringify({version:1,text:String(text).slice(0,6000),savedAt:now.toISOString()});}
export function decodeSavedText(raw){if(!raw)return null;try{const value=JSON.parse(raw);if(value?.version===1&&typeof value.text==='string')return {text:value.text.slice(0,6000),savedAt:Number.isFinite(Date.parse(value.savedAt))?value.savedAt:null};}catch{}return {text:String(raw).slice(0,6000),savedAt:null};}
