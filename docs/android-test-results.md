# Android build verification — 11 October 2026

Status: **APK built and delivered; phone testing explicitly deferred by the user.**
No hosted HTTPS backend is available yet. Do not claim the complete live Android flow passed.

| Check | Result / evidence |
| --- | --- |
| Actual APK build | PASS: Gradle `assembleDebug` completed successfully |
| Package identity | `org.team31.roadsaathi`, launcher label RoadSaathi, minimum API 24, target API 36 |
| Signing | PASS: `apksigner verify`, APK Signature Scheme v2; development/debug signing |
| Bundled interface | PASS: required HTML/JS assets present, no remote `server.url` |
| Client credential scan | PASS: packaged asset inspection found no matching private `.env` credential values or private config/keystore files |
| Automated regression tests | PASS: 124 local tests, including native HTTPS resolution, backend authentication/origins, WAV header and interruption cleanup; these tests use mocks, not Android hardware |
| Install and launch from app drawer | NOT VERIFIED: no USB phone detected |
| Emulator attempt | Existing API 37.1 x86_64 / 16 KB Google Play image; emulator started with WHPX but remained offline to ADB. No successful installation or runtime test claimed |
| Real image → OCR/vision | NOT VERIFIED on Android; requires configured reachable backend and device |
| Microphone → Bhashini ASR / translated answer / TTS | NOT VERIFIED on Android; requires device and live backend |
| Typed communication / phrase board / device TTS | Packaged source preserved; runtime behavior and offline voice availability still require phone testing |
| Back, rotation, keyboard, permissions, background/resume | Handlers implemented; Android runtime checks pending |
| TalkBack / large text / focus and announcements | Device checks pending; packaging alone is not accessibility evidence |

Tooling: Windows, Node 24.16.0, Android Studio bundled JDK 21.0.10, Gradle 8.14.3 binary distribution, Android Gradle Plugin 8.13.0, SDK platform 36, build tools 35.0.0 installed by Gradle. Capacitor core/Android 8.5.3, App 8.1.2, Camera 8.2.5. Dependencies locked.

Temporary Gradle cache outside Documents and Windows selector options resolved the host-specific build failures. Maven DNS errors were retried; no model APIs were called during this task's verification.

APK: `deliverables/RoadSaathi-debug.apk`. Its exact SHA-256 is recorded in the adjacent `.sha256` file after final packaging. Re-run `scripts/verify-apk.ps1` and Android `apksigner` for subsequent builds.

Next device session: install APK, enter HTTPS backend + privately shared access code, take/pick/cancel a photo, deny/re-enable camera and mic, run one spoken exchange, confirm typed alternatives, relaunch preferences, test modal Back/rotation/keyboard/background interruption, then enable TalkBack and test every essential action. Preserve the hourly provider allowance and avoid automatic retries.
