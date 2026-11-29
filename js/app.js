/* Kitbag Express · app shell, screens and routing (vanilla JS, no build step) */
(function () {
  const CFG = window.KBX_CONFIG;
  const L = window.KBX;
  const API = window.KBX_API;
  const app = document.getElementById('app');

  /* ---------- helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Number(n).toFixed(2);
  const basePrice = () => Math.min(...CFG.pricing.map((p) => p.price));
  const today = () => {
    const q = new URLSearchParams(location.search).get('today'); // ?today=2027-01-05 to demo
    return L.parseDate(q) ? q : L.toISO(new Date());
  };
  const go = (path) => { location.hash = '#' + (path ? path.replace('/', '-') : 'home'); };

  const ICON = {
    back: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    user: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
    home: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></svg>',
    bag: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pin: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    tick: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>'
  };

  /* ---------- storage (localStorage for now; swap for a backend later) ---------- */
  const KEY = 'kbx.v2';
  function load() {
    try { return Object.assign({ profile: {}, draft: {}, bookings: [], seq: 0 }, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return { profile: {}, draft: {}, bookings: [], seq: 0 }; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: keep in memory */ } }
  let S = load();
  const set = (patch) => { S = Object.assign({}, S, patch); save(S); };

  /* ---------- shared bits ---------- */
  const topbar = (back, label, dark) => `
    <div class="topbar${dark ? ' dark' : ''}">
      <a class="iconbtn" href="#${back ? back.replace('/', '-') : 'home'}" aria-label="Back">${ICON.back}</a>
      <div class="label">${esc(label)}</div>
    </div>`;
  const progress = (n) => `<div class="progress" aria-hidden="true">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}"></span>`).join('')}</div>`;
  const field = (id, label, value, attrs) => `
    <div class="field" data-f="${id}">
      <label for="${id}">${label}</label>
      <input id="${id}" name="${id}" value="${esc(value)}" ${attrs || ''}>
    </div>`;
  function showErrors(form, errs) {
    form.querySelectorAll('.field').forEach((f) => f.classList.remove('err'));
    form.querySelectorAll('.errmsg[data-auto]').forEach((e) => e.remove());
    Object.entries(errs).forEach(([k, msg]) => {
      const f = form.querySelector(`[data-f="${k}"]`);
      if (!f) return;
      f.classList.add('err');
      f.insertAdjacentHTML('beforeend', `<div class="errmsg" data-auto>${esc(msg)}</div>`);
    });
    const first = form.querySelector('.err input, .err select');
    if (first) first.focus();
  }

  /* ---------- screens ---------- */
  function Home() {
    const has = S.bookings.length > 0 || API.live;
    return `
    <section class="screen">
      <div class="hero">
        <img class="lockup" src="assets/logo-lockup.jpg" alt="Kitbag Express — We collect. We store. We return.">
        <h1>Your kit goes to camp. You don't carry it.</h1>
        <p>We collect your ICT kit bag from your doorstep, store it, and have it waiting at camp on Day 1. When ICT ends, it comes home.</p>
      </div>
      <div class="pad">
        <div class="card">
          <div class="row" style="align-items:center">
            <div>
              <div class="eyebrow">ICT pack</div>
              <div style="font-size:15px;margin-top:4px">2 trips · home → camp · camp → home</div>
            </div>
            <div style="text-align:right"><div class="eyebrow" style="font-size:11px">from</div><div class="price-big">$${basePrice()}</div></div>
          </div>
        </div>
        <div class="features">
          <div class="feature">${ICON.home}Pickup ${Math.max(...CFG.pricing.map((p) => p.daysBefore))} days before</div>
          <div class="feature">${ICON.bag}Up to ${CFG.maxBagKg} kg bag</div>
          <div class="feature">${ICON.pin}Waiting at camp Day 1</div>
        </div>
        <div class="grow"></div>
        <a class="btn" href="#register">Book my ICT pickup</a>
        ${has ? '<a class="btn ghost" href="#track">My bookings / find a booking</a>' : ''}
        <div class="notice">${esc(CFG.motto)}</div>
        ${API.live ? '' : '<a class="notice" href="admin.html" style="display:block">Owner dashboard (demo)</a>'}
      </div>
    </section>`;
  }

  function Register() {
    const p = S.profile;
    return `
    <section class="screen">
      ${topbar('', 'Step 1 of 3')}
      <div class="pad">
        ${progress(1)}
        <div><h2 class="title">Your details</h2><p class="sub">For your bag tag, and where we pick up and return your bag.</p></div>
        <form id="f" novalidate>
          ${field('name', 'Full name (as on your tag)', p.name, 'autocomplete="name" required')}
          <div class="grid2">
            ${field('rank', 'Rank', p.rank, 'placeholder="e.g. 3SG" required')}
            ${field('unit', 'Unit / Coy', p.unit, 'placeholder="e.g. Alpha Coy" required')}
          </div>
          ${field('mobile', 'Mobile', p.mobile, 'type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="9123 4567" required')}
          ${field('email', 'Email', p.email, 'type="email" autocomplete="email" placeholder="you@email.com" required')}
          <div class="grid3">
            ${field('postal', 'Postal code', p.postal, 'inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="520123" required')}
            <div class="span2">${field('unitNo', 'Unit no.', p.unitNo, 'placeholder="#08-123 (or landed)"')}</div>
          </div>
          <div class="field" data-f="address">
            <label for="address">Address</label>
            <input id="address" name="address" value="${esc(p.address)}" autocomplete="street-address" placeholder="Fills in from postal code" required>
            <div class="hint" id="addrHint"></div>
          </div>
          ${field('notes', 'Pickup notes (optional)', p.notes, 'placeholder="e.g. leave with parents, call on arrival"')}
          <button class="btn" type="submit">Continue</button>
        </form>
      </div>
    </section>`;
  }
  Register.mount = function () {
    const f = document.getElementById('f');
    const postal = f.postal, addr = f.address, hint = document.getElementById('addrHint');
    let lastLookup = '';
    postal.addEventListener('input', async () => {
      const v = postal.value.trim();
      if (!L.validPostal(v) || v === lastLookup) return;
      lastLookup = v;
      hint.textContent = 'Looking up address…';
      try {
        const r = await fetch(`https://www.onemap.gov.sg/api/common/elastic/search?searchVal=${v}&returnGeom=N&getAddrDetails=Y&pageNum=1`);
        const j = await r.json();
        const hit = (j.results || [])[0];
        if (hit && hit.ADDRESS) { addr.value = hit.ADDRESS; hint.textContent = 'Address found. Edit it if needed.'; }
        else hint.textContent = 'No match. Type your address.';
      } catch (e) { hint.textContent = 'Couldn\'t look up the address. Type it in.'; }
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f).entries());
      Object.keys(d).forEach((k) => { d[k] = d[k].trim(); });
      const errs = {};
      if (!d.name) errs.name = 'Enter your name.';
      if (!d.rank) errs.rank = 'Enter your rank.';
      if (!d.unit) errs.unit = 'Enter your unit.';
      if (!L.validMobile(d.mobile)) errs.mobile = 'Enter an 8-digit SG mobile starting with 8 or 9.';
      if (!L.validEmail(d.email)) errs.email = 'Enter a valid email.';
      if (!L.validPostal(d.postal)) errs.postal = '6 digits.';
      if (!d.address) errs.address = 'Enter your address.';
      if (Object.keys(errs).length) return showErrors(f, errs);
      set({ profile: d });
      go('book');
    });
  };

  function Book() {
    if (!S.profile.name) { go('register'); return ''; }
    const d = S.draft;
    return `
    <section class="screen">
      ${topbar('register', 'Step 2 of 3')}
      <div class="pad">
        ${progress(2)}
        <h2 class="title">Your ICT</h2>
        <form id="f" novalidate>
          <div class="grid2">
            <div class="field" data-f="start"><label for="start">ICT starts</label><input id="start" name="start" type="date" min="${today()}" value="${esc(d.start)}" required></div>
            <div class="field" data-f="end"><label for="end">ICT ends</label><input id="end" name="end" type="date" min="${today()}" value="${esc(d.end)}" required></div>
          </div>
          <div class="field" data-f="camp">
            <label for="camp">Reporting camp</label>
            <select id="camp" name="camp" required>
              <option value="">Select your camp</option>
              ${CFG.camps.map((c) => `<option ${c === d.camp ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="field" data-f="pickup">
            <div class="legend" id="pickLbl">Home pickup</div>
            <div id="opts"></div>
            <div class="hint">Booking last minute? Later pickup costs a little more.</div>
          </div>
          <div id="sched"></div>
          <div class="field" data-f="agree">
            <label class="check" for="agree">
              <input id="agree" name="agree" type="checkbox" ${d.agree ? 'checked' : ''}>
              <span>My bag is one duffel, ${CFG.maxBagKg} kg max, with no weapons, ammo or controlled items.</span>
            </label>
          </div>
          <button class="btn" type="submit" id="go">Continue</button>
        </form>
      </div>
    </section>`;
  }
  Book.mount = function () {
    const f = document.getElementById('f');
    if (!f) return;
    const optsEl = document.getElementById('opts'), schedEl = document.getElementById('sched'), goBtn = document.getElementById('go');

    function paint() {
      const d = S.draft;
      if (!d.start) {
        optsEl.innerHTML = '<div class="hint">Pick your ICT start date to see pickup options.</div>';
        schedEl.innerHTML = '';
        goBtn.textContent = 'Continue';
        return;
      }
      const opts = L.pickupOptions(d.start, today(), CFG);
      if (!opts.some((o) => o.available && o.daysBefore === d.daysBefore)) {
        const first = opts.find((o) => o.available);
        d.daysBefore = first ? first.daysBefore : null;
        set({ draft: d });
      }
      optsEl.innerHTML = `<div class="opts" role="group" aria-labelledby="pickLbl">${opts.map((o) => `
        <button type="button" class="opt" data-days="${o.daysBefore}" aria-pressed="${o.daysBefore === d.daysBefore}" ${o.available ? '' : 'disabled'}>
          <span class="t">${o.daysBefore} day${o.daysBefore > 1 ? 's' : ''} before</span>
          <span class="p">$${o.price}</span>
          <span class="d">${o.available ? esc(L.fmt(o.date)) : 'Too late'}</span>
        </button>`).join('')}</div>`;
      if (d.daysBefore && d.end && L.daysBetween(d.start, d.end) >= 1) {
        const s = L.schedule(d.start, d.end, d.daysBefore, CFG);
        schedEl.innerHTML = `
          <div class="card dark">
            <div class="eyebrow">Your schedule</div>
            <div class="row"><span>Pickup from home</span><b>${esc(L.fmt(s.homePickup))}</b></div>
            <div class="row"><span>At camp, Day 1</span><b>${esc(L.fmt(s.campDrop))}</b></div>
            <div class="row"><span>Collected from camp</span><b>${esc(L.fmt(s.campCollect))}</b></div>
            <div class="row"><span>Back at your door</span><b style="color:var(--olive-light)">${esc(L.fmt(s.homeReturn))}</b></div>
          </div>`;
      } else schedEl.innerHTML = '';
      const price = d.daysBefore ? L.priceFor(d.daysBefore, CFG) : null;
      goBtn.textContent = price ? `Continue · $${price}` : 'Continue';
    }

    f.addEventListener('change', (e) => {
      const d = S.draft;
      if (e.target.name === 'start') { d.start = e.target.value; f.end.min = d.start ? L.addDays(d.start, 1) : today(); }
      if (e.target.name === 'end') d.end = e.target.value;
      if (e.target.name === 'camp') d.camp = e.target.value;
      if (e.target.name === 'agree') d.agree = e.target.checked;
      set({ draft: d });
      if (e.target.name === 'start' || e.target.name === 'end') paint();
    });
    optsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.opt');
      if (!b || b.disabled) return;
      set({ draft: Object.assign(S.draft, { daysBefore: Number(b.dataset.days) }) });
      paint();
      const again = optsEl.querySelector(`[data-days="${b.dataset.days}"]`);
      if (again) again.focus();
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = S.draft, errs = {};
      const ictErr = L.validateIct(d.start, d.end, today(), CFG);
      if (ictErr) { if (!L.parseDate(d.start)) errs.start = ictErr; else errs.end = ictErr; }
      if (!d.camp) errs.camp = 'Choose your camp.';
      if (!ictErr && !d.daysBefore) errs.pickup = 'Choose a pickup option.';
      if (!d.agree) errs.agree = 'Please confirm your bag meets the rules.';
      if (Object.keys(errs).length) return showErrors(f, errs);
      go('pay');
    });
    paint();
  };

  function Pay() {
    const d = S.draft;
    if (!S.profile.name) { go('register'); return ''; }
    if (!d.start || !d.end || !d.daysBefore || !d.camp || !d.agree) { go('book'); return ''; }
    const price = L.priceFor(d.daysBefore, CFG), base = basePrice(), late = price - base;
    const s = L.schedule(d.start, d.end, d.daysBefore, CFG);
    return `
    <section class="screen">
      ${topbar('book', 'Step 3 of 3')}
      <div class="pad">
        ${progress(3)}
        <h2 class="title">Confirm booking</h2>
        <div class="card">
          <div class="row"><b style="font-size:16px;font-weight:700">ICT pack · 2 trips</b><b>${money(base)}</b></div>
          ${late > 0 ? `<div class="row"><span>Late pickup · ${d.daysBefore} day${d.daysBefore > 1 ? 's' : ''} before</span><b>+ ${money(late)}</b></div>` : ''}
          <div class="divider"></div>
          <div class="row"><span>Trip 1 · Home → camp</span><span>${esc(L.fmt(s.homePickup))} → ${esc(L.fmt(s.campDrop))}</span></div>
          <div class="row"><span>Trip 2 · Camp → home</span><span>${esc(L.fmt(s.campCollect))}</span></div>
          <div class="row"><span>Storage between trips</span><span>Included</span></div>
          <div class="row"><span>Camp</span><span>${esc(d.camp)}</span></div>
          <div class="divider"></div>
          <div class="row"><b style="font-size:16px;font-weight:700">Total</b><span class="price-big" style="font-size:26px">${money(price)}</span></div>
        </div>
        <div class="card" style="background:var(--paper)">
          <div class="eyebrow">How payment works</div>
          <div style="font-size:14px;line-height:1.5">1. Tap <b>Place booking</b> to get your booking ID.<br>2. PayNow ${money(price)} with the booking ID as the reference.<br>3. We confirm by email once payment is in.</div>
        </div>
        <p class="sub" style="font-size:13px">${esc(CFG.reschedulePolicy)}</p>
        <div class="grow"></div>
        <div id="payErr" class="errmsg" role="alert"></div>
        <button class="btn" type="button" id="place">Place booking · ${money(price)}</button>
        ${API.live ? '' : '<div class="notice">Demo mode: booking is saved on this device only.</div>'}
      </div>
    </section>`;
  }
  Pay.mount = function () {
    const btn = document.getElementById('place');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const d = S.draft, p = S.profile;
      btn.disabled = true;
      btn.textContent = 'Placing booking…';
      document.getElementById('payErr').textContent = '';
      try {
        const order = await API.createBooking({
          name: p.name, rank: p.rank, unit: p.unit, mobile: p.mobile, email: p.email,
          postal: p.postal, unitNo: p.unitNo, address: p.address, notes: p.notes,
          camp: d.camp, ictStart: d.start, ictEnd: d.end, daysBefore: d.daysBefore
        });
        const refs = [{ id: order.id, mobile: order.mobile }].concat(S.bookings.filter((x) => x.id !== order.id));
        set({ bookings: refs, draft: {} });
        go('track/' + order.id);
      } catch (err) {
        document.getElementById('payErr').textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Try again';
      }
    });
  };

  /* ---------- screens that load from the server ---------- */
  const loading = (back, label) => `<section class="screen">${topbar(back, label)}<div class="pad"><div class="empty" id="ld">Loading…</div></div></section>`;
  const failed = (msg) => `<div class="empty">${esc(msg)}</div><a class="btn ghost" href="#track">Back to my bookings</a>`;
  function refFor(id) { return S.bookings.find((x) => x.id === id); }
  async function fetchOrder(id) {
    const r = refFor(id);
    if (!r) throw new Error('Booking not found on this phone. Use "Find a booking" with your mobile number.');
    return API.getBooking(r.id, r.mobile);
  }
  function payBox(o) {
    const pn = CFG.paynow;
    const to = pn.uen ? `UEN <b>${esc(pn.uen)}</b>` : pn.mobile ? `mobile <b>${esc(pn.mobile)}</b>` : '<b>[PayNow UEN coming]</b>';
    return `
      <div class="card" style="border:2px solid var(--olive)">
        <div class="eyebrow">Pay now to confirm</div>
        <div class="row"><span>Amount</span><b class="price-big" style="font-size:24px">${money(o.price)}</b></div>
        <div class="row"><span>PayNow to</span><span>${esc(pn.name)} · ${to}</span></div>
        <div class="row"><span>Reference</span><b>${esc(o.id)}</b></div>
        <button class="btn dark" type="button" data-copy="${esc(o.id)}" style="min-height:44px;font-size:15px">Copy reference</button>
        <div class="hint" style="font-size:12px;color:var(--muted)">Open your bank app → PayNow → enter the amount and paste the reference. We confirm by email.</div>
      </div>`;
  }

  function Track(id) {
    return id ? loading('track', 'Booking ' + id) : loading('', 'My bookings');
  }
  Track.mount = async function (rawId) {
    const id = rawId ? decodeURIComponent(rawId) : '';
    const scr = app.querySelector('.screen');
    if (!id) {
      const orders = await Promise.all(S.bookings.map((r) => API.getBooking(r.id, r.mobile).catch(() => null)));
      scr.innerHTML = `
        ${topbar('', 'My bookings')}
        <div class="pad">
          <h2 class="title">My bookings</h2>
          ${orders.some(Boolean) ? `<div class="blist">${orders.filter(Boolean).map((o) => `
            <a class="card bitem" href="#track-${esc(o.id)}">
              <div><div class="eyebrow">${esc(o.id)}</div><div style="font-weight:600;margin-top:4px">ICT ${esc(L.fmt(o.ictStart, { day: 'numeric', month: 'short' }))} – ${esc(L.fmt(o.ictEnd, { day: 'numeric', month: 'short', year: 'numeric' }))}</div><div class="sub" style="font-size:13px">${esc(L.statusInfo(o.status).label)}</div></div>
              ${ICON.back.replace('<svg', '<svg style="transform:rotate(180deg);width:20px;height:20px"')}
            </a>`).join('')}</div>` : '<div class="empty">No bookings on this phone yet.</div>'}
          <form id="find" class="card" novalidate>
            <div class="eyebrow">Find a booking</div>
            <div class="grid2">
              <div class="field" data-f="fid"><label for="fid">Booking ID</label><input id="fid" name="fid" placeholder="KBX-2701-0001" autocapitalize="characters"></div>
              <div class="field" data-f="fmob"><label for="fmob">Mobile</label><input id="fmob" name="fmob" type="tel" inputmode="numeric" placeholder="9123 4567"></div>
            </div>
            <button class="btn dark" type="submit" style="min-height:48px;font-size:15px">Find booking</button>
          </form>
          <div class="grow"></div>
          <a class="btn" href="#register">Book an ICT</a>
        </div>`;
      const f = document.getElementById('find');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fid = f.fid.value.trim().toUpperCase(), mob = f.fmob.value.replace(/\s+/g, '');
        try {
          const o = await API.getBooking(fid, mob);
          set({ bookings: [{ id: o.id, mobile: o.mobile }].concat(S.bookings.filter((x) => x.id !== o.id)) });
          go('track/' + o.id);
        } catch (err) { showErrors(f, { fid: err.message }); }
      });
      return;
    }
    let o;
    try { o = await fetchOrder(id); } catch (err) { scr.querySelector('.pad').innerHTML = failed(err.message); return; }
    const info = L.statusInfo(o.status);
    const step = info.step;
    const items = [
      ['Booked', o.status === 'pending_payment' ? 'Awaiting payment · ' + money(o.price) : 'Paid ' + money(o.price)],
      ['Collected from home', L.fmt(o.homePickup)],
      ['Dropped at camp', L.fmt(o.campDrop) + ' · before reporting time'],
      ['Collected from camp', L.fmt(o.campCollect)],
      ['Back at your door', L.fmt(o.homeReturn)]
    ];
    const headline = o.status === 'cancelled' ? 'This booking is cancelled.'
      : o.status === 'pending_payment' ? 'Almost done. PayNow to confirm your booking.'
      : ['Confirmed. We\'ll collect your bag on ' + L.fmt(o.homePickup) + '.', 'Your bag is safe with us. See you at camp.', 'Your bag is at camp. Good luck for ICT.', 'ICT done. Your bag is on the way home.', 'Your bag is home. See you next ICT.'][step];
    const wa = CFG.whatsappNumber ? `<a class="btn ghost" href="https://wa.me/${esc(CFG.whatsappNumber)}?text=${encodeURIComponent('Hi Kitbag Express, booking ' + o.id)}" target="_blank" rel="noopener">WhatsApp support</a>` : '';
    scr.innerHTML = `
      <div class="hero" style="padding-top:0">
        ${topbar('track', 'Booking ' + o.id, true).replace('class="topbar dark"', 'class="topbar dark" style="padding-left:0;padding-right:0"')}
        <div class="eyebrow">${esc(info.label)}</div>
        <h1 style="font-size:28px">${esc(headline)}</h1>
      </div>
      <div class="pad">
        ${o.status === 'pending_payment' ? payBox(o) : ''}
        ${o.status === 'cancelled' ? '' : `<ol class="timeline">${items.map(([t, sub], i) => {
          const pending = o.status === 'pending_payment';
          const done = !pending && i <= step;
          const now = !done && i === (pending ? 0 : step + 1);
          return `
          <li class="${done ? 'done' : now ? 'now' : ''}">
            <div class="rail"><div class="dot">${done ? ICON.tick : ''}</div>${i < items.length - 1 ? '<div class="line"></div>' : ''}</div>
            <div class="txt"><b>${esc(t)}</b><span>${esc(sub)}</span></div>
          </li>`; }).join('')}</ol>`}
        <div class="grow"></div>
        ${o.status === 'cancelled' ? '' : `<a class="btn dark" href="#tag-${esc(o.id)}">View my bag tag</a>`}
        ${wa}
      </div>`;
    scr.addEventListener('click', async (e) => {
      const c = e.target.closest('[data-copy]');
      if (!c) return;
      try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Copied ' + c.dataset.copy; }
      catch (err) { c.textContent = 'Reference: ' + c.dataset.copy; }
    });
  };

  function Tag(id) { return loading('track', 'Your bag tag'); }
  Tag.mount = async function (rawId) {
    const id = decodeURIComponent(rawId || '');
    const scr = app.querySelector('.screen');
    let o;
    try { o = await fetchOrder(id); } catch (err) { scr.querySelector('.pad').innerHTML = failed(err.message); return; }
    scr.innerHTML = `
      ${topbar('track/' + o.id, 'Your bag tag')}
      <div class="pad">
        <p class="sub no-print">This tag goes on your bag at pickup. Find your bag at the Kitbag Express drop point on Day 1.</p>
        <div class="tag">
          <div class="hole"><span></span></div>
          <div class="body">
            <div class="head"><img src="assets/logo-lockup.jpg" alt="Kitbag Express"><span class="id">${esc(o.id)}</span></div>
            <div><div class="k">Name</div><div class="name">${esc(o.rank)} ${esc(o.name)}</div></div>
            <div class="grid2">
              <div><div class="k">Unit / Coy</div><div class="v">${esc(o.unit)}</div></div>
              <div><div class="k">Camp</div><div class="v">${esc(o.camp)}</div></div>
              <div><div class="k">ICT</div><div class="v">${esc(L.fmt(o.ictStart, { day: 'numeric', month: 'short' }))} – ${esc(L.fmt(o.ictEnd, { day: 'numeric', month: 'short', year: 'numeric' }))}</div></div>
              <div><div class="k">Mobile</div><div class="v">${esc(o.mobile)}</div></div>
            </div>
            <div class="foot"><div class="qr">QR code<br>(coming)</div><div class="sub" style="font-size:13px">Driver scans at pickup and at camp drop-off. You get a notification each time.</div></div>
          </div>
        </div>
        <div class="grow"></div>
        <button class="btn dark no-print" type="button" onclick="window.print()">Print tag</button>
        <a class="btn ghost no-print" href="#home">Done</a>
      </div>`;
  };

  /* ---------- router ---------- */
  const routes = { '': Home, home: Home, register: Register, book: Book, pay: Pay, track: Track, tag: Tag };
  function render() {
    const raw = location.hash.replace(/^#\/?/, '');
    const cut = raw.search(/[-\/]/);
    const name = cut < 0 ? raw : raw.slice(0, cut);
    const arg = cut < 0 ? '' : raw.slice(cut + 1);
    const screen = routes[name] || Home;
    const html = screen(arg ? decodeURIComponent(arg) : undefined);
    if (html === '') return; // redirected
    app.innerHTML = html;
    if (screen.mount) screen.mount(arg);
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', render);
  render();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
