# Changes in this drop (RoadSaathi mirror)

Source: `IIIT-ECell/megathon26-chamaleon` (private, archived, so recruiters get a 404). Target: a new public repo `KaiGrindelwald/RoadSaathi`.

Verified here: `npm ci && npm test` gives 133 tests, 132 pass, 1 skipped (local Tesseract data not downloaded). A secret scan found no credentials: `.env` and `providers.local.json` were never committed, and the only "Bearer" string is a test fixture.

- Code is unchanged; the export comes from HEAD of the org repo.
- Removed binaries from the tree: both debug APKs and `Team31-code.zip` (a duplicate of the source). The latest APK (1.0.1, layout fix) is in `_release_assets/roadsaathi/` in this zip; attach it to a GitHub Release instead of committing it.
- README: added a portfolio header (what it is, an architecture sketch, engineering highlights, test status) above the original setup instructions, and pointed the APK link at Releases.
- Added `.github/workflows/test.yml` (Node 22, `npm ci`, `npm test`).

TODO before publishing: fill in the team-members line in the README with your own role, and check with your teammates that they're fine with a public mirror (the MIT license already permits it).
