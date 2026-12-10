// Prints an HTML document to PDF with a local Chrome or Edge in headless mode (Indian scripts render correctly).
// Usage: node scripts/print-pdf.mjs <input.html> <output.pdf>   (set CHROME_PATH to override browser discovery)
import {access} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import os from 'node:os';

const candidates=[process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/microsoft-edge'].filter(Boolean);
async function findBrowser(){for(const c of candidates){try{await access(c);return c;}catch{}}throw new Error('No Chrome or Edge found. Set CHROME_PATH.');}

export async function printPdf(input,output){
  const browser=await findBrowser();
  // A private profile stops the call being handed to an already-running browser that exits before printing.
  const profile=await mkdtemp(path.join(os.tmpdir(),'roadsaathi-print-'));
  try{await promisify(execFile)(browser,['--headless=new',`--user-data-dir=${profile}`,'--no-first-run','--disable-gpu','--no-pdf-header-footer','--run-all-compositor-stages-before-draw',`--print-to-pdf=${path.resolve(output)}`,pathToFileURL(path.resolve(input)).href],{timeout:60000});}
  finally{await rm(profile,{recursive:true,force:true}).catch(()=>{});}
  // Some Chromium builds return before the PDF is flushed; wait briefly for it.
  for(let i=0;i<40;i++){try{if((await stat(output)).size>0)return output;}catch{}await new Promise(r=>setTimeout(r,250));}
  throw new Error(`The browser did not write ${output}.`);
}
const [input,output]=process.argv.slice(2);
if(input&&output){await printPdf(input,output);console.log(`Created ${output}`);}
