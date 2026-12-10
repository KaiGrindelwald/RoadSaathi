import {mkdir,access,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const root=new URL('../models/ocr/',import.meta.url);await mkdir(root,{recursive:true});
for(const language of ['eng','hin','tel']){
  const target=new URL(language+'.traineddata',root);try{await access(target);console.log(language+': already installed');continue;}catch{}
  const url=`https://cdn.jsdelivr.net/npm/@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`;
  const response=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!response.ok)throw new Error('OCR language download failed: '+language+' HTTP '+response.status);
  const compressed=Buffer.from(await response.arrayBuffer());if(compressed.length>20*1024*1024)throw new Error('Language download exceeds expected size.');
  const data=gunzipSync(compressed,{maxOutputLength:40*1024*1024});await writeFile(target,data);console.log(language+': installed local OCR data');
}
