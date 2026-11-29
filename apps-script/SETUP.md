# Kitbag Express backend setup (Google Sheets, free) · ~10 min

Do this with the Google account that will own the business data.

## 1. Sheet + script
1. Go to **sheets.new** and name the sheet `Kitbag Express Orders`.
2. **Extensions → Apps Script**.
3. Rename `Code.gs` content: delete everything, paste `apps-script/Code.gs`.
4. Click **+ → Script**, name it `config`, paste all of `js/config.js`.
5. Click **+ → Script**, name it `logic`, paste all of `js/logic.js`.
6. **Project Settings (gear) → Time zone: (GMT+08:00) Singapore**.

## 2. Admin password
**Project Settings → Script properties → Add script property**
- Property: `ADMIN_KEY`
- Value: a long password only you know (this is your admin dashboard login)

## 3. First run
In the editor, pick function **setup** → **Run** → allow the permissions
(Google will warn "unverified app": Advanced → Go to project → Allow. It's your own script.)
A `Bookings` tab appears in the sheet.

## 4. Publish the API
**Deploy → New deployment → type: Web app**
- Execute as: **Me**
- Who has access: **Anyone**
→ Deploy → copy the **Web app URL** (ends in `/exec`).

## 5. Connect the app
In `js/config.js` set:
```js
apiUrl: 'https://script.google.com/macros/s/XXXX/exec',
paynow: { uen: 'YOUR-UEN', mobile: '', name: 'Kitbag Express' },
```
Commit + push. Open `admin.html` and log in with your ADMIN_KEY.

## Changing prices or camps later
Edit `js/config.js` in the app **and** paste it again into `config.gs`,
then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
(The URL stays the same.)

## Limits (free Gmail account)
About 100 emails/day and plenty of requests for a small business. Google Workspace accounts get more.
