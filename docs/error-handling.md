# Service diagnostics

Each service failure identifies its stage, provider/model when known, recovery action, and evidence of a request attempt. Request attempted does not mean the provider received it. Timeouts and connection failures preserve that distinction.

Validation, missing configuration and the local call cap are rejected before the affected provider request. HTTP and application-level failures identify a confirmed provider response. Empty or malformed responses identify unusable output. A successful response is not an accuracy guarantee.

Cloud OCR failures remain visible when local Tesseract succeeds. Both causes survive if the fallback also fails. Uncertain recognised text prompts correction rather than pretending OCR is reliable. OCR is separate from reasoning and vision models.

Cloud OCR also falls back once to local Tesseract when its returned reading contains fewer than three letters/digits or reports confidence below 50. This heuristic detects weak readings, not all recognition mistakes. A weak local result prompts manual correction; it never triggers another cloud call. Both stages retain diagnostics and the original/prepared image label. Preparation metadata does not change provider cache keys. Recognised text remains unconfirmed until the user checks it against the sign.

The recent service diagnostics panel retains twelve request outcomes in memory; it does not store uploaded files, transcripts, prompts, tokens or provider response bodies. Cached results explicitly identify that no new provider call occurred. Each diagnostic describes its stage; a failure late in a multi-stage operation does not imply earlier stages made no calls.

Browser connection failures and client timeouts report unknown provider-call status. HTTP 405 explains a stale or incompatible backend. Provider failures are not automatically retried. Existing model allowance and successful-response caches remain in place.

Tests cover validation, missing configuration, authentication rejection, rate limits, HTTP 500, timeout, connection errors, empty/malformed output, local fallback failure, AI failure and browser/backend errors using simulated responses. No new live-model checks were performed for these changes.
# Console and terminal evidence

POST API requests log `[RoadSaathi request]` on arrival and `[RoadSaathi service]` on completion in the terminal. The browser logs the same service outcome with a matching `requestId` from the `X-Request-Id` response header. Errors use `console.error`, fallback and weak-reading outcomes use `console.warn`, and successful operations use `console.info`. Metadata includes the route, HTTP status, stage, model, error code, API attempt and provider response evidence. Logs exclude images, recognized text, transcripts, credentials and raw provider responses.

A short OCR reading is a quality warning even when HTTP succeeds. The readback shows the actual request failure or weak-reading evidence instead of always asking the user to move closer. Browser image quality checks explicitly report that no API call occurred; those checks appear only in the browser because they never reach the server. Enable **Preserve log** in browser DevTools to retain diagnostics across refreshes.
