# RoadSaathi on an Android phone — demo runbook

The app runs on the laptop (Node server + local OCR + Bhashini calls). The phone is just the browser. The **camera and microphone only work in a secure context**: `https://…` or `http://localhost`. Pick option A or B.

Start the server first (port 3000):

```bash
source ~/.nvm/nvm.sh && nvm use      # Node 22 (.nvmrc)
npm start                            # http://127.0.0.1:3000
```

## A. USB + `adb reverse` (recommended: no internet needed for the phone link)

1. Phone: Settings → About phone → tap *Build number* 7 times → Developer options → enable **USB debugging**. Plug in via USB and accept the RSA prompt.
2. Laptop: install adb if missing (`sudo apt install adb`; it is **not** installed on the dev laptop by default). Check `adb devices` shows the phone as `device`.
3. `adb reverse tcp:3000 tcp:3000`
4. Phone Chrome → open **http://localhost:3000**. `localhost` is a secure context, so the photo camera (`capture="environment"`), the microphone and the service worker all work.
5. Chrome menu (⋮) → **Add to Home screen / Install app** (or tap the *Install app* button in the page header). It then opens full-screen like an app.

`adb reverse` is cleared when the cable is unplugged or `adb` restarts; re-run step 3.

## B. HTTPS tunnel (works over mobile data / any Wi-Fi)

```bash
cloudflared tunnel --url http://127.0.0.1:3000     # prints https://<random>.trycloudflare.com
# or
ngrok http 3000                                    # prints an https://….ngrok-free.app URL
```

Open the printed `https://…` URL on the phone. Camera, mic and install all work.

**The tunnel URL is public** and the API behind it spends the team's Bhashini model allowance. Do not share the URL, and stop the tunnel (Ctrl+C) right after the demo.

## C. Same Wi-Fi, plain http (view only — no camera/mic)

```bash
HOST=0.0.0.0 npm start        # then phone: http://<laptop-ip>:3000   (hostname -I)
```

Pages and examples load, but `http://<laptop-ip>` is **not** a secure context, so Chrome blocks `getUserMedia` (microphone), the service worker and install. The file picker may still offer the camera on some phones, but do not rely on it. The app shows an "Insecure: no camera/mic" label when this happens. Also allow port 3000 through the laptop firewall, and stop binding to `0.0.0.0` after the demo.

## Pre-demo checklist

- [ ] Node 22 (`node -v`), `npm ci` done, local OCR data installed (`npm run setup:ocr`).
- [ ] `.env` present with provider keys (copy from `.env.example`; never commit it).
- [ ] `npm test` is green.
- [ ] Quota: open `http://127.0.0.1:3000/api/budget` — check calls used this hour (default cap 300 per model per rolling hour; set PROVIDER_CALLS_PER_HOUR).
- [ ] Phone: brightness up, **Do Not Disturb** on, volume up, battery > 50 %, Chrome updated.
- [ ] Visual-access demo: turn on **TalkBack** (Settings → Accessibility) and rehearse the swipe order once.
- [ ] Printed or on-screen real signs ready; photograph with good light, dark text on light background works best.
- [ ] Allow camera and microphone when Chrome asks (Site settings if you tapped "Block").
- [ ] Open the app once on the connection you will demo with, so the shell is cached.

## What works offline

Once opened over a secure origin, the service worker caches the app shell (HTML, CSS, JS, icons), so the page reopens even if the link drops. While the **laptop server is running** and reachable (USB or the same network), local Tesseract OCR, the built-in examples, the rule-based explanation in English and the phrase board all work with **no internet**. Live Bhashini services (translation, speech recognition, text to speech, cloud OCR) and the AI summary need internet on the laptop; the app falls back to browser speech where it can and says so. API responses are never cached by the service worker. If the laptop server is stopped, only the cached page shell loads and nothing can be analysed.
