# RoadSaathi Android interface redesign

Design assumptions: predictable actions, readable answers and easy recovery matter more than decoration when using a phone in public. These are engineering assumptions, not findings from invented user research.

## Audit and flow

The inspected app stacked a promotional hero, settings, capture, empty result, phrases, interpreter and technical diagnostics. The replacement has three stable destinations: Read, Talk and Settings. Read home → camera/photo/text → review unconfirmed wording → explanation → optional question or Talk. Back returns to the home or reading without destroying the input. Talk uses one current speaker and a dedicated full-screen message. Settings holds combinable interaction preferences, explicitly saved text, backend setup and developer/demo diagnostics.

Accepting a reading is distinct from verifying it. “Use this reading” leaves `confirmed` false; an optional person-checked input remains available. Questions and optional next actions can use unconfirmed text; the server still receives that evidence flag. There is no verified-success badge or fabricated accuracy score. Next actions remain opt-in.

## Design system

`public/style.css` is the single interface stylesheet; the old ask/interpreter/condition/output/mobile layers are no longer loaded. `native.css` only handles runtime safe areas and backend form behavior. Navy ink, warm canvas, white surfaces and a sparse yellow selection indicator follow public-wayfinding conventions. `shell.js` implements navigation, review/result structure, modal hand-over and persistence. `ui-copy.js` centralizes essential English/Hindi/Telugu labels and concise task errors. Existing backend contracts and feature modules remain in use.

Reusable patterns: app bar, labeled bottom navigation, primary/secondary actions, text fields and language selectors, review, evidence label, uncertainty notice, processing/cancel state, recording control, conversation turn, hand-over message, preference row and developer disclosure. All use shared color, spacing, type and control states. System sans-serif uses Android's installed Indic font fallbacks; no remote fonts or font licensing dependency was added.

Preferences combine rather than infer a medical condition: read aloud, always-written captions, larger text, contrast, typing preference, larger controls, reduced motion and speech speed. Read aloud defaults off; TalkBack users can leave it off to avoid duplicate speech. Saved text is explicit and deletable; photos, recordings and conversations are not persisted by this redesign.

Reference targets: [Android accessibility, including 48dp targets](https://developer.android.com/guide/topics/ui/accessibility/views/apps-views) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/). These are implementation references, not a claim of complete compliance. Device TalkBack and runtime verification remain separate from browser measurements.

## Validation

See `docs/interface-validation.md` for actual screenshots, measured contrast, viewport checks, regression tests, APK verification and device limitations. The local preview harness `node scripts/ui-preview.mjs` binds localhost:3001, serves deterministic test fixtures and makes zero model calls. Its translations are intentionally original wording and labeled as fixtures; it must never be used as a production backend.
