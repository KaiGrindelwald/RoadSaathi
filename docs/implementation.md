# RoadSaathi — Team 31

City signage is the selected use case. Target conditions: visual impairment (mandatory), hearing impairment, and speech impairment.

## Implemented foundation

- Responsive semantic interface; keyboard navigation; visible focus; labelled controls; live status announcements; large text and high contrast.
- Photo capture/upload with local preview; specified multipart OCR adapter for JPG/PNG below 5 MB; manual text recovery and explicit transcript confirmation. The supplied specification asks for a white background; cluttered real-world signage still needs live evaluation.
- Bus route, exit, and road-warning explanations. Raw and accessible output comparison; simpler explanation; English, Hindi and Telugu scaffolding.
- Text captions, speech controls, browser speech fallback and provider TTS adapter. Long speech is cleaned and split at 30 words per request; returned S3 WAV files are retrieved server-side and played sequentially. Translation is split at 50 words per request.
- Three-language phrase board for communicating with staff without speech.
- ASR capture as 16 kHz mono PCM WAV with a 20-second limit and specified multipart upload. Payloads and response fields now follow the supplied API specification. Model endpoints and tokens are language-specific.
- Secret configuration remains server-side; requests have size limits and provider timeouts.

## Added after M1 (evening of 10 October)

- **Ask about this sign** (`lib/reasoning.mjs`, `public/ask.js`, `POST /api/ask`): typed or spoken question → Bhashini ASR → translation to English → configurable LLM (OpenAI-compatible, Gemini or Anthropic; grounded strictly in the sign text, plain sentences for TTS) → translation back → TTS. Each answer lists the service that handled each step. Without an LLM key the rule-based baseline answers and says so. `/api/explain` additionally returns `aiSummary` when an LLM is configured. 12 mocked tests.
- **Talk with someone nearby** (`lib/interpreter.mjs`, `public/interpreter.js`, `POST /api/interpret`): two-party interpreter. Hindi↔Telugu pivots through English (only en↔hi and en↔te models exist). Typed input for speech-impaired users, large "show them" card and captions in both languages for hearing access, provider TTS for the other party. Degrades to a labelled untranslated card when translation is not connected. 10 mocked tests.
- **Opt-in onboarding and confirmed condition inference** (`public/condition.js`, `public/condition-logic.js`): first-visit dialog (visual, hearing, speech, ageing, motor, standard, not now); interaction signals (repeated ASR failures, quick audio stops, keyboard-only use, listen-twice, zoom/large-then-slow, mis-taps) produce a non-modal suggestion with a stated reason; nothing changes without Apply. Device hints (prefers-contrast, reduced-motion, large root font) are respected. Ctrl+Enter submits. 21 unit tests on thresholds.
- **Installable web app** (`manifest.webmanifest`, `sw.js`, `pwa.js`, `mobile.css`, generated icons): app-shell caching (API never cached), install button, insecure-context warning, offline/online notices, phone layout. `docs/phone-demo.md` covers USB `adb reverse` and https tunnels. 3 tests.

## Added 11 October (base version)

- **Photo understanding with a vision model** (`lib/vision.mjs`, `POST /api/vision`): returns verbatim multi-script text, pictograms and arrows, sign type, a two-sentence summary with clock-position directions, and photo quality with retake advice. It runs alongside local OCR. When both read the same words, the source line says so. Guidance is translated; sign text never is. Traffic and pedestrian signals are described, never declared safe. 5 mocked tests.
- **Blind-first capture** (`public/ocr-preparation.js`, `public/app.js`): an on-device check (Laplacian variance, exposure, size) asks for a retake before any call. In read-aloud mode a photo is read automatically. A spoken read-back ("I read …. Press Yes or Retake") replaces the sighted-only "these words match the sign" checkbox. Images decode with `createImageBitmap`, because `Image.decode()` can stall in a backgrounded tab.
- **Guided camera** (`public/viewfinder.js`): a live viewfinder checks light, motion, centre edges and focus about twice a second, speaks cues with pre-fetched Bhashini clips (browser speech as fallback), and auto-captures after three good frames. Opening-hours questions use the phone's local time, and the model must add that staff should confirm.
- **Extra Indian languages** (`public/languages.js`): one registry for server and browser. `node scripts/import-access.mjs <export> --languages=ta,kn` imports a language only if IndicTrans2 in both directions and TTS are approved (and ASR when available). `/api/status` offers it only when its own models are configured, so nothing unverified appears. Speech and text work in that language; interface wording falls back to English; photos rely on the vision model with English OCR as a backstop. Not yet verified live.
- **AI-first output and before/after comparison**: the LLM explanation leads the result panel and is what read-aloud speaks; rule-based details follow under their own heading. `POST /api/compare` asks the same model as a plain assistant with no accessibility rules. The panel shows both answers with word count, listening time and formatting-symbol count.
- **Cross-language Ask**: question and answer legs are independent ("ask in Hindi, hear Telugu"). The photo description is passed to the model as context.
- **Condition-specific features**: hearing mode adds vibration and a visual flash when a result arrives and points to live captions of staff speech in the interpreter. Speech mode uses an 8-phrase board with a destination slot: a phrase picked in your language is shown large and spoken with Bhashini TTS in the staff's language. Read-aloud now uses Bhashini TTS instead of browser speech.
- **Fixes**: Hindi/Telugu sign keywords (JS `\b` is ASCII-only); a bare number no longer makes a bus board; the route number is split from the stops; arrows are spoken ("Miyapur then Ameerpet", "arrow to the right"); sign language comes from its script, not the reader's language; examples get the AI explanation; call caps are configurable (default 300 per model per hour against a 50/minute allowance); the retired Anthropic default model was updated.

## Remaining before a competition-ready demo

1. Load approved AnuvaadHub tokens and an LLM key locally; run one real exchange per language for ASR, translation, LLM and TTS and record results in `live-validation.md`. Contracts are implemented and mock-tested; a configured endpoint is not a verified service.
2. Test on a physical Android phone (camera, microphone, install prompt, TalkBack).
3. Evaluate mixed scripts, blurred photos, unrelated signs, uncertain OCR, missing stops and outages; conduct screen-reader and user testing. Inference thresholds are heuristics, not validated detectors. No real-user validation has been performed.
4. Prepare M2, final report, narrated/captioned video and slides with real results. Do not claim planned experiments as completed.

No location, depth, current traffic, bus schedule, accessible-route or obstacle detection is available. Printed arrows describe a sign's orientation, not safe turn-by-turn navigation. Destination matching currently uses spelling on the board.

## Dependencies and attribution

The "AI" step of the required pipeline uses an external LLM through the server (no hub reasoning model exists): in the demo configuration this is OpenAI's open-weight [gpt-oss-120b](https://huggingface.co/openai/gpt-oss-120b) (Apache-2.0) served by [Groq](https://groq.com) on its free tier; the adapter also supports Gemini, Anthropic and any OpenAI-compatible endpoint. The model is instructed to use only the sign text, and every answer labels the engine. The runtime uses Node.js HTTP/fetch, browser APIs, and [Tesseract.js](https://github.com/naptha/tesseract.js) v7 (Apache-2.0) for local OCR, including its WebAssembly core and pretrained English/Hindi/Telugu language data. Tesseract is a disclosed OCR dependency, not a reused accessibility application. Weight downloads are linked in README and excluded from Git. pdf-parse was used locally to inspect supplied documents; it is not part of the app. AI coding assistance: Codex. AnuvaadHub/Bhashini adapters follow the supplied specification; initial live checks are recorded in live-validation.md. Example boards were created for this prototype, not sourced from live transit data.
# Pictorial signs and arrows

The local demo enables `qwen/qwen3.8-27b` through the existing Groq account with `VISION_MODEL` in the ignored `.env`. Photo analysis uses the original colour photo, independently of OCR preparation. Reliable OCR text remains in the sign-text field; vision contributes a separate photo description and provides text only when OCR is weak. A clear pictogram-only sign can be described without inventing words. Failed vision requests leave the OCR result usable. Next-action guidance remains opt-in.

One live English check on the supplied EXIT image returned the exact word EXIT and a short exit-sign description. Arrow and pictogram handling has mocked regression coverage; real street images and Indian-language photo descriptions have not yet been validated. Groq model documentation: https://console.groq.com/docs/vision .
