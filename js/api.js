/* Kitbag Express · data layer.
   LIVE mode: talks to the Google Apps Script backend (config.apiUrl).
   DEMO mode: keeps orders in this browser, so the customer app and admin page can be tested on one device. */
(function (root) {
  const CFG = root.KBX_CONFIG;
  const L = root.KBX;
  const LIVE = !!CFG.apiUrl;
  const DEMO_KEY = 'kbx.orders.v1';

  const sgToday = () => L.toISO(new Date());
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- live ---------- */
  async function call(action, payload) {
    let res;
    try {
      // text/plain body = no CORS preflight, which Apps Script can't answer
      res = await fetch(CFG.apiUrl, { method: 'POST', body: JSON.stringify(Object.assign({ action }, payload || {})) });
    } catch (e) {
      throw new Error('Can\'t reach the server. Check your connection and try again.');
    }
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('Server sent a bad reply. Try again.'); }
    if (!j.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  }

  /* ---------- demo ---------- */
  function demoLoad() {
    try { return Object.assign({ seq: 0, orders: [] }, JSON.parse(localStorage.getItem(DEMO_KEY) || '{}')); }
    catch (e) { return { seq: 0, orders: [] }; }
  }
  let memory = null; // fallback when storage is blocked
  function demoGet() { return memory || demoLoad(); }
  function demoSave(db) { memory = db; try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch (e) { /* keep in memory */ } }
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 150));

  const API = {
    live: LIVE,

    async createBooking(input) {
      if (LIVE) return (await call('create', { booking: input })).order;
      const r = L.buildOrder(input, sgToday(), CFG);
      if (r.error) throw new Error(r.error);
      const db = demoGet();
      db.seq += 1;
      const now = new Date().toISOString();
      const order = Object.assign(r.order, { id: L.bookingId(r.order.ictStart, db.seq), createdAt: now, updatedAt: now, paidAt: '', log: [now + ' created'] });
      db.orders.unshift(order);
      demoSave(db);
      return wait(clone(order));
    },

    async getBooking(id, mobile) {
      if (LIVE) return (await call('track', { id, mobile })).order;
      const o = demoGet().orders.find((x) => x.id === id && x.mobile === String(mobile).replace(/\s+/g, ''));
      if (!o) throw new Error('Booking not found.');
      return wait(clone(o));
    },

    async adminList(key) {
      if (LIVE) return (await call('list', { key })).orders;
      return wait(clone(demoGet().orders));
    },

    async adminSetStatus(key, id, status) {
      if (!L.isStatus(status)) throw new Error('Unknown status.');
      if (LIVE) return (await call('setStatus', { key, id, status })).order;
      const db = demoGet();
      const o = db.orders.find((x) => x.id === id);
      if (!o) throw new Error('Order not found.');
      const now = new Date().toISOString();
      o.status = status;
      o.updatedAt = now;
      if (status === 'paid' && !o.paidAt) o.paidAt = now;
      o.log = (o.log || []).concat(now + ' ' + status);
      demoSave(db);
      return wait(clone(o));
    },

    async adminCheckKey(key) {
      if (LIVE) { await call('list', { key, limit: 1 }); return true; }
      return true;
    }
  };

  root.KBX_API = API;
})(window);
