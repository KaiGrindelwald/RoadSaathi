export const samples = {
  bus: {text:'218 — PATANCHERU → MIYAPUR → KUKATPALLY → AMEERPET\nPlatform 3', type:'bus'},
  exit: {text:'EMERGENCY EXIT →\nKEEP CLEAR', type:'exit'},
  warning: {text:'ROAD CLOSED\nPEDESTRIANS USE FOOTBRIDGE', type:'warning'}
};
const words = {
  en: {bus:'Bus board',exit:'Exit sign',warning:'Warning sign',general:'Sign',unknown:'I could not read enough text. Try a closer, steady photo or type the words.',read:'The sign says',route:'Listed stops',routeNo:'Route number',platform:'Listed platform',direction:'The arrow printed on the sign points',right:'right',left:'left',ahead:'straight ahead',verify:'This describes the sign only. Your position, live traffic, and a safe route have not been verified.',footbridge:'The road is marked closed. The sign directs pedestrians to a footbridge.',clear:'Keep the marked exit clear.',destination:'Your destination appears on this board.',missing:'Your destination does not appear in the text. Confirm with staff or the driver.',uncertain:'The image text needs confirmation before guidance.',simple:'Read the sign. Confirm your destination with staff before moving.'},
  hi: {bus:'बस का बोर्ड',exit:'निकास संकेत',warning:'चेतावनी संकेत',general:'संकेत',unknown:'पर्याप्त पाठ नहीं मिला। पास से साफ़ फोटो लें या शब्द लिखें।',read:'संकेत पर लिखा है',route:'लिखे हुए स्टॉप',routeNo:'रूट नंबर',platform:'लिखा हुआ प्लेटफ़ॉर्म',direction:'संकेत पर छपा तीर इस ओर है',right:'दाईं ओर',left:'बाईं ओर',ahead:'सीधे आगे',verify:'यह केवल संकेत का विवरण है। आपकी स्थिति, यातायात और सुरक्षित रास्ते की पुष्टि नहीं हुई है।',footbridge:'सड़क बंद है। संकेत पैदल यात्रियों को फुटब्रिज का उपयोग करने को कहता है।',clear:'निकास का रास्ता खाली रखें।',destination:'आपकी मंज़िल इस बोर्ड पर लिखी है।',missing:'आपकी मंज़िल इस पाठ में नहीं मिली। कर्मचारी या चालक से पुष्टि करें।',uncertain:'मार्गदर्शन से पहले पढ़े गए शब्दों की पुष्टि करें।',simple:'संकेत पढ़ें। चलने से पहले कर्मचारी से मंज़िल की पुष्टि करें।'},
  te: {bus:'బస్సు బోర్డు',exit:'నిష్క్రమణ సూచిక',warning:'హెచ్చరిక సూచిక',general:'సూచిక',unknown:'తగినంత అక్షరాలు కనిపించలేదు. దగ్గరగా స్పష్టమైన ఫోటో తీయండి లేదా పదాలు రాయండి.',read:'సూచికలో ఉన్న సమాచారం',route:'బోర్డుపై ఉన్న స్టాపులు',routeNo:'రూట్ నంబర్',platform:'బోర్డుపై ఉన్న ప్లాట్‌ఫారం',direction:'సూచికలో ముద్రించిన బాణం చూపే దిశ',right:'కుడి వైపు',left:'ఎడమ వైపు',ahead:'నేరుగా ముందుకు',verify:'ఇది సూచిక వివరణ మాత్రమే. మీ స్థానం, ట్రాఫిక్ మరియు సురక్షిత మార్గం నిర్ధారించబడలేదు.',footbridge:'రోడ్డు మూసివేయబడింది. పాదచారులు ఫుట్‌బ్రిడ్జ్ వాడాలని సూచిక చెబుతోంది.',clear:'నిష్క్రమణ మార్గాన్ని ఖాళీగా ఉంచండి.',destination:'మీ గమ్యం ఈ బోర్డుపై ఉంది.',missing:'మీ గమ్యం ఈ పాఠ్యంలో కనిపించలేదు. సిబ్బంది లేదా డ్రైవర్‌ను అడగండి.',uncertain:'మార్గదర్శకత్వానికి ముందు చదివిన పదాలను నిర్ధారించండి.',simple:'సూచిక చదవండి. కదిలే ముందు సిబ్బందితో గమ్యం నిర్ధారించండి.'}
};
// JS \b is ASCII-only, so whole-word matching for Devanagari/Telugu uses Unicode lookarounds.
// Telugu attaches case suffixes (నిష్క్రమణకు), so Telugu terms match as prefixes.
const EXIT=/(?<![\p{L}\p{M}\p{N}])(?:exit|way out|निकास|निर्गम)(?![\p{L}\p{N}])|నిష్క్రమణ|నిష్ర్కమణ/iu;
const WARNING=/(?<![\p{L}\p{M}\p{N}])(?:closed|danger|warning|caution|no entry|बंद|खतरा|सावधान|चेतावनी)(?![\p{L}\p{N}])|హెచ్చరిక|ప్రమాదం|మూసి/iu;
const BUS=/(?<![\p{L}\p{M}\p{N}])(?:bus|buses|platform|route|depot|बस|प्लेटफ़ॉर्म|प्लेटफॉर्म)(?![\p{L}\p{N}])|బస్|ప్లాట్‌ఫా/iu;
const ARROW=/→|->|➜|⟶/;
const RIGHT=/→|->|➜|⟶/,LEFT=/←|<-|⟵/,AHEAD=/↑/;
const PLATFORM=/(?:platform|प्लेटफ़ॉर्म|प्लेटफॉर्म|ప్లాట్‌ఫాం|ప్లాట్‌ఫారం|ప్లాట్‌ఫారమ్)\s*(?:no\.?|नं\.?)?\s*(\d+)/iu;
export function signType(text){
  if(EXIT.test(text))return 'exit';
  if(WARNING.test(text))return 'warning';
  // A bare number (a year, a price) is not a bus board; a route number needs a route shape around it.
  const routeShape=/^\s*\d{1,4}[A-Z]?\s*(?:[—–-]|→)/mu.test(text)||(text.match(/→|->/g)||[]).length>=2;
  return BUS.test(text)||routeShape?'bus':'general';
}
export function explainSign({text='',language='en',destination='',confirmed=false,simple=false}) {
  const w=words[language]||words.en;
  text=text.trim().slice(0,6000);
  if(text.length<3) return {type:'unknown',title:w.general,points:[w.unknown],caution:w.verify,needsConfirmation:true};
  const type=signType(text);
  const points=[`${w.read}: ${text}`];
  if(type==='bus') {
    const line=text.split('\n')[0]; const number=line.match(/^\s*(\d{1,4}[A-Z]?)\s*[—–-]\s*/u);
    const stops=line.slice(number?number[0].length:0).split(ARROW).map(x=>x.trim()).filter(Boolean);
    if(number) points.push(`${w.routeNo}: ${number[1]}`);
    if(stops.length>1) points.push(`${w.route}: ${stops.join(' • ')}`);
    const platform=text.match(PLATFORM); if(platform) points.push(`${w.platform}: ${platform[1]}`);
    if(destination.trim()) points.push(text.toLocaleLowerCase().includes(destination.trim().toLocaleLowerCase())?w.destination:w.missing);
  }
  if(type==='exit') { if(RIGHT.test(text)) points.push(`${w.direction}: ${w.right}.`); else if(LEFT.test(text)) points.push(`${w.direction}: ${w.left}.`); else if(AHEAD.test(text)) points.push(`${w.direction}: ${w.ahead}.`); if(/keep clear|खाली रखें/i.test(text)) points.push(w.clear); }
  if(type==='warning' && /footbridge/i.test(text)) points.push(w.footbridge);
  if(!confirmed) points.push(w.uncertain);
  if(simple) return {type,title:w[type],points:[points[0],points[1]||w.simple],caution:w.verify,needsConfirmation:!confirmed};
  return {type,title:w[type],points,caution:w.verify,needsConfirmation:!confirmed};
}
