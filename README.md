# RoadSaathi

[![tests](../../actions/workflows/test.yml/badge.svg)](../../actions/workflows/test.yml)

Accessible city-signage reader and two-party interpreter for blind/low-vision, deaf/hard-of-hearing and speech-impaired users, in English, Hindi and Telugu. Built by Team 31 at Megathon 2026 (IIIT Hyderabad).


Photograph a sign, get its text read back, explained in plain language and translated; ask follow-up questions by voice or text; or hand the phone to someone nearby and talk through it when you cannot speak or hear.

## Architecture

```
Android (Capacitor) / PWA  ──HTTPS──▶  Node 22 server (server.mjs, no framework)
  vanilla JS UI                          ├─ OCR: Tesseract.js (local) + Bhashini OCR
  camera, mic (16 kHz WAV)               ├─ ASR / TTS / translation: Bhashini / AnuvaadHub
  offline shell + saved text             ├─ /api/ask: ASR → MT → LLM (grounded in sign text) → MT → TTS
                                         ├─ /api/interpret: hi↔te pivoted through English
                                         └─ call budget, rate limits, access codes, timeouts
```

- Provider-agnostic reasoning layer (`lib/reasoning.mjs`): OpenAI-compatible, Gemini or Anthropic endpoints, with a rule-based fallback when no LLM is configured; every answer reports which service handled each step.
- Language services (`lib/language-services.mjs`): speech chunked at 30 words and translation at 50 words per request to fit provider limits; returned audio fetched server-side and played in order.
- Cost and abuse controls (`lib/call-budget.mjs`, `lib/backend-access.mjs`): per-model hourly call budgets, short-lived sessions, origin allow-lists and a mandatory access code for public hosting. Credentials never leave the server or ship in the APK.
- Uncertainty is surfaced rather than hidden: partial OCR and conflicting arrow/pictogram readings stay visibly unconfirmed (`lib/signs.mjs`, `lib/vision.mjs`).
- Opt-in accessibility inference (`public/condition-logic.js`): interaction signals (repeated ASR failures, keyboard-only use, zoom) suggest a profile; nothing changes without explicit consent.

## Testing

`npm test` runs 133 `node:test` cases (132 pass; the local-OCR fixture test skips until `npm run setup:ocr` has downloaded the Tesseract language data) with all network providers mocked: API contracts, input limits, cancellation, language switching, draft preservation, saved-text migration and phrase handoff. CI runs them on every push.

Status: Android APK builds and its signature verifies; physical-device and TalkBack testing is still pending (see `docs/android-test-results.md`).

## Setup and running

Requires Node.js 22 or newer and npm.

```powershell
npm.cmd ci
Copy-Item .env.example .env
Copy-Item config/providers.example.json config/providers.local.json
npm.cmd run setup:ocr
npm.cmd start
```

On Linux/macOS use `npm` and `cp` instead. Open http://127.0.0.1:3000/ on the same computer and keep the server running. Run `npm test` to verify the code. `setup:ocr` downloads Tesseract English, Hindi and Telugu language data into ignored `models/ocr/`.

## Configure the server

Fill the ignored `.env` and `config/providers.local.json` with your approved endpoints and tokens. Never commit credentials or access exports. Optional reasoning and vision use server-side `LLM_*` and `VISION_*` variables in `.env.example`. Restart after configuration changes.

Use `PROVIDER_CALLS_PER_HOUR=40` and `LLM_CALLS_PER_HOUR=40` for a conservative demo budget. Failed calls may consume allowance. Do not run live evaluations repeatedly.

For public hosting configure HTTPS, `PUBLIC_BACKEND=true`, a private random `APP_ACCESS_CODE` of at least 16 characters, and permitted `ALLOWED_ORIGINS`. Follow [backend and Android setup](docs/android.md). The phone's localhost is the phone. A laptop demo needs a reachable HTTPS endpoint and the laptop remaining available.

## Android installation and building

Download `RoadSaathi-1.0.1-debug.apk` from this repository's [Releases](../../releases) and install it on Android 7 or later and open RoadSaathi from its launcher. This is a debug-signed development build. Configure your HTTPS backend in Settings before using online features. No hosted backend is included.

Install JDK 21 and the Android SDK specified in [docs/android.md](docs/android.md), then run:

```sh
npm run android:sync
npm run android:build
```

See [Android test notes](docs/android-test-results.md) for device checks. Actual phone and TalkBack testing remain pending.

## Rebuild documents

With Python 3 and `reportlab`, run `python scripts/build-final-report.py`. `npm run report` and `npm run slides` print the corresponding HTML files using Chrome or Edge. Required PDFs are already in `deliverables/`; slides are also in `docs/slides/slides.pdf`.

## Dependency and service credits

`npm ci` installs Capacitor, Tesseract.js and esbuild. Language APIs require approved Bhashini / AnuvaadHub access. Optional external AI requires your own provider configuration. Dependencies and services retain their own licenses and terms. Application code uses [MIT](LICENSE).
