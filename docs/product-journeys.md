# RoadSaathi: complete journeys

Audit: 11 October 2026, 06:41 IST. Preserve API contracts, submissions and user preferences. Capacitor bundles the interface. OCR (including Tesseract), translation, ASR and AI require the server. Authored phrases open offline; device speech requires installed voices.

## Five priority mismatches

1. Cancelled translations can become fallback turns and reopen a handoff. Language changes can label old responses as a new language.
2. Questions lose their draft before a successful response.
3. Review playback lacks an adjacent Stop; cancellation is late in reading order.
4. Partial/conflicting evidence is buried in diagnostics; saved text has no age warning.
5. Prepared messages are buried, with no clear editable original-message handoff from the composer.

## Scenario matrix: acceptance plan

| Scenario and goal | Channels / arrangement | Action and confirmation | Recovery / completion |
|---|---|---|---|
| Blind + no speech: read and ask staff | Named controls, typing, optional listening; linear review | Continue unconfirmed, correct, or Ask someone; no mandatory visual check | Early Stop; carry actual sign and destination. TalkBack device test pending. |
| Low vision + captions / glare | Larger text and contrast independently; natural scrolling | Meaning beside answer controls | Correct reading; uncertainty expressed in words; narrow layout does not clip. |
| Deaf user speaking | Microphone with visible recording / transcript | Finish and read answer | Cancel or type; actual Android recording pending. |
| Speech-impaired user / driver | Editable prepared questions and text in main action area | Show original or Translate; Play separately | Clear original-language fallback, other person types reply. |
| Enlarged Hindi / Telugu + keyboard | Rem type, wrapping controls, input scroll margin | Type and Send | Draft survives failures. Actual Android keyboard test pending. |
| Return after interruption | Actual session goal / question summary | Continue reading; Back preserves inputs | Ignore late replies; background releases capture / recording. Process death recovery not promised. |
| Partial / conflicting sign | Evidence note before acceptance | Correct, retake, ask staff or continue unconfirmed | No invented verification, confidence or route safety. |
| Slow / unreachable backend | Early status / Cancel | Wait or explicitly retry | Keep draft; no late surprise modal or automatic retries. |
| Old saved sign | Save date, or unknown date for legacy text | Review / correct | Warn that conditions may have changed; never restore confirmation. |
| One hand / noise / no sound | 48px targets, optional 64px; full written messages | Show and receive typed reply | No gesture-only action; handoff hides private history. |

## Decisions and identity

User need → decision → benefit → trade-off → validation:

- No speech → editable composer and visible prepared questions → usable communication → more text on Talk → edit / show / reply checks.
- Interrupted task → early Stop / Cancel, response guards → no surprise modal → server work may still consume quota → delayed response cancellation test.
- Uncertain evidence → separate words, meaning and confirmation with partial/conflict notices → informed continuation → agreement still does not verify a sign → fixture QA.
- Carry goal → actual destination / question summary → less re-entry → session only → Read / Talk / Back check.
- Recognize old text → dated saves preserving legacy strings → clear current-condition warning → old dates unknown → migration tests.

Three signature elements: evidence-led reading, private full-screen communication handoff, actual-state task summary. Capture remains real brightness/motion/edge heuristics, not sign detection.

Directions considered: instrument dashboard (too technical); transport board (too dense); warm wayfinding (chosen). Continue shared navy / yellow / paper tokens, deliberate hierarchy and stable controls. Components: task title + Back; evidence note; composer + prepared questions; full-screen message; summary; early interruption controls. Existing token definitions are in `public/style.css`: rem typography, 48px controls / 56px primary / optional 64px, 3px focus outline, 8px radius, 12–24px spacing, reduced motion. No second style stack or framework.

## Evidence boundary

Browser fixtures test interactions, not model accuracy. No connected ADB phone at audit; actual TalkBack, switch input, camera/microphone, system font scaling, keyboard and Android lifecycle tests remain pending. No certification or user-research claims.

## Build–check–improve record

1. **Speech-free communication.** Acceptance: editable question, distinct Show / Translate / Play, typed reply, no required microphone. Browser handoff initially hid the untranslated notice in Original wording; fixed to show it above the message. Retested: explicit label, Reply focuses the other person's textarea, authored phrase Edit restores the own-language draft. Android project compiled; phone behavior untested.
2. **Interruption and recovery.** Acceptance: failed and cancelled questions retain drafts; no late modal or answer after navigation. Tested a 503 fixture and a delayed 12-second fixture, cancelled then navigated to Talk. Draft remained; dialog stayed closed. Added a transport test that deliberately ignores AbortSignal; its late success is rejected. Inputs are only cleared after success. No automatic retry.
3. **Evidence and enlarged text.** Acceptance: opposite observations visibly warn and cannot become a combined spoken direction. Real supplied EXIT image went through the upload/preparation path against deliberately contradictory fixed OCR/vision fixtures. Warning appeared before Use reading, but readback still merged opposite directions; corrected and regression-tested. Telugu composer at 390×844, root type 20px: no horizontal overflow, all visible buttons/selects/summaries at least 48px. Screenshot is a browser preview, not an Android screenshot. Actual OS scaling is wired through WebView text zoom and requires phone testing.

## Final checks and limits

- `npm.cmd test`: **133 passed**, including saved-text migration, stale response cancellation and conflicting-arrow readback. These use local mocks; zero live model calls.
- Android: debug APK assembled successfully; bundled assets, no development `server.url`, signature and credential exclusion checked. Final artifact and checksum: `deliverables/RoadSaathi-debug.apk` and adjacent `.sha256`.
- Final APK SHA256: `ca8d9f21b6321aed0c2160987d4cae34b966cdbdbd56409510abff6537f4ff3e`; 40 packaged interface assets; APK Signature Scheme v2 verified. This is a debug-signed development build, not a release-store build.
- Manual browser: typed EXIT → explanation keeps confirmation false; destination summary carries across Read/Talk; failed question draft survives; early Cancel works; original message and typed reply work; phrase editing returns correct-language input; enlarged Telugu has no page overflow.
- Preference preview explicitly started browser playback, exposed Stop, and retained its text equivalent; audible output and Android voices were not independently assessed. Failed translation handoff visibly labels the untranslated original and retains its draft. Preferences survived browser reload.
- Expected fixture failures produce diagnostic console errors plus actionable task messages. They are not uncaught JavaScript failures.
- Camera/microphone permission denial and interrupted recording have explicit recovery instructions and typed/upload alternatives. WAV generation and track release have automated tests. Actual Android permission recovery, TalkBack, sound-off device behavior and camera preview remain pending.
- Partial OCR fixture exists; weak-output detection is covered in the existing tests. This cycle did not establish recognition accuracy or live Bhashini/AI performance.
- Keyboard scrolling, Back/modal priority, rotation and background cancellation are implemented; they are implementation-reviewed, not device-verified. No connected phone/emulator was available.
- Session context survives screen navigation, not process death. Only explicitly saved text and preferences persist. Legacy saved strings are kept, dates remain unknown; loaded text never restores confirmation.
- Hosting remains required for online use. Installed assets and authored phrases open without hosting; cloud and server Tesseract OCR do not run on the phone.
- Full switch-access testing, on-device OCR, haptics preferences and accessibility certification are outside completed validation. No support is inferred from disability or voice.

Sources for implementation: [Android touch targets](https://support.google.com/accessibility/android/answer/7101858), [WebView text zoom](https://developer.android.com/reference/android/webkit/WebSettings#setTextZoom(int)), [Android configuration](https://developer.android.com/reference/android/content/res/Configuration#fontScale), [Capacitor bundled assets](https://capacitorjs.com/docs/basics/workflow).

Screenshots: `docs/interface-screenshots/journey-original-message.jpg` and `journey-talk-telugu-large.jpg`; earlier Read / review / Settings screenshots remain in the same directory.
`journey-translation-failure.jpg` shows the full-screen original-language recovery state.
