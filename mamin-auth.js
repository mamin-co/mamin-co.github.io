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
// Admin switches (set at mamin.is-cool.dev/admin, stored by the Mamin Worker)
// ============================================================
var MAMIN_API = 'https://mamin-wallet.macmellors.workers.dev';

var MaminSettings = (function () {
  var KEY = 'mamin_settings', OFF = 'mamin_clock_offset';
  var DEFAULTS = { passesPaused: false, walletPaused: false, loginsPaused: false,
                   airClosed: false, loungeClosed: false, announcement: '', christmasMode: false, logoutAt: 0, updatedAt: 0 };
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
// Shared sign-in. All three sites live on mamin.is-cool.dev,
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

// ============================================================
// Christmas mode (turned on in Mamin Admin): snow, lights, red & green
// ============================================================
(function () {
  if (!MaminSettings.get().christmasMode) return;
  if (/^\/admin(\/|$)/.test(location.pathname)) return;
  document.documentElement.classList.add('mamin-xmas');
  var css = ''
    // colours: Mamin & M&M Air go green and red, the Lounge goes red
    + 'html.mamin-xmas{--blue:#1f7a3a;--blue-dark:#0f4d24;--pink:#d6303f;--pink-light:#f6d3d6;'
    + '--mamin-blue:#1f7a3a;--mamin-blue-dark:#0f4d24;--mamin-pink:#d6303f;--mamin-pink-light:#f6d3d6;--accent:#b8323a;}'
    // falling snow
    + '#mamin-snow{position:fixed;inset:0;pointer-events:none;z-index:9000;overflow:hidden}'
    + '#mamin-snow i{position:absolute;top:-4vh;color:#fff;font-style:normal;text-shadow:0 0 3px rgba(120,140,170,.7);animation:mamin-fall linear infinite}'
    + '@keyframes mamin-fall{0%{transform:translate(0,0) rotate(0)}50%{transform:translate(3vw,55vh) rotate(180deg)}100%{transform:translate(-1vw,110vh) rotate(360deg)}}'
    // string of lights
    + '#mamin-lights{position:relative;height:30px;overflow:hidden;z-index:60;pointer-events:none;'
    + 'background:linear-gradient(#0f4d24,#0f4d24) 0 5px/100% 2px no-repeat}'
    + '#mamin-lights b{position:absolute;top:6px;width:9px;height:14px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;animation:mamin-twinkle 1.8s ease-in-out infinite}'
    + '#mamin-lights b::before{content:"";position:absolute;left:2px;top:-3px;width:5px;height:4px;border-radius:1px;background:#3b3b3b}'
    + '@keyframes mamin-twinkle{0%,100%{opacity:1;filter:brightness(1.15)}50%{opacity:.45;filter:brightness(.7)}}'
    + '@media (prefers-reduced-motion:reduce){#mamin-snow{display:none}#mamin-lights b{animation:none}}';
  var st = document.createElement('style'); st.id = 'mamin-xmas-style'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function decorate() {
    var colors = ['#e53935', '#43a047', '#fdd835', '#1e88e5', '#fb8c00'];
    var lights = document.createElement('div'); lights.id = 'mamin-lights';
    var n = Math.ceil(window.innerWidth / 38) + 2;
    for (var i = 0; i < n; i++) {
      var b = document.createElement('b'), c = colors[i % colors.length];
      b.style.left = (i * 38 + 10) + 'px'; b.style.background = c; b.style.boxShadow = '0 0 8px 2px ' + c;
      b.style.animationDelay = (-(i * 0.37) % 1.8) + 's';
      lights.appendChild(b);
    }
    document.body.insertBefore(lights, document.body.firstChild);
    var snow = document.createElement('div'); snow.id = 'mamin-snow';
    for (var k = 0; k < 36; k++) {
      var f = document.createElement('i'); f.textContent = k % 3 ? '\u2022' : '\u2744';
      f.style.left = (Math.random() * 100) + 'vw';
      f.style.fontSize = (k % 3 ? 6 + Math.random() * 8 : 10 + Math.random() * 10) + 'px';
      f.style.opacity = (0.5 + Math.random() * 0.5).toFixed(2);
      f.style.animationDuration = (9 + Math.random() * 12) + 's';
      f.style.animationDelay = (-Math.random() * 20) + 's';
      snow.appendChild(f);
    }
    document.body.appendChild(snow);
  }
  if (document.body) decorate(); else document.addEventListener('DOMContentLoaded', decorate);
})();

// ============================================================
// Little "Admin" link next to the copyright, only for Mac
// ============================================================
(function () {
  function addLink() {
    var u = MaminAuth.user();
    if (!u || u.name !== 'Mac M.') return;
    var f = document.querySelector('footer');
    if (!f || document.getElementById('mamin-admin-link')) return;
    var target = f;   // the Lounge keeps its copyright in its own <p>
    Array.prototype.forEach.call(f.querySelectorAll('p'), function (p) { if (p.textContent.indexOf('\u00A9') !== -1) target = p; });
    var a = document.createElement('a');
    a.id = 'mamin-admin-link'; a.href = '/admin/'; a.textContent = 'Admin';
    a.setAttribute('style', 'color:inherit;opacity:.7;font-size:.9em;text-decoration:underline;margin-left:6px');
    var br = target.querySelector('br');      // M&M Air: keep it on the copyright line
    target.insertBefore(document.createTextNode(' \u00B7'), br);
    target.insertBefore(a, br);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLink); else addLink();
})();

