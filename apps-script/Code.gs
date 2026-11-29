/**
 * Kitbag Express · Google Apps Script backend (free).
 *
 * Files in this Apps Script project:
 *   Code.gs    ← this file
 *   config.gs  ← paste js/config.js
 *   logic.gs   ← paste js/logic.js
 *
 * Script property ADMIN_KEY = the password for the admin dashboard.
 * Setup steps: see apps-script/SETUP.md
 */

const SHEET_NAME = 'Bookings';
const HEADERS = [
  'id', 'status', 'createdAt', 'updatedAt', 'paidAt',
  'name', 'rank', 'unit', 'mobile', 'email',
  'postal', 'unitNo', 'address', 'notes',
  'camp', 'ictStart', 'ictEnd', 'daysBefore', 'price',
  'homePickup', 'campDrop', 'campCollect', 'homeReturn', 'log'
];
const TZ = 'Asia/Singapore';

/* ---------- entry points ---------- */

function doGet() {
  return json_({ ok: true, service: 'kitbag-express', time: new Date().toISOString() });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (body.action) {
      case 'create': return json_(create_(body.booking));
      case 'track': return json_(track_(body.id, body.mobile));
      case 'list': requireAdmin_(body.key); return json_(list_(body.limit));
      case 'setStatus': requireAdmin_(body.key); return json_(setStatus_(body.id, body.status));
      default: return json_({ ok: false, error: 'Unknown action.' });
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ---------- actions ---------- */

function create_(input) {
  const r = KBX.buildOrder(input, todaySG_(), KBX_CONFIG); // server decides price + schedule
  if (r.error) return { ok: false, error: r.error };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties();
    const seq = Number(props.getProperty('SEQ') || 0) + 1;
    props.setProperty('SEQ', String(seq));
    const now = new Date().toISOString();
    const order = Object.assign(r.order, {
      id: KBX.bookingId(r.order.ictStart, seq),
      createdAt: now, updatedAt: now, paidAt: '', log: now + ' created'
    });
    sheet_().appendRow(HEADERS.map((h) => order[h] == null ? '' : String(order[h])));
    notify_(order, 'created');
    return { ok: true, order: public_(order) };
  } finally {
    lock.releaseLock();
  }
}

function track_(id, mobile) {
  const found = find_(String(id || ''));
  if (!found || found.order.mobile !== String(mobile || '').replace(/\s+/g, '')) {
    return { ok: false, error: 'Booking not found. Check the booking ID and mobile number.' };
  }
  return { ok: true, order: public_(found.order) };
}

function list_(limit) {
  const orders = readAll_().map((x) => x.order).reverse(); // newest first
  return { ok: true, orders: limit ? orders.slice(0, Number(limit)) : orders };
}

function setStatus_(id, status) {
  if (!KBX.isStatus(status)) return { ok: false, error: 'Unknown status.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const found = find_(String(id || ''));
    if (!found) return { ok: false, error: 'Order not found.' };
    const o = found.order;
    const now = new Date().toISOString();
    o.status = status;
    o.updatedAt = now;
    if (status === 'paid' && !o.paidAt) o.paidAt = now;
    o.log = (o.log ? o.log + '\n' : '') + now + ' ' + status;
    sheet_().getRange(found.row, 1, 1, HEADERS.length)
      .setValues([HEADERS.map((h) => o[h] == null ? '' : String(o[h]))]);
    notify_(o, status);
    return { ok: true, order: o };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- customer emails ---------- */

function notify_(o, event) {
  if (!o.email) return;
  const C = KBX_CONFIG;
  const f = (d) => KBX.fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
  const pay = C.paynow.uen ? 'UEN ' + C.paynow.uen : C.paynow.mobile ? 'mobile ' + C.paynow.mobile : '(PayNow details coming)';
  const msgs = {
    created: ['Booking received · ' + o.id,
      'Thanks ' + o.rank + ' ' + o.name + '! Your booking <b>' + o.id + '</b> is received.<br><br>' +
      'Please PayNow <b>$' + Number(o.price).toFixed(2) + '</b> to ' + C.paynow.name + ' (' + pay + ') with reference <b>' + o.id + '</b>.<br>' +
      'We confirm once payment is in.<br><br>Home pickup: ' + f(o.homePickup) + '<br>At camp: ' + f(o.campDrop)],
    paid: ['Payment confirmed · ' + o.id, 'Payment received. We\'ll collect your bag on <b>' + f(o.homePickup) + '</b>.'],
    collected: ['Bag collected · ' + o.id, 'We have your kit bag. It\'ll be at ' + o.camp + ' on <b>' + f(o.campDrop) + '</b>.'],
    at_camp: ['Bag at camp · ' + o.id, 'Your kit bag is at the Kitbag Express drop point at ' + o.camp + '. Good luck for ICT!'],
    camp_collected: ['Bag on the way home · ' + o.id, 'ICT done! We collected your bag from camp. It\'s on the way home.'],
    returned: ['Job done · ' + o.id, 'Your kit bag is back home. Thanks for using Kitbag Express. See you next ICT!'],
    cancelled: ['Booking cancelled · ' + o.id, 'Your booking ' + o.id + ' is cancelled. Reply to this email if that\'s a mistake.']
  };
  const m = msgs[event];
  if (!m) return;
  try {
    MailApp.sendEmail({ to: o.email, subject: 'Kitbag Express · ' + m[0], name: C.brand,
      htmlBody: m[1] + '<br><br>— ' + C.brand + '<br><i>' + C.tagline + '</i>' });
  } catch (e) { console.warn('email failed', e); }
}

/* ---------- sheet helpers ---------- */

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat('@'); // keep dates, mobiles as plain text
  }
  return sh;
}

function readAll_() {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const rows = sh.getRange(2, 1, n, HEADERS.length).getDisplayValues();
  return rows.map((r, i) => {
    const o = {};
    HEADERS.forEach((h, j) => { o[h] = r[j]; });
    o.price = Number(o.price);
    o.daysBefore = Number(o.daysBefore);
    return { row: i + 2, order: o };
  }).filter((x) => x.order.id);
}

function find_(id) {
  return readAll_().find((x) => x.order.id === id) || null;
}

function public_(o) {
  const c = Object.assign({}, o);
  delete c.log;
  return c;
}

function requireAdmin_(key) {
  const real = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!real) throw new Error('ADMIN_KEY is not set in Script properties.');
  if (String(key || '') !== real) throw new Error('Wrong admin password.');
}

function todaySG_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor: creates the sheet and asks for permissions. */
function setup() {
  sheet_();
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
    console.log('Now set ADMIN_KEY: Project Settings → Script properties → Add.');
  }
  console.log('Ready. Today in SG: ' + todaySG_() + '. Camps: ' + KBX_CONFIG.camps.join(', '));
}
