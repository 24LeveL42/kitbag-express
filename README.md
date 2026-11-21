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
```

## Project layout

```
index.html            app shell
css/style.css         Kitbag Express theme (black + olive)
js/config.js          prices, camps, policies  ← edit this
js/logic.js           booking rules: pricing, schedule, status (pure, tested)
js/app.js             screens + routing (Home, Register, Book, Pay, Track, Tag)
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
- [ ] Backend + database (bookings shared across devices, admin view)
- [ ] Real payments (PayNow / card via Stripe or HitPay)
- [ ] Login (SMS OTP)
- [ ] QR code on the tag + driver scanning app
- [ ] Admin/ops dashboard: daily pickup and camp drop lists
- [ ] WhatsApp / SMS notifications
