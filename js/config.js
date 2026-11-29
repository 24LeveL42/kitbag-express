/* Kitbag Express · business settings. Edit these, no code changes needed.
   This same file is also pasted into Google Apps Script as config.gs, so prices stay in sync. */
(typeof window !== 'undefined' ? window : globalThis).KBX_CONFIG = {
  // Google Apps Script web app URL (ends in /exec). Leave '' for DEMO mode:
  // orders then stay on this device and the admin page reads them from here.
  apiUrl: '',

  // Where customers send PayNow. Fill in one of these.
  paynow: { uen: '', mobile: '', name: 'Kitbag Express' },

  brand: 'Kitbag Express',
  tagline: 'We collect. We store. We return.',
  motto: 'Your kit, our mission.',

  // Home pickup price by how many days before ICT Day 1 we collect.
  // Price covers both trips: home → camp, and camp → home.
  pricing: [
    { daysBefore: 3, price: 39 },
    { daysBefore: 2, price: 42 },
    { daysBefore: 1, price: 47 }
  ],

  // We collect the bag from camp this many days before ICT ends,
  // and return it to the doorstep the same day.
  campCollectDaysBeforeEnd: 1,

  // Earliest pickup is this many days from today (ops lead time).
  minLeadDays: 1,

  maxBagKg: 30,

  // TODO: replace with the camps you actually serve.
  camps: [
    'Camp A (edit in js/config.js)',
    'Camp B (edit in js/config.js)',
    'Camp C (edit in js/config.js)'
  ],

  // Shown on the Pay screen. Fill in your real policy.
  reschedulePolicy: 'ICT date changed? Reschedule free up to [X] days before pickup.',

  whatsappNumber: '' // e.g. '6591234567'. Leave blank to hide the button.
};
