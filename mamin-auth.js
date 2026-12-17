// ============================================================
// MAMIN ACCOUNTS — one login for Mamin, M&M Air and M&M Lounge
// To add a member: copy one of the lines below and fill in their name and password.
// role can be 'owner' or 'member'.
// NOTE: this file is public on GitHub, so anyone who looks can see these passwords.
// ============================================================
var ACCOUNTS = [
  { name: 'Mac M.',           password: 'Iammac5820',   role: 'owner'  },
  { name: 'Minnie M.',        password: 'rocks',        role: 'owner'  },
  // Add members below:
  { name: 'Jorie Mellors',    password: 'Boogerbooger', role: 'member' },
  { name: 'Nicholas Mellors', password: '987654321',    role: 'member' },
];

// ============================================================
// Admin switches (set at mamin-co.github.io/admin, stored by the Mamin Worker)
// ============================================================
var MAMIN_API = 'https://mamin-wallet.macmellors.workers.dev';

var MaminSettings = (function () {
  var KEY = 'mamin_settings', OFF = 'mamin_clock_offset';
  var DEFAULTS = { passesPaused: false, walletPaused: false, loginsPaused: false,
                   airClosed: false, loungeClosed: false, announcement: '', logoutAt: 0, updatedAt: 0 };
  function get() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) return Object.assign({}, DEFAULTS, s); } catch (e) {}
    return Object.assign({}, DEFAULTS);
  }
  function serverNow() {
    var off = 0; try { off = +localStorage.getItem(OFF) || 0; } catch (e) {}
    return Date.now() + off;
  }
  // Ask the Worker for the latest switches. If anything changed, reload so the page uses them.
  function refresh() {
    if (!window.fetch) return;
    fetch(MAMIN_API + '/settings', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
      if (!s) return;
      try { if (s.now) localStorage.setItem(OFF, String(s.now - Date.now())); } catch (e) {}
      delete s.now;
      var before = JSON.stringify(get());
      var after = JSON.stringify(Object.assign({}, DEFAULTS, s));
      if (before !== after) {
        try { localStorage.setItem(KEY, after); } catch (e) {}
        location.reload();
      }
    }).catch(function () {});
  }
  return { get: get, refresh: refresh, serverNow: serverNow };
})();

// ============================================================
// Shared sign-in. All three sites live on mamin-co.github.io,
// so they share this browser storage: sign in once, signed in everywhere.
// ============================================================
var MaminAuth = (function () {
  var KEY = 'mamin_user';
  var api = { lastError: '' };

  api.user = function () {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var u = JSON.parse(raw), st = MaminSettings.get();
      // Signed out by the admin (sign-ins paused, or "sign everyone out")
      if (st.loginsPaused || (st.logoutAt && !(u.at >= st.logoutAt))) { api.logout(); return null; }
      // Make sure the account still exists (in case it was removed or renamed)
      var acct = ACCOUNTS.find(function (a) { return a.name === u.name; });
      if (!acct) { localStorage.removeItem(KEY); return null; }
      return { name: acct.name, role: acct.role };
    } catch (e) { return null; }
  };

  api.login = function (name, password) {
    api.lastError = '';
    if (MaminSettings.get().loginsPaused) { api.lastError = 'paused'; return null; }
    name = String(name || '').trim().toLowerCase();
    password = String(password || '').trim();
    var acct = ACCOUNTS.find(function (a) {
      return a.name.toLowerCase() === name && a.password === password;
    });
    if (!acct) { api.lastError = 'wrong'; return null; }
    try { localStorage.setItem(KEY, JSON.stringify({ name: acct.name, role: acct.role, at: MaminSettings.serverNow() })); } catch (e) {}
    return { name: acct.name, role: acct.role };
  };

  api.errorText = function () {
    return api.lastError === 'paused' ? 'Sign-ins are paused right now. Try again later!' : 'Wrong name or password. Try again!';
  };

  api.logout = function () {
    try {
      localStorage.removeItem(KEY);
      sessionStorage.removeItem('mmlounge_user');
      sessionStorage.removeItem('mmlounge_role');
    } catch (e) {}
  };

  api.firstName = function (u) {
    u = u || api.user();
    return u ? u.name.split(' ')[0] : '';
  };

  return api;
})();

// ============================================================
// Announcement banner + "closed" screens, on every Mamin page
// ============================================================
(function () {
  var st = MaminSettings.get(), path = location.pathname;
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var isAdminPage = /^\/admin(\/|$)/.test(path);
  var isSlides = /\/slides(\/|$)/.test(path);   // the projector slideshow shows the announcement as its own slide
  var closed = (st.airClosed && /^\/air(\/|$)/.test(path)) ? 'M&amp;M Air'
             : (st.loungeClosed && /^\/lounge(\/|$)/.test(path)) ? 'M&amp;M Lounge' : '';

  function run() {
    if (isAdminPage) return;
    if (closed) {
      var c = document.createElement('div');
      c.id = 'mamin-closed';
      c.setAttribute('style', 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:24px;' +
        'background:linear-gradient(160deg,#DCEBFB,#F3E3F0 45%,#FFE1EF);font-family:Trebuchet MS,Segoe UI,Verdana,sans-serif;color:#1A1A2E;text-align:center');
      c.innerHTML = '<div style="background:#fff;border-radius:18px;padding:34px 28px;max-width:380px;box-shadow:0 10px 30px rgba(18,62,120,.2)">' +
        '<div style="font-size:2.6rem">&#128679;</div><h1 style="margin:8px 0 6px;font-size:1.5rem">' + closed + ' is closed</h1>' +
        '<p style="margin:0 0 20px;opacity:.75">We&rsquo;re taking a little break. Check back soon!</p>' +
        '<a href="/" style="display:inline-block;background:#1E5AA8;color:#fff;text-decoration:none;font-weight:800;padding:12px 22px;border-radius:10px">Go to Mamin</a></div>';
      document.body.appendChild(c);
      document.body.style.overflow = 'hidden';
    }
    if (st.announcement && !isSlides) {
      var b = document.createElement('div');
      b.id = 'mamin-announcement';
      b.setAttribute('style', 'background:linear-gradient(90deg,#1E5AA8,#FF5FA2);color:#fff;text-align:center;padding:9px 16px;' +
        'font:700 14px/1.4 Trebuchet MS,Segoe UI,Verdana,sans-serif;position:relative;z-index:50');
      b.textContent = st.announcement;
      document.body.insertBefore(b, document.body.firstChild);
    }
  }
  if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
  MaminSettings.refresh();
})();
