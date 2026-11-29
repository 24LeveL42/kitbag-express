// Runs the Apps Script backend in Node with fake Google services. Run: node tests/backend.test.js
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = (p) => require('path').join(__dirname, '..', p);

function makeEnv(today) {
  const rows = [];
  const props = { ADMIN_KEY: 'secret' };
  const mails = [];
  const range = (r, c, nr, nc) => ({
    setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] = row.slice(); }); return this; },
    getDisplayValues() { return rows.slice(r - 1, r - 1 + nr).map((x) => x.slice(0, nc)); },
    setFontWeight() { return this; }, setNumberFormat() { return this; }
  });
  const sheet = {
    getLastRow: () => rows.length,
    getRange: (a, b, c, d) => (typeof a === 'string' ? range(1, 1, 0, 0) : range(a, b, c, d)),
    appendRow: (r) => rows.push(r.slice()),
    setFrozenRows() {}
  };
  const ctx = {
    console: { log() {}, warn() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => mails.push(m) },
    Utilities: { formatDate: () => today },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType() { return JSON.parse(s); } }) }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['js/config.js', 'js/logic.js', 'apps-script/Code.gs']) vm.runInContext(fs.readFileSync(path(f), 'utf8'), ctx, { filename: f });
  ctx.KBX_CONFIG.camps = ['Camp A'];
  const post = (body) => ctx.doPost({ postData: { contents: JSON.stringify(body) } });
  return { post, rows, mails };
}

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const env = makeEnv('2026-12-01');
const booking = { name: 'Hafiz', rank: '3SG', unit: 'Alpha', mobile: '91234567', email: 'h@x.sg', postal: '520123', address: '1 Road', camp: 'Camp A', ictStart: '2027-01-11', ictEnd: '2027-01-21', daysBefore: 1, price: 0 };
let id;

t('create: stored in sheet, price from server, email sent', () => {
  const r = env.post({ action: 'create', booking });
  assert.ok(r.ok, r.error);
  id = r.order.id;
  assert.strictEqual(id, 'KBX-2701-0001');
  assert.strictEqual(r.order.price, 47);
  assert.strictEqual(env.rows.length, 2); // header + 1
  assert.strictEqual(env.mails.length, 1);
  assert.match(env.mails[0].htmlBody, /\$47\.00/);
});

t('create: bad input rejected', () => {
  assert.strictEqual(env.post({ action: 'create', booking: Object.assign({}, booking, { camp: 'Nope' }) }).ok, false);
});

t('track: needs matching mobile', () => {
  assert.strictEqual(env.post({ action: 'track', id, mobile: '99999999' }).ok, false);
  const r = env.post({ action: 'track', id, mobile: '9123 4567' });
  assert.ok(r.ok);
  assert.strictEqual(r.order.status, 'pending_payment');
  assert.strictEqual(r.order.log, undefined);
});

t('admin: wrong key refused', () => {
  const r = env.post({ action: 'list', key: 'nope' });
  assert.strictEqual(r.ok, false);
  assert.match(r.error, /password/);
});

t('admin: list + setStatus + email', () => {
  assert.strictEqual(env.post({ action: 'list', key: 'secret' }).orders.length, 1);
  const r = env.post({ action: 'setStatus', key: 'secret', id, status: 'paid' });
  assert.ok(r.ok, r.error);
  assert.ok(r.order.paidAt);
  assert.strictEqual(env.post({ action: 'track', id, mobile: '91234567' }).order.status, 'paid');
  assert.match(env.mails[env.mails.length - 1].subject, /Payment confirmed/);
  assert.strictEqual(env.post({ action: 'setStatus', key: 'secret', id, status: 'hacked' }).ok, false);
});

t('second booking gets next id', () => {
  assert.strictEqual(env.post({ action: 'create', booking }).order.id, 'KBX-2701-0002');
});

console.log(`\n${n} backend tests passed`);
