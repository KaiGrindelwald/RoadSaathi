# Android dependency and migration checklist

Audit at 04:46 IST, 11 October 2026. Existing HTML/CSS/ES modules remain in `public/`.
Capacitor packages a hybrid WebView application with bundled interface assets, not a native-widget rewrite.

| Runs on phone | Requires Node backend |
| --- | --- |
| Interface, preferences, bundled phrase text, image preparation, guided camera frame checks | Tesseract "local OCR" runs on the server |
| Microphone capture and PCM/WAV encoding, audio playback | Bhashini OCR, ASR, translation and TTS |
| Typed input and captions | Vision, AI explanation, follow-up questions, interpreter translation |
| Device speech fallback, only where an installed engine/voice supports it | Provider credentials, quotas, caching, diagnostics |

Migration checklist:
- Bundle interface assets; no remote `server.url`.
- Route every API operation through one HTTPS backend resolver, including budget fetch.
- Add backend setup, ephemeral authentication, strict origin/preflight handling and abuse limits.
- Native system camera/photo picker; preserve WebView guided capture and valid 16 kHz mono PCM WAV.
- Stop capture, recording and playback on background; invalidate interrupted requests.
- Modal-first Android Back; preserve task text on rotation and preferences across relaunch.
- No automatic durable photo/audio/conversation storage; optional saved text is explicit.
- Disable PWA install/service-worker machinery in native builds; describe offline scope accurately.
- Build debug APK first, install on connected phone, then verify camera, mic, TalkBack and services.

Sources: [Capacitor configuration](https://capacitorjs.com/docs/config),
[Camera](https://capacitorjs.com/docs/apis/camera), [App lifecycle](https://capacitorjs.com/docs/apis/app),
[Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps).
