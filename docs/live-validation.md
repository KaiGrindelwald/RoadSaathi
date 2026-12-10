# Live service checks — 10 October 2026

Tests used synthetic white-background signs and short synthetic sentences. No personal photos or microphone recordings were submitted. Credentials remain in ignored local files.

| Service | English | Hindi | Telugu |
| --- | --- | --- | --- |
| OCR, initially selected printed models | `I RG - EXI` for `EMERGENCY EXIT`: poor | `निकास दाहिनी ओर`: matched test sign | `ణ వై పున`: poor |
| Alternate page-level OCR | HTTP 500 | Not tested | `నిష్ర్కమణ కుడివైపున`: substantially better, spelling error remains |
| TTS | WAV retrieved | WAV retrieved | WAV retrieved |
| ASR on generated TTS audio | `The exit is on the right.` | `निकास दाहिनी ओर है।` | `నిష్క్రమణకుడి వైపున ఉంది.` |
| English-to-target translation | Not needed | `निकास दाहिनी ओर है` | `నిష్క్రమణ కుడివైపున ఉంది` |

Telugu OCR now uses the alternate `Bhaasha_OCR_Page_Level-Telugu` model. English OCR still needs further investigation and must not be presented as accurate. Transcript confirmation remains mandatory for guidance. TTS WAV generation/download succeeded; pronunciation has not been independently reviewed. ASR tests were synthetic round trips, not noisy human speech. Reverse translation directions and real street photos remain to be evaluated. General AI reasoning is not integrated yet.

Browser flow: uploaded the Hindi test sign, extracted `निकास दाहिनी ओर`, confirmed the transcript, received a Hindi explanation through live translation, and the page entered provider-audio playback. The round-trip translation paraphrased the original direction, so observed sign text now stays verbatim in the first output item rather than being translated twice. Other interpreted details still need semantic review.

## Second machine, 10 October 23:15 — full model sweep via `scripts/import-access.mjs`

The AnuvaadHub export contained 1,543 approved models (valid 9–13 October, 50 requests/minute each). 15 were imported: OCR/ASR/TTS for English, Hindi and Telugu, IndicTrans-v2 in en↔hi, en↔te and the direct hi↔te pair. The hub hosts no reasoning model; the "AI" step uses an external LLM, which the rules permit when credited. One real call per model through the app's own adapters, synthetic inputs only:

| Check | Input | Output | Time |
| --- | --- | --- | --- |
| MT en→hi | The exit is on the right. | निकास दाहिनी ओर है। | 1.6 s |
| MT en→te | The exit is on the right. | నిష్క్రమణ కుడివైపున ఉంది. | 0.4 s |
| MT hi→en | निकास दाहिनी ओर है। | The exit is on the right. | 0.3 s |
| MT te→en | నిష్క్రమణ కుడివైపున ఉంది. | The exit is on the right. | 0.3 s |
| MT hi→te (direct) | निकास दाहिनी ओर है। | నిష్క్రమణ కుడివైపున ఉంది. | 0.6 s |
| MT te→hi (direct) | నిష్క్రమణ కుడివైపున ఉంది. | निकास दाहिनी ओर है। | 0.7 s |
| TTS en / hi / te | same sentences | 22.05 kHz mono 16-bit WAV, 57–119 KB | 1.9 / 8.6 / 2.0 s |
| ASR en / hi / te | TTS output resampled to 16 kHz | exact text back (Telugu: one missing space) | 1.0 / 6.8 / 0.7 s |
| Cloud OCR en / hi / te | synthetic fixtures | `I RG - EXI` (poor) / `निकास दाहिनी ओर` (correct) / `నిష్ర్కమణ కుడివైపున` (one conjunct error) | 5.4–6.5 s |
| Interpreter hi→te with speech | निकास दाहिनी ओर है। | one direct hop + Telugu TTS clip | 2.3 s |

Conclusions: translation and TTS are reliable and fast; Hindi TTS is the slowest step. ASR round-trips are on clean synthetic speech, not noisy street recordings. English cloud OCR remains poor, so local Tesseract stays the default. Cloud OCR latency (5–6 s) argues for the local engine during the demo. The interpreter now uses the direct IndicTrans Hindi↔Telugu model instead of pivoting through English. No LLM key was present at the time of this sweep; the Ask pipeline was exercised only in rule-based fallback.

## 10 October 23:40 — full Ask chain with the LLM (Groq free tier, gpt-oss-120b)

Sign text: the built-in bus-board example (218 Patancheru → Miyapur → Kukatpally → Ameerpet, Platform 3). Calls went through the running server (`POST /api/ask`, `POST /api/explain`).

| Language | Question | Answer (abridged) | Steps and latency |
| --- | --- | --- | --- |
| Hindi | क्या यह बस कूकटपल्ली जाती है? | हां, 218 नंबर की बस कुकटपल्ली जाती है। … चालक या स्टेशन के कर्मचारियों से पूछें। | MT hi→en 1.6 s · LLM 0.9 s · MT en→hi 0.5 s |
| Telugu | ఈ బస్సు ఎయిర్‌పోర్ట్‌కు వెళ్తుందా? | … ఇందులో విమానాశ్రయం గురించి ప్రస్తావించలేదు. దయచేసి … సిబ్బందిని అడగండి. | MT te→en 0.3 s · LLM 0.6 s · MT en→te 0.5 s |
| English | Which platform should I go to, and does it stop at Miyapur? | You should go to Platform 3. … So it does stop at Miyapur. | LLM 0.8 s |
| Hindi `/api/explain` | destination MIYAPUR | `aiSummary` in Hindi naming the stops, platform 3 and confirming Miyapur appears | LLM + two MT hops |

Observations: the airport question was answered honestly ("the sign does not mention the airport") rather than invented, which is the grounding behaviour the prompt asks for. Round trip is 2–3 s end to end before TTS. IndicTrans rendered "Kukatpally" back as कुकटपल्ली (the question used कूकटपल्ली), an acceptable transliteration variant. Answers end with a referral to staff, matching the caution policy. Microphone capture and TTS playback of these answers in the browser remain to be rehearsed on the demo machine.

## Reliability correction

The user encountered English cloud OCR output `I` for a green EXIT sign, then an upstream HTTP 500. Local Tesseract.js OCR on the sign region extracted from that supplied screenshot returned `EXIT` with 96% engine confidence. This is one regression example, not a broad accuracy claim. Local OCR is now the default in all three languages; Hindi/Telugu local quality still needs further evaluation. Explicit cloud OCR falls back locally on upstream errors. No extra AnuvaadHub inference calls were used for this correction.
