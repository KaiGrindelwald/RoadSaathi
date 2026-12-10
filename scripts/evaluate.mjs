// Sign-reading evaluation: local OCR vs the vision model on labelled photos.
// Usage: put JPG/PNG photos (< 5 MB) in eval/photos/, describe them in eval/labels.json
// (see eval/labels.example.json), then run `npm run eval`. Writes eval/results.json and docs/evaluation.md.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const normalize=text=>String(text||'').normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
// Character error rate: edit distance between normalised strings over the reference length.
export function cer(reference,hypothesis){
  const a=[...normalize(reference)],b=[...normalize(hypothesis)];
  if(!a.length)return b.length?1:0;
  let previous=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){
    const current=[i];
    for(let j=1;j<=b.length;j++)current[j]=Math.min(previous[j]+1,current[j-1]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));
    previous=current;
  }
  return Math.min(1,previous[b.length]/a.length);
}
const mean=list=>list.length?list.reduce((x,y)=>x+y,0)/list.length:null;
const pct=x=>x===null?'n/a':`${Math.round(x*100)}%`;
const secs=x=>x===null?'n/a':`${(x/1000).toFixed(1)} s`;

export function summarise(rows){
  const groups={};
  for(const row of rows)(groups[row.language]??=[]).push(row);
  const line=(name,list)=>{
    const ocr=list.filter(r=>r.ocr&&!r.ocr.error),vision=list.filter(r=>r.vision&&!r.vision.error);
    const readable=list.filter(r=>r.expectReadable!==false);
    return {name,photos:list.length,
      ocrCer:mean(ocr.filter(r=>r.expectReadable!==false).map(r=>r.ocr.cer)),ocrMs:mean(ocr.map(r=>r.ocr.ms)),
      visionCer:mean(vision.filter(r=>r.expectReadable!==false).map(r=>r.vision.cer)),visionMs:mean(vision.map(r=>r.vision.ms)),
      visionReadable:vision.length?vision.filter(r=>r.vision.readable).length/vision.length:null,
      retakeCaught:(()=>{const bad=vision.filter(r=>r.expectReadable===false);return bad.length?bad.filter(r=>!r.vision.readable).length/bad.length:null;})(),
      readableTotal:readable.length};
  };
  return [...Object.entries(groups).map(([lang,list])=>line(lang,list)),line('all',rows)];
}

async function main(){
  const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
  const labels=JSON.parse(await readFile(path.join(root,'eval/labels.json'),'utf8'));
  const {recognizeLocally,closeLocalOcr}=await import('../lib/local-ocr.mjs');
  const {describePhoto,visionConfig}=await import('../lib/vision.mjs');
  const useVision=visionConfig().configured;
  if(!useVision)console.log('Vision model not configured; evaluating local OCR only.');
  const rows=[];
  for(const item of labels){
    const image=(await readFile(path.join(root,'eval/photos',item.file))).toString('base64');
    const row={file:item.file,language:item.language,expected:item.text,expectReadable:item.expectReadable!==false,signType:item.signType||null};
    let started=Date.now();
    try{const r=await recognizeLocally({image,language:item.language});row.ocr={text:r.value,confidence:r.confidence,cer:cer(item.text,r.value),ms:Date.now()-started};}
    catch(e){row.ocr={error:e.message};}
    if(useVision){
      started=Date.now();
      try{const r=await describePhoto({image,language:'en'});row.vision={text:r.text,readable:r.readable,quality:r.quality,signType:r.signType,summary:r.summaryEnglish,cer:cer(item.text,r.text),ms:r.cached?null:Date.now()-started};}
      catch(e){row.vision={error:e.message};}
    }
    rows.push(row);console.log(`${item.file}: OCR CER ${row.ocr.cer?.toFixed(2)??row.ocr.error}${row.vision?` · vision CER ${row.vision.cer?.toFixed(2)??row.vision.error}`:''}`);
  }
  await closeLocalOcr();
  const summary=summarise(rows);
  await writeFile(path.join(root,'eval/results.json'),JSON.stringify({at:new Date().toISOString(),rows,summary},null,2));
  const table=['| Language | Photos | Local OCR CER | Local OCR time | Vision CER | Vision time | Vision says readable | Bad photos caught |','| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...summary.map(s=>`| ${s.name} | ${s.photos} | ${pct(s.ocrCer)} | ${secs(s.ocrMs)} | ${pct(s.visionCer)} | ${secs(s.visionMs)} | ${pct(s.visionReadable)} | ${pct(s.retakeCaught)} |`)];
  const detail=['| Photo | Expected | Local OCR | Vision |','| --- | --- | --- | --- |',...rows.map(r=>`| ${r.file} | ${r.expected.replace(/\n/g,' / ')} | ${r.ocr.error?`error: ${r.ocr.error}`:`${r.ocr.text.replace(/\n/g,' / ')} (${pct(r.ocr.cer)})`} | ${!r.vision?'n/a':r.vision.error?`error: ${r.vision.error}`:`${r.vision.text.replace(/\n/g,' / ')} (${pct(r.vision.cer)})`} |`)];
  await mkdir(path.join(root,'docs'),{recursive:true});
  await writeFile(path.join(root,'docs/evaluation.md'),`# Sign-reading evaluation\n\nRun ${new Date().toISOString()} with \`npm run eval\`. CER is the character error rate after lower-casing and removing punctuation (lower is better). "Bad photos caught" is the share of photos labelled unreadable that the vision model flagged for a retake. Cached vision calls are excluded from timing.\n\n${table.join('\n')}\n\n## Per photo\n\n${detail.join('\n')}\n`);
  console.log('\nWrote eval/results.json and docs/evaluation.md');
  console.table(summary);
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main();
