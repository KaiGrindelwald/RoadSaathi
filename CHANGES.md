# Polish pass (Dec 2026)

Verified here: `npm ci && npm test` gives 136 tests: 135 pass, 1 skipped (Tesseract data not downloaded). 3 tests are new; 2 of them fail on the old code.

## Fixed (server.mjs)
- Hindi/Telugu request bodies could be corrupted. The body reader appended each network chunk to a string, which
  decodes every chunk on its own. A Devanagari or Telugu character (3 UTF-8 bytes) that straddled a chunk boundary
  turned into U+FFFD replacement characters before it reached OCR, translation or the LLM. The reader now collects
  Buffers and decodes once. It also counts bytes as they arrive: the old code re-measured the whole string on every
  chunk, which is quadratic up to the 10 MB cap.
- A malformed URL (`/%E0%A4`) made `decodeURIComponent` throw and returned a 500. It now returns 400.
- A directory path (`/icons/`) returned 500 (EISDIR). It now returns 404.

## Know this before an interview
- Rate limits key on `req.socket.remoteAddress`. Behind a reverse proxy or load balancer, every user shares the
  proxy's IP and therefore one bucket. The fix is a trusted-proxy setting that reads `X-Forwarded-For` only from known
  proxies. Never trust that header from arbitrary clients.
- Sessions and rate-limit windows are in-process `Map`s, so they reset on restart and don't work across instances.
  Redis or similar would fix both.
- The call budget counts failed provider attempts on purpose, so retry storms can't burn the quota.

## Likely interview questions
1. Why pivot hi↔te through English instead of translating directly? What does pivoting cost in quality?
2. How do you keep an LLM answer grounded in the OCR'd sign text, and what happens when OCR confidence is low?
3. Why exchange the access code for a short-lived session token instead of shipping a key in the APK?
4. How did you test accessibility flows without a physical device? (Be honest: TalkBack testing is still pending.)

---

# Changes in this drop (RoadSaathi mirror)

Source: `IIIT-ECell/megathon26-chamaleon` (private, archived, so recruiters get a 404). Target: a new public repo `KaiGrindelwald/RoadSaathi`.

Verified here: `npm ci && npm test` gives 133 tests, 132 pass, 1 skipped (local Tesseract data not downloaded). A secret scan found no credentials: `.env` and `providers.local.json` were never committed, and the only "Bearer" string is a test fixture.

- Code is unchanged; the export comes from HEAD of the org repo.
- Removed binaries from the tree: both debug APKs and `Team31-code.zip` (a duplicate of the source). The latest APK (1.0.1, layout fix) is in `_release_assets/roadsaathi/` in this zip; attach it to a GitHub Release instead of committing it.
- README: added a portfolio header (what it is, an architecture sketch, engineering highlights, test status) above the original setup instructions, and pointed the APK link at Releases.
- Added `.github/workflows/test.yml` (Node 22, `npm ci`, `npm test`).

TODO before publishing: fill in the team-members line in the README with your own role, and check with your teammates that they're fine with a public mirror (the MIT license already permits it).
