# RoadSaathi Android development build

Hybrid Android application: Capacitor WebView loads packaged HTML/CSS/JavaScript from `.android-web`.
No remote `server.url`; interface starts independently of a browser or laptop. Minimum Android 7 (API 24).
No provider key, server access code or signing password is bundled.

## Build and install

Node 22+, JDK 21, Android SDK platform 36 and build tools 35.0.0 (Gradle installs required components when their existing licenses are accepted).
Dependencies are locked in `package-lock.json`; Android Gradle Plugin 8.13.0 and Gradle 8.14.3 are pinned by the generated project.

```powershell
npm.cmd ci
powershell -ExecutionPolicy Bypass -File scripts/android-build.ps1
adb install -r deliverables/RoadSaathi-debug.apk
adb shell am start -n org.team31.roadsaathi/.MainActivity
```

The APK is debug-signed, intended for development and demonstration. It is not an AAB.
For release distribution, configure a private signing keystore outside Git and use `assembleRelease`.
The build script includes a Windows selector/socket workaround needed by this machine's JDK environment.

## Backend setup

There is currently **no hosted backend**. Open Backend setup in the installed app and enter the HTTPS origin of your server, e.g. `https://api.example.org`, and its privately distributed access code.
The code is exchanged for an in-memory session valid for two hours. It is cleared on process restart and is never part of the APK. The origin is saved; sign in again after restarting.

Deploy the existing Node server, provider configuration and `.env` privately. Install server Tesseract models with `npm run setup:ocr` if needed. Use a TLS reverse proxy/hosting service:

```dotenv
HOST=127.0.0.1
PORT=3000
PUBLIC_BACKEND=true
APP_ACCESS_CODE=<a unique private value of at least 16 characters>
ALLOWED_ORIGINS=https://your-web-app.example
PROVIDER_CALLS_PER_HOUR=40
```

Bind a container to its required internal interface if needed, and firewall direct HTTP access; terminate TLS at your hosting proxy. `https://localhost` (the packaged app's asset origin) is explicitly allowed. Other origins require `ALLOWED_ORIGINS`. Do not use wildcard CORS or disable TLS checks.
OPTIONS preflight exposes only GET/POST and Content-Type/Authorization. Authentication, sign-in throttling, per-session operation limits and a maximum of 40 remote calls per model per hour bound prototype usage. This single-process access-code gate is suitable for a controlled demo; production needs individual accounts, durable shared rate limits, monitoring and revocation.
API request bodies remain limited to 10 MB. Image input stays below 5 MB; native photos are oriented and resized to a 2000-pixel maximum edge. Recordings are real 16 kHz mono 16-bit PCM WAV, capped at 20 seconds (about 640 kB), not renamed WebM/AAC.

A temporary HTTPS tunnel is a **development demo**, dependent on the laptop, backend and tunnel remaining available. A phone's localhost is not the laptop. No HTTP localhost backend is shipped in the APK.

## Offline scope

| Capability | Without network or laptop |
| --- | --- |
| Bundled interface and accessibility/language preferences | Yes |
| Bundled English/Hindi/Telugu phrases and example text | Yes |
| Explicitly saved sign text | Yes; one entry, user can delete it |
| OCR, including current server-side Tesseract | No |
| Translation / Bhashini interpreter exchange | No |
| Bhashini speech recognition | No; typed input remains available |
| Previously returned audio while still in the session | Can replay without another provider call |
| Android device speech | Conditional: installed language voice/engine may require network; verify each phone offline |
| AI explanations / follow-up answers / vision | No |

No photo, recording or conversation is deliberately saved across application launches. After ingesting a system photo, cleanup attempts to remove its returned file only if it is inside this app's private cache; original gallery images are never deleted. Other system-created temporary files may remain until eviction. Android backup is disabled. Preferences, backend origin and explicitly saved text persist. Rotation is handled in the existing Activity without recreating the WebView; OS process death can lose unsaved task state. Camera restored-result handling recovers returned capture when Capacitor provides it.

## Device verification

Build and source checks are not proof of Android camera, recording or accessibility behavior. Record device evidence in `docs/android-test-results.md`.
Essential device checks: launcher start offline; camera/picker/cancel/denied-permission recovery; guided preview and background cleanup; recording WAV/header/duration; Bhashini ASR → translation → TTS; captions/typed phrases; Stop/replay/speed; language/preferences relaunch; modal-first Back; rotation/keyboard; TalkBack focus, labels and large text.
