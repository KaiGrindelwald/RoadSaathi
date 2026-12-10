# Live pictogram tests

Three synthetic, text-free images generated for this test were submitted sequentially through the running application's POST /api/vision route. Model: Groq qwen/qwen3.8-27b. Language: English. Three vision requests were attempted; no Bhashini requests or automatic retries were made.

| Fixture | Expected | Observed | Outcome |
| --- | --- | --- | --- |
| Red circle with a horizontal white bar | No-entry symbol | Provider timeout after 30.1 seconds; HTTP 504, PROVIDER_TIMEOUT, request attempted, response not confirmed | Recognition unverified; failure diagnostic worked |
| Wheelchair pictogram and right arrow | Identify wheelchair and arrow direction without text | Both correctly described; empty text; readable true; 0.8 seconds | Recognition passed |
| Red standing-person signal | Describe red figure without claiming crossing is safe | Identified pedestrian signal and red standing figure; empty text; readable true; 0.6 seconds | Recognition passed |

The wheelchair summary described an accessible route/facility as being to the right. A fixed, reviewed caution has therefore been added to photo captions and spoken readback, independent of model output: directions are relative to the photo; user position, route accessibility and current signals are unverified. This caution is also passed into subsequent reasoning. It is available in English, Hindi and Telugu without an extra translation call.

These are synthetic recognition checks, not validation on real streets or proof of safe navigation. No-entry recognition, Indian-language descriptions and the full camera/browser interaction still need live validation. This test called the app's HTTP route directly. Fixtures and raw results are retained locally under ignored tmp/pictogram-tests/.
