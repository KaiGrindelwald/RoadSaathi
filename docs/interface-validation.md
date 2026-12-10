# Interface redesign validation — 11 October 2026

## Completed

| Check | Actual result |
| --- | --- |
| Regression suite | 128 passed, 0 failed. Provider transports are mocked. |
| Android compilation | `assembleDebug` succeeded with bundled assets, JDK 21, Gradle 8.14.3 and existing Android SDK. |
| APK signature | Android APK signature scheme v2 verifies; one debug signer. Development build, not a release-signed build. |
| Packaged assets | 37 assets scanned; required interface present, no remote `server.url`, no matching configured `.env` credential values or private configuration files. |
| Read / Talk / Settings at 360, 390, 412 CSS px | Browser DOM measurements: no horizontal overflow; visible buttons, selects and disclosure controls meet 48px minimum dimensions. Checkbox rows provide larger label hit areas. |
| Landscape 844 × 390 | Read home inspected and screenshot saved; natural vertical scrolling, stable navigation. |
| Hindi | Settings and result rendered with localized essential controls; no missing glyphs observed in browser screenshots. Speech-speed choices are localized too. |
| Telugu with larger text and controls, 360px | Rendered screenshot inspected; no horizontal overflow or missing glyphs observed. Device font scaling is not yet verified. |
| Photo → review → result | Real selected EXIT image reached a **fixed, synthetic OCR response** from the UI fixture server. This checks file handling and UI transitions, not OCR accuracy or cloud availability. |
| Accept an OCR reading | Browser observed `confirmed: false` after “Use this reading”; unconfirmed notice remains. |
| Correct a reading | Typed `EXIT →`, generated fixture result, corrected to `EXIT ←`; displayed arrow explanation changed to left. |
| Optional next action | Starts only on button selection; answer panel becomes visible even for unconfirmed text. No visual verification checkbox required. |
| Result → Ask someone | Current sign text carried into the Talk composer. |
| Hand-over | Bundled Hindi/Telugu phrase text displayed in full-screen message with language, original wording and explicit audio action. These phrases are authored translations, not newly generated live output. |
| Let them reply | Telugu phrase set staff language to Telugu, selected their turn, and focused `interpThemText`. |
| Language change | Current sign text and result retained; new-language explanation is an explicit action. |
| Relaunch persistence | Browser reload retained typing preference, reduced motion and language. Photos and conversations were not restored. |
| Console | No error entries returned from the preview's captured browser error log at the inspected checkpoint. |
| Error recovery | Unit checks cover concise localized backend, provider, unreadable-image, microphone, camera, audio, no-speech and allowance errors while keeping request diagnostics separate. |
| Model calls during redesign QA | **Zero live model calls.** UI fixtures and mocked regression transports only. |

Color contrast was calculated using WCAG relative luminance, not assumed from the palette. Normal-text pairs tested: navy on warm canvas/white/yellow, secondary text on canvas, caution on its light background, and error on canvas. All exceed 4.5:1. Meaningful field/control borders use a darker border token rather than the decorative divider token. Selected navigation also has a visible underline.

## Screenshots

These are **browser previews**, not Android device screenshots:

- [Read home](interface-screenshots/read-390.jpg)
- [Review](interface-screenshots/review-390.jpg)
- [Corrected result](interface-screenshots/result-390.jpg)
- [Talk composer](interface-screenshots/talk-390.jpg)
- [Hindi settings](interface-screenshots/settings-hindi-390.jpg)
- [Hindi hand-over](interface-screenshots/show-message-hindi-360.jpg)
- [Enlarged Telugu](interface-screenshots/read-telugu-large-360.jpg)
- [Landscape](interface-screenshots/read-landscape.jpg)

## Remaining device and hosting checks

ADB returned an empty device list. The user previously deferred phone testing. Installation/launcher, actual camera and microphone permission denial/recovery, live WAV ASR, TTS media playback, Android Back/resumption, keyboard overlap, system font scaling, rotation and TalkBack are **not verified in the packaged Android runtime**. Native Java code compiled; that is not evidence of successful runtime behavior.

No HTTPS backend is hosted yet. The APK opens from packaged interface assets and offers backend setup under Settings. Server OCR (including Tesseract), cloud translation, ASR, Bhashini TTS and AI require the configured reachable backend. Device speech depends on installed Android voices. Full online end-to-end acceptance remains pending hosting and phone testing. The local fixture server is not a substitute for either.

Use `docs/android.md` for installation/build/backend steps and `docs/interface-redesign.md` for flow, components and rationale. Existing hackathon deliverables remain intact.
