import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {LANGUAGES,CORE_LANGUAGES} from '../public/languages.js';
const languages=Object.fromEntries(Object.entries(LANGUAGES).map(([code,l])=>[code,l.name]));
// extra: additional language codes (e.g. ['ta','kn']); each is imported only if translation both ways and TTS are approved.
export function selectAccess(rows,now=Date.now(),{extra=[]}={}){
  const usable=rows.filter(r=>r.status==='approved'&&r.access_token&&Date.parse(r.access_start_date)<=now&&Date.parse(r.access_end_date)>now);
  const selections=[];
  const choose=(task,key,name)=>{const row=usable.find(r=>r.model_name.trim()===name);if(!row)throw new Error('Missing approved model: '+name);const url=new URL(row.api_url);if(url.protocol!=='https:'||url.hostname!=='canvas.iiit.ac.in')throw new Error('Unexpected provider host for '+name);selections.push({task,key,row,variable:(task==='translation'?'MT':task.toUpperCase())+'_'+key.toUpperCase().replace('-','_')+'_TOKEN'});};
  for(const key of CORE_LANGUAGES){const language=languages[key];
    choose('ocr',key,key==='te'?'Bhaasha_OCR_Page_Level-Telugu':'Printed BhaashaOCR Page Level - '+language);
    choose('asr',key,'ASR_IITM_'+language);
    choose('tts',key,'IITM_TTS_'+language);
  }
  for(const language of ['hi','te'])for(const [source,target] of [['en',language],[language,'en']])choose('translation',source+'-'+target,'IndicTrans-v2-'+languages[source]+'-'+languages[target]);
  // Direct Indian-language pairs avoid the English pivot when approved; skip silently if absent.
  for(const [source,target] of [['hi','te'],['te','hi']])try{choose('translation',source+'-'+target,'IndicTrans-v2-'+languages[source]+'-'+languages[target]);}catch(e){if(!/Missing approved model/.test(e.message))throw e;}
  const has=name=>usable.some(r=>r.model_name.trim()===name);
  for(const code of extra){
    const name=languages[code];if(!name||CORE_LANGUAGES.includes(code))continue;
    const mt=[['en',code],[code,'en']].map(([s,t])=>['translation',`${s}-${t}`,`IndicTrans-v2-${languages[s]}-${languages[t]}`]);
    const needed=[...mt,['tts',code,`IITM_TTS_${name}`]];
    if(!needed.every(([,,model])=>has(model)))continue;
    for(const [task,key,model] of needed)choose(task,key,model);
    if(has(`ASR_IITM_${name}`))choose('asr',code,`ASR_IITM_${name}`);
  }
  return selections;
}
async function main(){
  const file=process.argv.slice(2).find(a=>!a.startsWith('--'));if(!file)throw new Error('Usage: node scripts/import-access.mjs <access-export.json> [--languages=ta,kn]');
  for(const file of ['.env','config/providers.local.json']){try{await access(file);throw new Error(file+' already exists; refusing to overwrite local credentials.');}catch(e){if(e.code!=='ENOENT')throw e;}}
  const rows=JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
  // Optional: --languages=ta,kn,mr adds extra languages when their models are approved.
  const extra=(process.argv.find(a=>a.startsWith('--languages='))||'').slice(12).split(',').map(x=>x.trim()).filter(Boolean);
  const selections=selectAccess(rows,Date.now(),{extra});
  const config={tasks:{}};const env=['# Local AnuvaadHub credentials. Never commit this file.'];
  for(const {task,key,row,variable} of selections){config.tasks[task]||={models:{}};config.tasks[task].models[key]={url:row.api_url,modelName:row.model_name,headers:{'access-token':'${ENV:'+variable+'}'}};if(/[\r\n]/.test(row.access_token))throw new Error('Invalid token format');env.push(variable+'='+JSON.stringify(row.access_token));}
  await mkdir('config',{recursive:true});await writeFile('.env',env.join('\n')+'\n',{mode:0o600});await writeFile('config/providers.local.json',JSON.stringify(config,null,2)+'\n',{mode:0o600});
  console.log('Configured '+selections.length+' approved models. Tokens were saved only in .env and were not printed.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
