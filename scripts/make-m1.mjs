import {mkdir,writeFile} from 'node:fs/promises';
const pages=[
  [
    [
      "title",
      "TEAM 31 | M1: APPROACH"
    ],
    [
      "subtitle",
      "RoadSaathi: Accessible city signage"
    ],
    [
      "heading",
      "Problem"
    ],
    [
      "text",
      "Understanding bus boards, exit signs and public warnings can be difficult for people with visual, hearing or speech impairments, especially when signs use unfamiliar languages. We focus on making this information accessible in English, Hindi and Telugu on an ordinary phone or laptop."
    ],
    [
      "heading",
      "Proposed idea"
    ],
    [
      "text",
      "Turn a photographed sign or spoken question into a short, understandable explanation. Provide spoken summaries and screen-reader support for visual access, captions for hearing access, and typed input and a phrase board for speech access. Users can simplify answers and confirm recognised words before relying on them."
    ],
    [
      "heading",
      "High-level approach"
    ],
    [
      "text",
      "Photo or speech -> text recognition -> translation -> AI interpretation -> accessible text and speech."
    ],
    [
      "text",
      "Combine local OCR with Bhashini speech recognition, translation and speech synthesis. Adapt output to the user's preferred language and accessibility needs. Handle uncertain readings and service failures through correction and local fallbacks. Describe observed signs without claiming a verified walking route."
    ],
    [
      "heading",
      "Planned testing"
    ],
    [
      "text",
      "Test representative signs and spoken questions in all three languages, including unclear images and network failures. Check recognition accuracy, preservation of meaning, response time, keyboard and screen-reader use, captions, and phrase-board interactions. Seek user feedback where possible."
    ]
  ]
];
const escape=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
function wrap(text,width){const lines=[];let current='';for(const word of text.split(/\s+/)){if(current.length+word.length+1>width){lines.push(current);current=word;}else current+=(current?' ':'')+word;}if(current)lines.push(current);return lines;}
const objects=[];const add=s=>{objects.push(s);return objects.length;};
const catalog=add('');const tree=add('');const regular=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');const bold=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');const ids=[];
for(let p=0;p<pages.length;p++){let y=792;const commands=['0.10 0.26 0.19 rg'];for(const [kind,text] of pages[p]){const size=kind==='title'?17:kind==='subtitle'?12:kind==='heading'?12:kind==='small'?10:12;const font=['title','heading'].includes(kind)?'F2':'F1';const width=kind==='title'?55:kind==='subtitle'?85:kind==='small'?95:80;if(kind==='heading')y-=8;for(const line of wrap(text,width)){commands.push(`BT /${font} ${size} Tf 48 ${y} Td (${escape(line)}) Tj ET`);y-=size*1.42;}y-=kind==='text'?7:9;}if(y<40)throw new Error('M1 page overflow');commands.push(`BT /F1 9 Tf 48 30 Td (Team 31 | ${p+1} / ${pages.length} | Megathon 2026) Tj ET`);const content=commands.join('\n');const stream=add(`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`);ids.push(add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${stream} 0 R >>`));}
objects[catalog-1]=`<< /Type /Catalog /Pages ${tree} 0 R >>`;objects[tree-1]=`<< /Type /Pages /Count ${pages.length} /Kids [${ids.map(id=>`${id} 0 R`).join(' ')}] >>`;let pdf='%PDF-1.4\n';const offsets=[0];objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;});const xref=Buffer.byteLength(pdf);pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(const offset of offsets.slice(1))pdf+=`${String(offset).padStart(10,'0')} 00000 n \n`;pdf+=`trailer\n<< /Size ${objects.length+1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;await mkdir('deliverables',{recursive:true});await writeFile('deliverables/M1.pdf',pdf);console.log('Created deliverables/M1.pdf (1 page, Team 31).');
