/* Kitbag Express · pure booking logic (no DOM). Tested in tests/logic.test.js */
(function (root) {
  const DAY = 24 * 60 * 60 * 1000;

  function parseDate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
  }

  function toISO(dt) {
    const p = (n) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
  }

  function addDays(iso, n) {
    const dt = parseDate(iso);
    if (!dt) return null;
    dt.setDate(dt.getDate() + n);
    return toISO(dt);
  }

  function daysBetween(aIso, bIso) {
    const a = parseDate(aIso), b = parseDate(bIso);
    if (!a || !b) return NaN;
    return Math.round((b - a) / DAY);
  }

  function fmt(iso, opts) {
    const dt = parseDate(iso);
    if (!dt) return '';
    return dt.toLocaleDateString('en-SG', opts || { weekday: 'short', day: 'numeric', month: 'short' });
  }

  /** Pickup options for an ICT start date; each says if it's still bookable today. */
  function pickupOptions(startIso, todayIso, cfg) {
    return cfg.pricing
      .slice()
      .sort((a, b) => b.daysBefore - a.daysBefore)
      .map((tier) => {
        const date = addDays(startIso, -tier.daysBefore);
        const lead = date ? daysBetween(todayIso, date) : NaN;
        return {
          daysBefore: tier.daysBefore,
          price: tier.price,
          date,
          available: Number.isFinite(lead) && lead >= cfg.minLeadDays
        };
      });
  }

  /** Validate ICT dates. Returns an error string, or '' if fine. */
  function validateIct(startIso, endIso, todayIso, cfg) {
    if (!parseDate(startIso)) return 'Pick your ICT start date.';
    if (!parseDate(endIso)) return 'Pick your ICT end date.';
    if (daysBetween(startIso, endIso) < 1) return 'ICT end date must be after the start date.';
    if (daysBetween(startIso, endIso) > 60) return 'That ICT looks longer than 60 days. Check the dates.';
    const opts = pickupOptions(startIso, todayIso, cfg);
    if (!opts.some((o) => o.available)) return 'Too late to book pickup for this ICT, sorry.';
    return '';
  }

  /** Full schedule for a booking. */
  function schedule(startIso, endIso, daysBefore, cfg) {
    const campCollect = addDays(endIso, -cfg.campCollectDaysBeforeEnd);
    return {
      homePickup: addDays(startIso, -daysBefore),
      campDrop: startIso,
      campCollect,
      homeReturn: campCollect
    };
  }

  function priceFor(daysBefore, cfg) {
    const t = cfg.pricing.find((p) => p.daysBefore === daysBefore);
    return t ? t.price : null;
  }

  /** Status of a booking on a given day, from its schedule. Step index 0..4. */
  const STEPS = ['Booked', 'Collected from home', 'Dropped at camp', 'Collected from camp', 'Back at your door'];
  function statusOn(sched, todayIso) {
    let step = 0;
    if (daysBetween(sched.homePickup, todayIso) >= 0) step = 1;
    if (daysBetween(sched.campDrop, todayIso) >= 0) step = 2;
    if (daysBetween(sched.campCollect, todayIso) >= 0) step = 3; // collected + on the way home today
    if (daysBetween(sched.homeReturn, todayIso) >= 1) step = 4;  // delivered by end of that day
    return step;
  }

  function bookingId(startIso, seq) {
    const dt = parseDate(startIso);
    const yy = String(dt.getFullYear()).slice(2);
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    return `KBX-${yy}${mm}-${String(seq).padStart(4, '0')}`;
  }

  function validPostal(s) { return /^\d{6}$/.test(String(s || '').trim()); }
  function validMobile(s) { return /^[89]\d{7}$/.test(String(s || '').replace(/\s+/g, '')); }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); }

  /* ---------- order statuses (set by the owner in the admin dashboard) ---------- */
  const STATUS = [
    { key: 'pending_payment', label: 'Awaiting payment', step: 0, action: 'Mark paid' },
    { key: 'paid', label: 'Paid', step: 0, action: 'Mark collected from home' },
    { key: 'collected', label: 'Collected from home', step: 1, action: 'Mark dropped at camp' },
    { key: 'at_camp', label: 'Dropped at camp', step: 2, action: 'Mark collected from camp' },
    { key: 'camp_collected', label: 'Collected from camp', step: 3, action: 'Mark back home' },
    { key: 'returned', label: 'Back home', step: 4, action: '' },
    { key: 'cancelled', label: 'Cancelled', step: -1, action: '' }
  ];
  const FLOW = ['pending_payment', 'paid', 'collected', 'at_camp', 'camp_collected', 'returned'];
  function statusInfo(key) { return STATUS.find((s) => s.key === key) || STATUS[0]; }
  function nextStatus(key) { const i = FLOW.indexOf(key); return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null; }
  function isStatus(key) { return STATUS.some((s) => s.key === key); }

  /**
   * Check a booking request and build the order record.
   * Used by the demo store AND the Google Apps Script backend, so prices are never trusted from the phone.
   * Returns { order } or { error }.
   */
  function buildOrder(input, todayIso, cfg) {
    input = input || {};
    const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const o = {
      name: s(input.name, 80), rank: s(input.rank, 20), unit: s(input.unit, 60),
      mobile: s(input.mobile, 20).replace(/\s+/g, ''), email: s(input.email, 120),
      postal: s(input.postal, 6), unitNo: s(input.unitNo, 20), address: s(input.address, 200),
      notes: s(input.notes, 200), camp: s(input.camp, 80),
      ictStart: s(input.ictStart, 10), ictEnd: s(input.ictEnd, 10), daysBefore: Number(input.daysBefore)
    };
    if (!o.name || !o.rank || !o.unit) return { error: 'Name, rank and unit are required.' };
    if (!validMobile(o.mobile)) return { error: 'Invalid mobile number.' };
    if (!validEmail(o.email)) return { error: 'Invalid email.' };
    if (!validPostal(o.postal) || !o.address) return { error: 'Invalid address.' };
    if (cfg.camps.indexOf(o.camp) < 0) return { error: 'Unknown camp.' };
    const ictErr = validateIct(o.ictStart, o.ictEnd, todayIso, cfg);
    if (ictErr) return { error: ictErr };
    const opt = pickupOptions(o.ictStart, todayIso, cfg).find((x) => x.daysBefore === o.daysBefore);
    if (!opt || !opt.available) return { error: 'That pickup option is no longer available. Pick another.' };
    const sch = schedule(o.ictStart, o.ictEnd, o.daysBefore, cfg);
    return {
      order: Object.assign(o, {
        price: opt.price, status: 'pending_payment',
        homePickup: sch.homePickup, campDrop: sch.campDrop, campCollect: sch.campCollect, homeReturn: sch.homeReturn
      })
    };
  }

  const api = { parseDate, toISO, addDays, daysBetween, fmt, pickupOptions, validateIct, schedule, priceFor, statusOn, STEPS, bookingId, validPostal, validMobile, validEmail, STATUS, FLOW, statusInfo, nextStatus, isStatus, buildOrder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KBX = api;
})(typeof window !== 'undefined' ? window : globalThis);
