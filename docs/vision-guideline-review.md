# Vision feature review against supplied Megathon guidelines

Scope: the new vision feature, not certification of team eligibility, attendance, submission receipt or all prototype requirements.

- Sections 6 and 7 permit external cloud services and AI tools unless the problem statement restricts them. Vision uses the existing Groq account. The supplied Bhashini problem statement permits external AI and requires Bhashini exchanges; vision complements the existing Bhashini OCR/ASR/translation/TTS paths.
- Section 10 requires third-party models and APIs to be credited in README.md. Qwen3.8-27B and Groq are credited explicitly. The official Qwen model card identifies Apache-2.0. Model inference is accessed through the hosted API, not redistributed weights or an imported application.
- Sections 8 and 10 require development on the organizer repository with incremental history. Vision integration was committed as 7793ced on main in IIIT-ECell/megathon26-chamaleon; history was preserved.
- Sections 8 and 11 require a license and exclude large model weights from the repository. The project has an MIT LICENSE. Git tracks neither local model files nor .env nor provider credentials. Setup and configuration are documented in README.md.
- The problem statement calls for visual accessibility, English plus two Indian languages and graceful failures. Photo descriptions have text and spoken readback, English/Hindi/Telugu translation paths, uncertainty/retake messages, and OCR remains usable if vision fails. Reliable OCR text is preserved separately from the visual description. Next actions remain requested by the user.
- Prompts describe photographed arrows/signals without asserting live traffic safety, accessible routes or invented distances. These are model instructions, not a guarantee of model correctness; confirmation remains necessary.

Evidence: 114 passing automated tests; one live English EXIT-image vision result. Real pictograms/arrows and Hindi/Telugu vision descriptions still need live validation. No additional inference requests were made for this guideline review.

Submission obligations remain separate: organizers record main at the deadline, and PDFs/video/zip must meet the issued deliverable rules. A code push alone does not establish that those submissions were received. R1/R2 evaluation remains at the sponsors' discretion.
