import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const hour=60*60*1000;
export class CallBudget {
  constructor({file=null,limit=40,now=()=>Date.now()}={}){this.file=file instanceof URL?fileURLToPath(file):file;this.limit=limit;this.now=now;this.state={startedAt:now(),calls:{},cache:{}};this.pending=new Map();this.queue=Promise.resolve();this.ready=this.load();}
  async load(){if(!this.file)return;try{const state=JSON.parse(await readFile(this.file,'utf8'));if(!state.calls||!state.cache||!state.startedAt)throw new Error('invalid');this.state=state;}catch(e){if(e.code!=='ENOENT')throw new Error('Local API budget history is unreadable. Live calls are paused.');}}
  async locked(fn){const previous=this.queue;let release;this.queue=new Promise(r=>release=r);await previous;try{await this.ready;return await fn();}finally{release();}}
  async save(){if(!this.file)return;await mkdir(path.dirname(this.file),{recursive:true});await writeFile(this.file+'.tmp',JSON.stringify(this.state));await rename(this.file+'.tmp',this.file);}
  async run(model,key,operation,{ttl=hour}={}){
    if(this.pending.has(key))return {...await this.pending.get(key),cacheHit:true};
    const promise=(async()=>{
      const cached=await this.locked(async()=>{const now=this.now();const hit=this.state.cache[key];if(hit&&hit.expires>now)return hit.value;const calls=(this.state.calls[model]||[]).filter(t=>t>now-hour);if(calls.length>=this.limit)throw Object.assign(new Error(`Local hourly allowance reached for this model (${this.limit} calls). Use cached results or text input.`),{status:429});calls.push(now);this.state.calls[model]=calls;await this.save();return null;});
      if(cached)return {...cached,cacheHit:true};
      // Count failed remote attempts too; never retry automatically.
      const value=await operation();await this.locked(async()=>{const now=this.now();for(const [k,v] of Object.entries(this.state.cache))if(v.expires<=now)delete this.state.cache[k];this.state.cache[key]={expires:now+ttl,value};await this.save();});return {...value,cacheHit:false};
    })();
    this.pending.set(key,promise);try{return await promise;}finally{this.pending.delete(key);}
  }
  async summary(){return this.locked(()=>({limitPerModelPerHour:this.limit,trackingStartedAt:new Date(this.state.startedAt).toISOString(),models:Object.entries(this.state.calls).map(([model,calls])=>({model,used:calls.filter(t=>t>this.now()-hour).length})),note:'Counts only calls made by this app since tracking began; earlier tests and dashboard calls are not included.'}));}
}
export const providerBudget=new CallBudget({file:new URL('../.runtime/provider-budget.json',import.meta.url),limit:Math.min(40,Number(process.env.PROVIDER_CALLS_PER_HOUR)||40)});
