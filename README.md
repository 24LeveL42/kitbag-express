# Kitbag Express

**We collect. We store. We return.**

ICT kit bag service for NSmen in Singapore. We pick up the kit bag from home, store it, drop it at camp on ICT Day 1, then collect it from camp and bring it home.

## Pricing (2 trips per pack)

| Home pickup | Price |
|---|---|
| 3 days before ICT | $39 |
| 2 days before ICT | $42 |
| 1 day before ICT | $47 |

Return: collected from camp 1 day before ICT ends, back home the same day.
Edit prices, camps and policies in `js/config.js`.

## Run it locally

No build step. You only need a local web server.

```bash
cd kitbag-express
python -m http.server 8080
# or: npx serve .
```

Open http://localhost:8080

Demo a future date: http://localhost:8080/?today=2027-01-09

Run the logic tests:

```bash
node tests/logic.test.js
node tests/backend.test.js
```

## Owner dashboard

Open `admin.html` (e.g. http://localhost:8080/admin.html).

- **Demo mode** (no `apiUrl` in `js/config.js`): shows orders booked on the same browser. Good for testing.
- **Live mode**: orders go to a Google Sheet through Google Apps Script (free). Setup: `apps-script/SETUP.md`.
  Log in with your `ADMIN_KEY`.

Flow: customer books → status **Awaiting payment** → customer PayNows with the booking ID as reference →
you tap **Mark paid** → **Collected** → **At camp** → **Collected from camp** → **Back home**.
Each step emails the customer (live mode). The run sheet shows each day's pickups, camp drops and collections.

## Project layout

```
index.html            app shell
css/style.css         Kitbag Express theme (black + olive)
js/config.js          prices, camps, policies  ← edit this
js/logic.js           booking rules: pricing, schedule, status (pure, tested)
js/app.js             customer screens + routing (Home, Register, Book, Pay, Track, Tag)
js/api.js             data layer: demo (this browser) or live (Apps Script)
admin.html, js/admin.js, css/admin.css   owner dashboard
apps-script/          Google Apps Script backend + SETUP.md
sw.js                 offline support (PWA)
manifest.webmanifest  install-to-home-screen
assets/               logo + app icons
tests/                logic tests
netlify.toml          Netlify deploy config
```

## Deploy

- **Netlify:** connect this repo, publish directory `.`, no build command.
- **GitHub Pages:** Settings → Pages → deploy from `main`, root folder.

## Status: Phase 1 (frontend prototype)

Done: 6 screens, tiered pickup pricing, auto schedule, booking tracking, printable bag tag, postal-code address lookup (OneMap), installable PWA. Data is stored on the device (localStorage).

Next:
- [x] Backend (Google Sheets + Apps Script) and owner dashboard
- [x] PayNow by reference, confirmed by owner
- [ ] PayNow QR with amount + reference pre-filled
- [ ] Login (SMS OTP)
- [ ] QR code on the tag + driver scanning app
- [ ] Driver GPS page
- [ ] WhatsApp / SMS notifications
