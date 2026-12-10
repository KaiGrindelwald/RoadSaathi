// Minimal dependency-free PDF writer for the submission documents (built-in Helvetica, so ASCII text only).
// Blocks: [kind, text] with kind in title | subtitle | heading | text | bullet | small. Pages break automatically.
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';

const STYLE={title:{size:16,font:'F2',width:62,after:6},subtitle:{size:11,font:'F1',width:92,after:6},heading:{size:11.5,font:'F2',width:85,before:7,after:3},text:{size:9.5,font:'F1',width:108,after:5},bullet:{size:9.5,font:'F1',width:104,after:2,indent:12},small:{size:8.5,font:'F1',width:122,after:4}};
const TOP=800,BOTTOM=48,LEFT=48;
const escape=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
function wrap(text,width){const lines=[];let current='';for(const word of text.split(/\s+/)){if(current&&current.length+word.length+1>width){lines.push(current);current=word;}else current+=(current?' ':'')+word;}if(current)lines.push(current);return lines;}

export async function writeDocument(file,blocks,{footer,maxPages}){
  for(const [,text] of blocks)if(/[^\x20-\x7E]/.test(text))throw new Error(`Non-ASCII text cannot be rendered with built-in fonts: ${text.slice(0,60)}`);
  const pages=[];let commands=null,y=0;
  const newPage=()=>{commands=['0.10 0.26 0.19 rg'];pages.push(commands);y=TOP;};
  newPage();
  for(const [kind,text] of blocks){
    const style=STYLE[kind];if(!style)throw new Error(`Unknown block kind: ${kind}`);
    const lines=wrap(text,style.width);const lineHeight=style.size*1.35;
    y-=style.before||0;
    if(y-lines.length*lineHeight<BOTTOM&&!(kind==='heading'&&y===TOP))newPage();
    // Keep a heading with at least two following lines.
    if(kind==='heading'&&y-3*lineHeight<BOTTOM)newPage();
    lines.forEach((line,i)=>{
      const x=LEFT+(style.indent||0);
      if(kind==='bullet'&&i===0)commands.push(`BT /F1 ${style.size} Tf ${LEFT+2} ${y} Td (-) Tj ET`);
      commands.push(`BT /${style.font} ${style.size} Tf ${x} ${y} Td (${escape(line)}) Tj ET`);y-=lineHeight;
    });
    y-=style.after;
  }
  if(maxPages&&pages.length>maxPages)throw new Error(`${path.basename(file)} has ${pages.length} pages; the limit is ${maxPages}.`);
  const objects=[];const add=s=>{objects.push(s);return objects.length;};
  const catalog=add(''),tree=add(''),regular=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const ids=pages.map((page,p)=>{
    const content=[...page,`BT /F1 8.5 Tf ${LEFT} 26 Td (${escape(`${footer} | ${p+1} / ${pages.length}`)}) Tj ET`].join('\n');
    const stream=add(`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`);
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${stream} 0 R >>`);
  });
  objects[catalog-1]=`<< /Type /Catalog /Pages ${tree} 0 R >>`;objects[tree-1]=`<< /Type /Pages /Count ${pages.length} /Kids [${ids.map(id=>`${id} 0 R`).join(' ')}] >>`;
  let pdf='%PDF-1.4\n';const offsets=[];
  objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;});
  const xref=Buffer.byteLength(pdf);
  pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length+1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  await mkdir(path.dirname(file),{recursive:true});await writeFile(file,pdf);
  return pages.length;
}
