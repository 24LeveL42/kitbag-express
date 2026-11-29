// Run: node tests/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');
const CFG = {
  pricing: [{ daysBefore: 3, price: 39 }, { daysBefore: 2, price: 42 }, { daysBefore: 1, price: 47 }],
  campCollectDaysBeforeEnd: 1,
  minLeadDays: 1
};
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

t('prices per tier', () => {
  assert.strictEqual(L.priceFor(3, CFG), 39);
  assert.strictEqual(L.priceFor(2, CFG), 42);
  assert.strictEqual(L.priceFor(1, CFG), 47);
  assert.strictEqual(L.priceFor(5, CFG), null);
});

t('schedule: ICT 11–21 Jan 2027, 3-day pickup', () => {
  const s = L.schedule('2027-01-11', '2027-01-21', 3, CFG);
  assert.deepStrictEqual(s, { homePickup: '2027-01-08', campDrop: '2027-01-11', campCollect: '2027-01-20', homeReturn: '2027-01-20' });
});

t('schedule crosses month boundary', () => {
  assert.strictEqual(L.schedule('2027-03-01', '2027-03-10', 2, CFG).homePickup, '2027-02-27');
});

t('pickup options: early booking has all 3', () => {
  const o = L.pickupOptions('2027-01-11', '2026-12-01', CFG);
  assert.deepStrictEqual(o.map((x) => [x.daysBefore, x.available]), [[3, true], [2, true], [1, true]]);
});

t('pickup options: booking 3 days out loses the 3-day tier', () => {
  // today 8 Jan → 3-day pickup would be 8 Jan (lead 0) = unavailable; 2-day = 9 Jan ok
  const o = L.pickupOptions('2027-01-11', '2027-01-08', CFG);
  assert.deepStrictEqual(o.map((x) => x.available), [false, true, true]);
});

t('validate: too late', () => {
  assert.match(L.validateIct('2027-01-11', '2027-01-21', '2027-01-10', CFG), /Too late/);
});

t('validate: end before start', () => {
  assert.match(L.validateIct('2027-01-11', '2027-01-11', '2026-12-01', CFG), /after the start/);
});

t('validate: ok', () => {
  assert.strictEqual(L.validateIct('2027-01-11', '2027-01-21', '2026-12-01', CFG), '');
});

t('status by date', () => {
  const s = L.schedule('2027-01-11', '2027-01-21', 3, CFG);
  assert.strictEqual(L.statusOn(s, '2027-01-01'), 0);
  assert.strictEqual(L.statusOn(s, '2027-01-08'), 1);
  assert.strictEqual(L.statusOn(s, '2027-01-11'), 2);
  assert.strictEqual(L.statusOn(s, '2027-01-20'), 3);
  assert.strictEqual(L.statusOn(s, '2027-01-21'), 4);
});

t('validators', () => {
  assert.ok(L.validMobile('9123 4567'));
  assert.ok(!L.validMobile('6123 4567'));
  assert.ok(L.validPostal('520123'));
  assert.ok(!L.validPostal('52012'));
  assert.ok(L.validEmail('a@b.sg'));
  assert.strictEqual(L.parseDate('2027-02-30'), null);
});

t('booking id', () => {
  assert.strictEqual(L.bookingId('2027-01-11', 42), 'KBX-2701-0042');
});

const CFG2 = Object.assign({ camps: ['Camp A'] }, CFG);
const good = { name: 'Hafiz', rank: '3SG', unit: 'Alpha', mobile: '9123 4567', email: 'h@x.sg', postal: '520123', address: '1 Road', camp: 'Camp A', ictStart: '2027-01-11', ictEnd: '2027-01-21', daysBefore: 2 };

t('buildOrder: server sets price and schedule, ignores client price', () => {
  const r = L.buildOrder(Object.assign({ price: 1 }, good), '2026-12-01', CFG2);
  assert.ok(r.order, r.error);
  assert.strictEqual(r.order.price, 42);
  assert.strictEqual(r.order.homePickup, '2027-01-09');
  assert.strictEqual(r.order.status, 'pending_payment');
  assert.strictEqual(r.order.mobile, '91234567');
});

t('buildOrder: rejects expired pickup tier', () => {
  const r = L.buildOrder(Object.assign({}, good, { daysBefore: 3 }), '2027-01-08', CFG2);
  assert.match(r.error, /no longer available/);
});

t('buildOrder: rejects unknown camp and bad mobile', () => {
  assert.match(L.buildOrder(Object.assign({}, good, { camp: 'X' }), '2026-12-01', CFG2).error, /camp/);
  assert.match(L.buildOrder(Object.assign({}, good, { mobile: '123' }), '2026-12-01', CFG2).error, /mobile/);
});

t('status flow', () => {
  assert.strictEqual(L.nextStatus('pending_payment'), 'paid');
  assert.strictEqual(L.nextStatus('camp_collected'), 'returned');
  assert.strictEqual(L.nextStatus('returned'), null);
  assert.strictEqual(L.nextStatus('cancelled'), null);
  assert.strictEqual(L.statusInfo('at_camp').step, 2);
  assert.ok(!L.isStatus('hacked'));
});

console.log(`\n${n} tests passed`);
