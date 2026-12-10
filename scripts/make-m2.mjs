import {writeDocument} from './pdf-doc.mjs';
// M2 progress report. Every number below comes from docs/live-validation.md or the automated test run.
const blocks=[
  ['title','TEAM 31 | M2: PROGRESS REPORT'],
  ['subtitle','RoadSaathi: accessible city signage in English, Hindi and Telugu (use case 3: city signage)'],

  ['heading','1. Current approach and changes since M1'],
  ['text','The pipeline from M1 is built and runs on a laptop; the same web app installs on Android phones (physical-phone testing is pending): photo or speech -> OCR / ASR -> Bhashini translation -> LLM interpretation grounded only in the sign -> translation -> Bhashini TTS, with captions throughout. Changes since M1:'],
  ['bullet','Ask about this sign: a typed or spoken question goes through ASR -> MT -> LLM -> MT -> TTS. The question and answer languages are independent, e.g. ask in Hindi and hear the answer in Telugu. Every answer lists which service handled each step and how long it took.'],
  ['bullet','Vision step (new): a vision-capable LLM returns verbatim multi-script text, pictograms, arrows as clock positions and a photo-quality verdict. It runs alongside local OCR, and agreement between the two is reported. Traffic and pedestrian signals are described but never declared safe to cross.'],
  ['bullet','Blind-first capture (changed): a guided camera speaks framing cues (too dark, hold steady, point at the sign) and takes the photo itself once the frame is sharp; gallery photos get an on-device blur, exposure and size check that asks for a retake before any network call. The M1 "confirm these words match the sign" checkbox could not be used without sight, so it is replaced by a spoken read-back ("I read ... Press Yes or Retake").'],
  ['bullet','Accessible output first: the LLM explanation now leads the result and is what read-aloud speaks. A before/after panel compares a plain AI assistant answer (same model, no accessibility rules) with ours, by word count, listening time and formatting symbols.'],
  ['bullet','A specific feature per condition, chosen in an opt-in onboarding dialog or suggested from interaction signals (never applied silently). Visual: auto-read with Bhashini TTS and retake guidance. Hearing: captions, vibration and a visual flash on results, and live two-language captions of staff speech in the interpreter. Speech: an 8-phrase board with the destination filled in, shown large and spoken in the staff language, plus type-to-speak. Ageing and motor: larger text and slower speech; bigger targets and fewer taps.'],
  ['bullet','Local Tesseract OCR is now the default because English cloud OCR was poor in testing (below). Cloud OCR remains selectable and falls back locally on errors.'],
  ['bullet','Installable web app (PWA) for Android phones, with offline app shell and secure-origin checks.'],

  ['heading','2. Experiments run so far and results'],
  ['text','Live checks used the team-approved AnuvaadHub (Bhashini) models through the app\'s own adapters, with synthetic inputs only (no personal photos or voices).'],
  ['bullet','Machine translation (IndicTrans2): en->hi, en->te, hi->en, te->en and direct hi<->te all reproduced the test sentence exactly ("The exit is on the right."). Latency 0.3-1.6 s per call. The interpreter now uses the direct hi<->te model instead of pivoting through English (one hop, 2.3 s including Telugu speech).'],
  ['bullet','TTS: valid 22.05 kHz WAV in all three languages; 1.9 s (en), 8.6 s (hi), 2.0 s (te). Hindi TTS is the slowest step in the chain.'],
  ['bullet','ASR on TTS-generated speech resampled to 16 kHz: exact text back in English and Hindi, Telugu with one missing space; 1.0 / 6.8 / 0.7 s. This is clean synthetic speech, not noisy street audio.'],
  ['bullet','OCR: cloud English OCR read "EMERGENCY EXIT" as "I RG - EXI" (poor) and once returned HTTP 500. Cloud Hindi was exact; cloud Telugu had one conjunct error (5.4-6.5 s). Local Tesseract read a coloured EXIT sign as "EXIT" at 96% confidence, the English fixture at 95% and the Hindi fixture exactly at 90%, all with no network.'],
  ['bullet','Full Ask chain with the LLM (gpt-oss-120b on Groq) on a bus-board example: a Hindi question finished in 3.0 s before speech (MT 1.6 s, LLM 0.9 s, MT 0.5 s); a Telugu question in 1.4 s. Asked whether the bus goes to the airport, the model answered that the sign does not mention it and referred the user to staff, rather than inventing a stop.'],
  ['bullet','Error analysis led to fixes: Hindi and Telugu exit and warning signs were misclassified because JavaScript word boundaries are ASCII-only; any number made a sign a "bus board"; arrows were dropped from speech; and an English board read by a Hindi speaker was sent through the Hindi->English model. All four are fixed and covered by tests.'],

  ['heading','3. Progress on testing'],
  ['bullet','90 automated tests (Node test runner) pass with 0 skipped. They cover every provider contract (multipart OCR/ASR, JSON MT/TTS, chunking at 50 and 30 words, WAV validation), LLM request formats for three providers, grounding and fallback behaviour, cross-language Ask, vision parsing, photo-quality and camera-framing thresholds, condition-inference thresholds (21 tests) and HTTP routes.'],
  ['bullet','Graceful failure is tested explicitly: a missing or failing provider, LLM or translation always returns a labelled fallback (rule-based answer, English text, browser speech) instead of an error or a silent guess.'],
  ['bullet','Browser end-to-end runs: photo upload -> quality check -> local OCR -> read-back -> confirm -> explanation in Hindi; examples; phrase board (Hindi -> Telugu staff phrase); hearing alerts. AI paths (vision, AI-led output, plain-assistant comparison, Ask) were exercised end to end against a local mock model; live vision checks are pending a key.'],

  ['heading','4. Plan for the remaining time'],
  ['bullet','Connect the vision model and evaluate it on about 20 real street photos across the three scripts: readable rate, agreement with local OCR, and retake prompts on deliberately blurred shots.'],
  ['bullet','Rehearse the live Bhashini exchange with a judge-supplied prompt (speech in, speech out, across two languages) on an Android phone with TalkBack, and record noisy-speech ASR results.'],
  ['bullet','Record one demo per condition and a raw-versus-accessible side by side. Then the final report, a captioned 4-minute video and slides. Limitations stay explicit: no live location, timetables or verified walking routes.'],
  ['small','Third-party services and libraries (Bhashini/AnuvaadHub models, IndicTrans2, gpt-oss-120b via Groq, Tesseract.js) are credited in README.md.']
];
const pages=await writeDocument('deliverables/M2.pdf',blocks,{footer:'Team 31 | M2 | Megathon 2026',maxPages:2});
console.log(`Created deliverables/M2.pdf (${pages} pages, Team 31).`);
