export function isWeakOcr(result){
  return !result||typeof result.value!=='string'||result.value.replace(/[^\p{L}\p{N}]/gu,'').length<3||(typeof result.confidence==='number'&&result.confidence<50);
}
export function readingsConflict(ocr,vision){
  if(!ocr?.value||!vision?.readable)return false;
  const arrows=String(ocr.value).match(/[←→↑↓]/g)||[];
  const symbolText=[vision.text,...(vision.symbols||[])].join(' ').toLowerCase();
  const opposite={'→':/[←]|\bleft\b/,'←':/[→]|\bright\b/,'↑':/[↓]|\bback\b/,'↓':/[↑]|\bahead\b/};
  if(arrows.some(arrow=>opposite[arrow].test(symbolText)))return true;
  if(!vision.text)return false;
  const words=text=>new Set(String(text).toLocaleLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(word=>word.length>1));
  const a=words(ocr.value),b=words(vision.text);if(!a.size||!b.size)return false;
  return [...a].filter(word=>b.has(word)).length/Math.min(a.size,b.size)<.6;
}
const arrowLabels={
  en:{right:'Arrow points right.',left:'Arrow points left.',ahead:'Arrow points ahead.',back:'Arrow points back.'},
  hi:{right:'तीर दाईं ओर है।',left:'तीर बाईं ओर है।',ahead:'तीर आगे की ओर है।',back:'तीर पीछे की ओर है।'},
  te:{right:'బాణం కుడి వైపు ఉంది.',left:'బాణం ఎడమ వైపు ఉంది.',ahead:'బాణం ముందుకు చూపుతోంది.',back:'బాణం వెనుకకు చూపుతోంది.'}
};
export function conciseReadback({text='',summary='',symbols=[],summaryEnglish='',language='en',iRead,confirmAsk,conflict=false}){
  // Keep recognition text intact for confirmation; describe pictograms in one sentence.
  const description=summary.trim();
  const firstSentence=description.match(/^.*?[.!?।](?=\s|$)/u)?.[0]||description;
  let reading=text.trim()?`${iRead}: ${text.trim().replace(/\s+/g,' ')}`:firstSentence;
  if(text.trim()&&!conflict){
    // Vision symbols stay in English even when its summary is translated.
    // Describe the observed arrow, without turning it into a walking instruction.
    const descriptions=symbols.length?symbols:[summaryEnglish||summary];
    const directions=new Set();
    for(const description of descriptions){
      for(const match of description.matchAll(/\b(?:arrows?\s+(?:(?:is|are)\s+)?(?:point(?:s|ing)?\s+)?(?:to(?:wards)?\s+)?(?:the\s+)?(right|left|straight ahead|ahead|back)|(right|left|straight ahead|ahead|back)[- ](?:pointing|facing)\s+arrow)\b/gi)){
        const direction=(match[1]||match[2]).toLowerCase();
        directions.add(direction==='straight ahead'?'ahead':direction);
      }
    }
    if(directions.size){
      reading=reading.replace(/([^.?!।])$/u,'$1.');
      reading+=' '+[...directions].map(direction=>(arrowLabels[language]||arrowLabels.en)[direction]).join(' ');
    }
  }
  return [reading,confirmAsk].filter(Boolean).join(' ');
}
export function ocrReadbackFailure({ocr,vision,weak,requestError}){
  if(requestError)return `Text recognition failed: ${requestError.message}`;
  if(ocr&&weak)return `${ocr.provider}: text recognition completed, but the reading is too short or has low confidence. ${ocr.cacheHit?'This was a cached result; no new cloud call was made.':ocr.diagnostic?.requestAttempted?'The OCR provider responded to the request.':'This reading was produced locally; no cloud OCR call was made.'} Check the selected sign language, try local OCR, or type the visible words. ${ocr.warning||''}`.trim();
  if(vision&&!vision.readable)return `${vision.engine}: photo analysis could not confidently read the sign. ${vision.retake||'Confirm or type the visible words.'}`;
  return 'No usable OCR reading is available. Check the service diagnostics for the request outcome, or type the visible words.';
}
