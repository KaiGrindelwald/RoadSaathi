"""Build the anonymous three-page report; Python 3 + reportlab."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
import html
ROOT=Path(__file__).resolve().parents[1]
PAGES=[('Accessible city signage and communication',[
('Problem and audience','City signs mix unfamiliar scripts, abbreviated instructions and pictorial directions. Reading a sign is often followed by a question to a stranger. RoadSaathi supports blind and low-vision people, deaf and hard-of-hearing people, and people with speech impairments through independently selectable interaction preferences.'),
('Implemented Read journey','Take or upload a photo, review extracted words and optional visual evidence, correct or retake the reading, then obtain a concise explanation. Ask for a next action only when needed. Partial readings and conflicting arrows are surfaced. Users can ask someone or continue unconfirmed; visual verification is not mandatory.'),
('Implemented Talk journey','Keep the current sign and question, type or speak a message, translate between English, Hindi and Telugu, show it full-screen and optionally play speech. Each person has an independent language and can type a reply. Editable prepared questions and eight authored phrases support communication without speaking.'),
('Architecture','Capacitor bundles the vanilla HTML, CSS and JavaScript interface into an Android application. A Node backend performs Tesseract OCR, dispatches approved Bhashini / AnuvaadHub OCR, ASR, translation and TTS, and connects optional external reasoning and vision models. OCR and visual evidence identify words, arrows and pictograms; contradictions are not silently combined.'),
('Deployment boundary','This is a hybrid application, not a fully native widget interface. The installed interface opens offline. Online analysis requires a configured HTTPS backend; no hosted backend is supplied yet. The backend setup screen accepts its origin. Provider credentials stay on the server and are not packaged in the APK. The delivered APK is debug-signed for development.')]),
('Accessibility, uncertainty and recovery',[
('Independent accessible alternatives','Written answers accompany audio. Speech-input tasks have typing alternatives. Read-aloud, typing, larger text, high contrast, larger controls and reduced motion are independent preferences that persist locally. Review provides correction, retake, asking someone, unconfirmed continuation and an adjacent Stop action.'),
('Communication and continuity','Show original, Translate and Play are distinct actions. Full-screen handoff supports written replies and editing. The current sign, destination and last question remain available across Read and Talk. Changing language or navigating invalidates stale replies. Failed requests preserve typed drafts, and slow work exposes cancellation.'),
('Evidence and safety','Partial OCR and contradictory visual directions remain visibly uncertain. A photograph does not verify the user\'s position, route accessibility, obstacles or live traffic. RoadSaathi does not infer a disability or announce a centered sign without evidence. Interpretation is an observation, not permission to cross. Saved text is explicit, dated and removable, with an unknown-age warning for legacy entries.'),
('Precise offline behavior','Offline: bundled interface, preferences, authored phrases and explicitly saved text. Server Tesseract is not on-device OCR. Translation, ASR, AI and cloud TTS need a reachable backend and connectivity. Device speech depends on installed voices and is labelled. Session drafts are not promised to survive Android process death.'),
('Lifecycle and failure handling','Android hooks handle Back, pause, cancellation and release of capture/recording resources. Actual phone validation remains pending. Errors distinguish missing configuration, client validation, network failures, provider rejection and empty/invalid output. Browser and terminal diagnostics include request stage and identifiers without exposing credentials.'),
('Cost and backend protection','Requests have payload limits, timeouts, caching and a conservative per-model call budget. Failed calls may consume provider allowance. Public deployments require HTTPS, a private access code, short-lived sessions, permitted origins and rate limits; a static client token is not treated as a secret.')]),
('Validation, deliverables and limitations',[
('Completed verification','133 automated tests pass. Coverage includes API contracts, input limits, diagnostics, interpretation, uncertainty, cancellation, language changes, draft preservation, saved-text migration and phrase handoff. The Android APK builds and its signature verifies; packaged assets match the current frontend. Browser previews cover narrow layouts, enlarged Hindi/Telugu and recovery. They are not Android or TalkBack results.'),
('Historical live language evidence','Bounded synthetic tests on 10 October exercised six translation directions, English/Hindi/Telugu TTS WAV output and ASR round trips. Recorded translation latency was 0.3-1.6 seconds; one Hindi-to-Telugu text-and-speech exchange took 2.3 seconds. ASR inputs were clean synthesized speech, not noisy human recordings. See docs/live-validation.md for dates and exact scope.'),
('OCR and visual evidence','Synthetic cloud OCR showed weak English extraction, an exact Hindi sample and a Telugu conjunct error. Colour preparation recovered EXIT in the reported example; a separate server Tesseract check also returned EXIT. Of three synthetic vision tests, wheelchair plus right arrow and a red pedestrian signal were recognized; No Entry timed out at about 30 seconds. This is integration evidence, not aggregate street-sign accuracy. See docs/pictogram-test-results.md.'),
('Delivered and remaining','Source, MIT license, setup instructions, M1, M2, this report, PDF slides, a development APK and a code ZIP are included. The demo walkthrough uses the real browser interface, not Android hardware. Hosting, actual phone/TalkBack, Android camera/microphone and field evaluation remain pending. Priorities after submission: device testing, representative sign/speech evaluation and stable HTTPS hosting.'),
('Third-party attribution','Capacitor packages the interface and Tesseract.js supplies server OCR. Bhashini / AnuvaadHub supplies configured language APIs. Historical external AI tests used Groq-hosted open-weight reasoning and vision models. Libraries, services and models retain their own terms. Application source is MIT licensed. Small integration samples do not establish universal accuracy or safe navigation.')])]
def build():
 c=canvas.Canvas(str(ROOT/'deliverables/final_report.pdf'),pagesize=(595.28,841.89));c.setTitle('Team 31 - RoadSaathi Final Report');c.setAuthor('Team 31')
 style=ParagraphStyle('body',fontName='Helvetica',fontSize=10.2,leading=14.3,textColor=HexColor('#243B4C'))
 for index,(title,sections) in enumerate(PAGES,1):
  c.setFillColor(HexColor('#152B3C'));c.rect(0,765,596,77,fill=1,stroke=0);c.setFillColor(HexColor('#F5C84C'));c.setFont('Helvetica-Bold',11);c.drawString(42,811,'TEAM 31 | FINAL REPORT');c.setFillColor(HexColor('#FFFFFF'));c.setFont('Helvetica-Bold',19);c.drawString(42,782,'RoadSaathi');c.setFillColor(HexColor('#152B3C'));c.setFont('Helvetica-Bold',15);c.drawString(42,735,title);y=710
  for heading,body in sections:
   c.setFont('Helvetica-Bold',11);c.drawString(42,y,heading);y-=19;p=Paragraph(body,style);w,h=p.wrap(511,700)
   if y-h<54: raise ValueError(f'Overflow on page {index}: {heading}')
   p.drawOn(c,42,y-h);y-=h+20
  c.setFillColor(HexColor('#526877'));c.setFont('Helvetica',9);c.drawString(42,28,'Team 31 | 11 October 2026 | City signage');c.drawRightString(553,28,f'{index} / 3');c.showPage()
 c.save()
 parts=['<!doctype html><html lang="en"><meta charset="utf-8"><title>Team 31 final report</title><link rel="stylesheet" href="print.css"><body>']
 for title,sections in PAGES:
  parts.append('<section><p>TEAM 31 | FINAL REPORT</p><h1>RoadSaathi</h1><h2>'+html.escape(title)+'</h2>')
  for h,b in sections:parts.append('<h3>'+html.escape(h)+'</h3><p>'+html.escape(b)+'</p>')
  parts.append('</section>')
 (ROOT/'docs/report/final-report.html').write_text(''.join(parts)+'</body></html>',encoding='utf-8')
 print('Built three-page anonymous report.')
if __name__=='__main__':build()
