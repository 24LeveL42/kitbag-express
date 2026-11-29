/* Kitbag Express · owner dashboard */
(function () {
  const CFG = window.KBX_CONFIG;
  const L = window.KBX;
  const API = window.KBX_API;
  const root = document.getElementById('admin');
  const toastEl = document.getElementById('toast');

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Number(n || 0).toFixed(2);
  const day = (iso) => L.fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' });
  const todayISO = () => L.toISO(new Date());
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  const ICON = {
    refresh: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>',
    out: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>'
  };

  const st = {
    key: API.live ? ss.get('kbx.adminKey') : 'demo',
    orders: [],
    loading: false,
    tab: 'today',
    date: todayISO(),
    q: '',
    status: 'active',
    armed: null // order id whose Cancel was tapped once
  };

  let toastT;
  function toast(msg, err) {
    toastEl.textContent = msg;
    toastEl.className = 'show' + (err ? ' err' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.className = ''; }, 2600);
  }

  /* ---------- login ---------- */
  function Login(error) {
    root.innerHTML = `
      <div class="ahead"><div class="wrap"><img src="assets/logo-lockup.jpg" alt="Kitbag Express"></div></div>
      <form class="login" id="lf" novalidate>
        <h1 class="title" style="margin:0">Owner login</h1>
        <div class="field${error ? ' err' : ''}">
          <label for="key">Admin password</label>
          <input id="key" type="password" autocomplete="current-password" required>
          ${error ? `<div class="errmsg">${esc(error)}</div>` : ''}
        </div>
        <button class="btn" type="submit">Log in</button>
      </form>`;
    const f = document.getElementById('lf');
    f.key.focus();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = f.key.value.trim();
      if (!key) return Login('Enter your password.');
      f.querySelector('button').textContent = 'Checking…';
      try {
        await API.adminCheckKey(key);
        st.key = key;
        ss.set('kbx.adminKey', key);
        load();
      } catch (err) { Login(err.message); }
    });
  }

  /* ---------- data ---------- */
  async function load(quiet) {
    st.loading = true;
    if (!quiet) render();
    try {
      st.orders = await API.adminList(st.key);
    } catch (err) {
      if (/password/i.test(err.message)) { ss.del('kbx.adminKey'); st.key = null; return Login(err.message); }
      toast(err.message, true);
    }
    st.loading = false;
    render();
  }

  async function setStatus(id, status, btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    try {
      const o = await API.adminSetStatus(st.key, id, status);
      st.orders = st.orders.map((x) => (x.id === id ? Object.assign({}, x, o) : x));
      st.armed = null;
      toast(`${id} → ${L.statusInfo(status).label}`);
    } catch (err) { toast(err.message, true); }
    render();
  }

  /* ---------- views ---------- */
  const live = (o) => o.status !== 'cancelled';
  const ACTIVE = ['paid', 'collected', 'at_camp', 'camp_collected'];

  function stats() {
    const ok = st.orders.filter(live);
    const unpaid = ok.filter((o) => o.status === 'pending_payment');
    const active = ok.filter((o) => ACTIVE.includes(o.status));
    const revenue = ok.filter((o) => o.status !== 'pending_payment').reduce((a, o) => a + Number(o.price || 0), 0);
    return `
      <div class="stats">
        <div class="stat"><div class="n">${ok.length}</div><div class="l">Orders</div></div>
        <div class="stat${unpaid.length ? ' hot' : ''}"><div class="n">${unpaid.length}</div><div class="l">Awaiting payment</div></div>
        <div class="stat"><div class="n">${active.length}</div><div class="l">Bags in progress</div></div>
        <div class="stat"><div class="n">${money(revenue)}</div><div class="l">Paid revenue</div></div>
      </div>`;
  }

  function card(o) {
    const info = L.statusInfo(o.status);
    const next = L.nextStatus(o.status);
    const i = L.FLOW.indexOf(o.status);
    const prev = i > 0 ? L.FLOW[i - 1] : null;
    const wa = `https://wa.me/65${encodeURIComponent(o.mobile)}?text=${encodeURIComponent(`Hi ${o.rank} ${o.name}, this is Kitbag Express about booking ${o.id}.`)}`;
    const armed = st.armed === o.id;
    return `
      <article class="ord${o.status === 'pending_payment' ? ' unpaid' : ''}">
        <div class="top">
          <span class="id">${esc(o.id)}</span>
          <span class="pill ${esc(o.status)}">${esc(info.label)}</span>
          <span class="price">${money(o.price)}</span>
        </div>
        <div>
          <div class="nm">${esc(o.rank)} ${esc(o.name)}</div>
          <div class="sm">${esc(o.unit)}</div>
        </div>
        <div class="contact">
          <a href="tel:+65${esc(o.mobile)}">${esc(o.mobile)}</a>
          <a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>
          <span class="sm">${esc(o.email)}</span>
        </div>
        <div class="sm" style="color:var(--ink)">${esc(o.address)}${o.unitNo ? ' ' + esc(o.unitNo) : ''} · S${esc(o.postal)}</div>
        <dl>
          <div><dt>Camp</dt><dd>${esc(o.camp)}</dd></div>
          <div><dt>ICT</dt><dd>${esc(L.fmt(o.ictStart, { day: 'numeric', month: 'short' }))} – ${esc(L.fmt(o.ictEnd, { day: 'numeric', month: 'short' }))}</dd></div>
          <div><dt>Home pickup</dt><dd>${esc(day(o.homePickup))}</dd></div>
          <div><dt>Camp drop</dt><dd>${esc(day(o.campDrop))}</dd></div>
          <div><dt>Camp collect</dt><dd>${esc(day(o.campCollect))}</dd></div>
          <div><dt>Back home</dt><dd>${esc(day(o.homeReturn))}</dd></div>
        </dl>
        ${o.notes ? `<div class="notes">${esc(o.notes)}</div>` : ''}
        ${o.status === 'cancelled' ? '' : `
        <div class="acts">
          ${next ? `<button class="btn" type="button" data-act="set" data-id="${esc(o.id)}" data-status="${next}">${esc(info.action)}</button>` : ''}
          ${prev ? `<button class="btn back" type="button" data-act="set" data-id="${esc(o.id)}" data-status="${prev}" aria-label="Undo, back to ${esc(L.statusInfo(prev).label)}">Undo</button>` : ''}
          ${o.status !== 'returned' ? `<button class="btn line${armed ? ' armed' : ''}" type="button" data-act="cancel" data-id="${esc(o.id)}">${armed ? 'Tap again to cancel' : 'Cancel'}</button>` : ''}
        </div>`}
      </article>`;
  }

  const list = (arr, empty) => (arr.length ? `<div class="olist">${arr.map(card).join('')}</div>` : `<div class="none">${esc(empty)}</div>`);
  const section = (title, arr, empty) => `<div class="section"><h2>${esc(title)}</h2><span class="c">${arr.length}</span></div>${list(arr, empty)}`;

  function Today() {
    const d = st.date;
    const ok = st.orders.filter(live);
    const unpaid = ok.filter((o) => o.status === 'pending_payment');
    const pickups = ok.filter((o) => o.homePickup === d);
    const drops = ok.filter((o) => o.campDrop === d);
    const collects = ok.filter((o) => o.campCollect === d);
    return `
      <div class="tools">
        <div class="field narrow"><label for="d">Run sheet for</label><input id="d" type="date" value="${esc(d)}"></div>
        <button class="btn ghost" type="button" data-act="today" style="width:auto;padding:0 12px">Today</button>
      </div>
      ${unpaid.length ? section('Check PayNow', unpaid, '') : ''}
      ${section('Home pickups · ' + day(d), pickups, 'No pickups this day.')}
      ${section('Camp drops · ' + day(d), drops, 'No camp drops this day.')}
      ${section('Camp collections + returns · ' + day(d), collects, 'No camp collections this day.')}`;
  }

  function All() {
    const q = st.q.toLowerCase();
    const arr = st.orders.filter((o) => {
      if (st.status === 'active' && (o.status === 'returned' || o.status === 'cancelled')) return false;
      if (st.status !== 'active' && st.status !== 'all' && o.status !== st.status) return false;
      if (!q) return true;
      return [o.id, o.name, o.mobile, o.email, o.camp, o.unit, o.postal].join(' ').toLowerCase().includes(q);
    });
    return `
      <div class="tools">
        <div class="field"><label for="q">Search</label><input id="q" type="search" value="${esc(st.q)}" placeholder="Name, booking ID, mobile, camp"></div>
        <div class="field narrow"><label for="sf">Status</label>
          <select id="sf">
            <option value="active" ${st.status === 'active' ? 'selected' : ''}>Open orders</option>
            <option value="all" ${st.status === 'all' ? 'selected' : ''}>All</option>
            ${L.STATUS.map((s) => `<option value="${s.key}" ${st.status === s.key ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="alllist">${list(arr, st.orders.length ? 'No orders match.' : 'No orders yet. Book one in the customer app to test.')}</div>`;
  }

  function render() {
    if (!st.key) return Login();
    const unpaidN = st.orders.filter((o) => o.status === 'pending_payment').length;
    const openN = st.orders.filter((o) => !['returned', 'cancelled'].includes(o.status)).length;
    root.innerHTML = `
      <div class="ahead"><div class="wrap">
        <img src="assets/logo-lockup.jpg" alt="Kitbag Express">
        <span class="who">Owner dashboard</span>
        <span class="sp"></span>
        <button class="hbtn" type="button" data-act="refresh">${st.loading ? ICON.refresh.replace('<svg', '<svg class="spin"') : ICON.refresh} Refresh</button>
        ${API.live ? '' : '<a class="hbtn" href="index.html" style="text-decoration:none">Customer app</a>'}
        ${API.live ? `<button class="hbtn" type="button" data-act="logout">${ICON.out} Log out</button>` : ''}
      </div></div>
      ${API.live ? '' : '<div class="demo"><div class="wrap">Demo mode: showing orders made on this device. Add your Google Apps Script URL in js/config.js to receive real orders.</div></div>'}
      <div class="wrap" style="padding-bottom:40px">
        ${stats()}
        <div class="tabs" role="tablist">
          <button class="tab" role="tab" type="button" data-act="tab" data-tab="today" aria-selected="${st.tab === 'today'}">Run sheet${unpaidN ? `<span class="c">${unpaidN}</span>` : ''}</button>
          <button class="tab" role="tab" type="button" data-act="tab" data-tab="all" aria-selected="${st.tab === 'all'}">All orders<span class="c">${openN}</span></button>
        </div>
        <div role="tabpanel">${st.tab === 'today' ? Today() : All()}</div>
      </div>`;
  }

  /* ---------- events ---------- */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'refresh') return load(true);
    if (act === 'logout') { ss.del('kbx.adminKey'); st.key = null; st.orders = []; return Login(); }
    if (act === 'tab') { st.tab = b.dataset.tab; return render(); }
    if (act === 'today') { st.date = todayISO(); return render(); }
    if (act === 'set') return setStatus(b.dataset.id, b.dataset.status, b);
    if (act === 'cancel') {
      if (st.armed === b.dataset.id) return setStatus(b.dataset.id, 'cancelled', b);
      st.armed = b.dataset.id;
      render();
      const again = root.querySelector(`[data-act="cancel"][data-id="${CSS.escape(b.dataset.id)}"]`);
      if (again) again.focus();
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.id === 'd' && e.target.value) { st.date = e.target.value; render(); }
    if (e.target.id === 'sf') { st.status = e.target.value; render(); }
  });
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'q') return;
    st.q = e.target.value;
    // re-render only the list so the search box keeps focus
    const box = document.getElementById('alllist');
    const tmp = document.createElement('div');
    tmp.innerHTML = All();
    box.innerHTML = tmp.querySelector('#alllist').innerHTML;
  });

  // pick up new orders from other tabs in demo mode
  window.addEventListener('storage', (e) => { if (e.key === 'kbx.orders.v1') load(true); });
  // and poll every 60s in live mode
  if (API.live) setInterval(() => { if (st.key && !document.hidden) load(true); }, 60000);

  if (st.key) load(); else Login();
})();
