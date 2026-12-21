// ============================================================
// MAMIN ACCOUNTS — one login for Mamin, M&M Air and M&M Lounge
// Members and passwords are kept privately by the Mamin Worker.
// Add, remove or change them at mamin.is-cool.dev/admin (not here).
// ============================================================

// ============================================================
// Admin switches (set at mamin.is-cool.dev/admin, stored by the Mamin Worker)
// ============================================================
var MAMIN_API = 'https://mamin.macmellors.workers.dev';

var MaminSettings = (function () {
  var KEY = 'mamin_settings', OFF = 'mamin_clock_offset';
  var DEFAULTS = { passesPaused: false, walletPaused: false, loginsPaused: false,
                   airClosed: false, loungeClosed: false, cinemaClosed: false, announcement: '', christmasMode: false, theme: '', logoutAt: 0, updatedAt: 0, members: null };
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
        // the Window Seat doesn't reload in the middle of a flight; it picks up changes next time it opens
        if (!document.documentElement.classList.contains('mamin-noreload')) location.reload();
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
      if (!u.token) { localStorage.removeItem(KEY); return null; }   // from before sign-ins moved to the Worker
      // Make sure the account still exists and wasn't changed (name, password or role) since signing in
      var role = u.role;
      if (Array.isArray(st.members)) {
        var acct = st.members.find(function (a) { return a.name === u.name; });
        if (!acct || u.at < (acct.since || 0)) { localStorage.removeItem(KEY); return null; }
        role = acct.role;
      }
      return { name: u.name, role: role };
    } catch (e) { return null; }
  };

  // Checks the name and password with the Mamin Worker. Gives back a promise: the user, or null.
  api.login = function (name, password) {
    api.lastError = '';
    if (MaminSettings.get().loginsPaused) { api.lastError = 'paused'; return Promise.resolve(null); }
    return fetch(MAMIN_API + '/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: String(name || ''), password: String(password || '') })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (!res.ok) { api.lastError = res.error === 'paused' ? 'paused' : 'wrong'; return null; }
      try { localStorage.setItem(KEY, JSON.stringify({ name: res.name, role: res.role, at: res.at, token: res.token })); } catch (e) {}
      return { name: res.name, role: res.role };
    }).catch(function () { api.lastError = 'offline'; return null; });
  };

  api.token = function () {
    try { return (JSON.parse(localStorage.getItem(KEY) || 'null') || {}).token || ''; } catch (e) { return ''; }
  };

  api.errorText = function () {
    return api.lastError === 'paused' ? 'Sign-ins are paused right now. Try again later!'
      : api.lastError === 'offline' ? 'Couldn\u2019t reach Mamin. Check your internet and try again.'
      : 'Wrong name or password. Try again!';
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
             : (st.loungeClosed && /^\/lounge(\/|$)/.test(path)) ? 'M&amp;M Lounge'
             : (st.cinemaClosed && /^\/cinema(\/|$)/.test(path)) ? 'M&amp;M Cinema' : '';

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
  setInterval(function () { if (!document.hidden) MaminSettings.refresh(); }, 120000);   // screens left open (scanner, projector) keep up with Admin

  // "© 2026 Mamin": always the current year
  function fillYear() { document.querySelectorAll('.mamin-year').forEach(function (el) { el.textContent = new Date().getFullYear(); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillYear); else fillYear();
})();

// ============================================================
// Holiday themes (picked in Mamin Admin): colours, decorations and effects
// ============================================================
var MaminThemes = (function () {
  // Easter Sunday for a year (Anonymous Gregorian algorithm)
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
        g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
        l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function thanksgiving(y) { var d = new Date(y, 10, 1); var off = (4 - d.getDay() + 7) % 7; return new Date(y, 10, 1 + off + 21); }
  function within(now, start, end) { return now >= start && now < end; }
  function day(y, m, d) { return new Date(y, m, d); }

  // Which holiday it is today (used by "Auto")
  function byDate(now) {
    now = now || new Date();
    var y = now.getFullYear(), D = 864e5;
    if (within(now, day(y, 11, 31), day(y + 1, 0, 1)) || within(now, day(y, 0, 1), day(y, 0, 3))) return 'newyear';
    if (within(now, day(y, 1, 7), day(y, 1, 15))) return 'valentines';
    if (within(now, day(y, 2, 10), day(y, 2, 18))) return 'stpatricks';
    var e = easter(y); if (within(now, new Date(e - 7 * D), new Date(+e + D))) return 'easter';
    if (within(now, day(y, 6, 1), day(y, 6, 6))) return 'july4';
    if (within(now, day(y, 9, 15), day(y, 10, 1))) return 'halloween';
    var t = thanksgiving(y); if (within(now, new Date(t - 7 * D), new Date(+t + D))) return 'thanksgiving';
    if (within(now, day(y, 11, 1), day(y, 11, 27))) return 'christmas';
    return '';
  }

  // colours: hub & M&M Air use --blue/--pink (and --mamin-*), the Lounge uses --accent
  var T = {
    christmas:    { name: 'Christmas',        icon: '\uD83C\uDF84', c1: '#1f7a3a', c1d: '#0f4d24', c2: '#d6303f', accent: '#b8323a',
                    top: 'lights', colors: ['#e53935', '#43a047', '#fdd835', '#1e88e5', '#fb8c00'], wire: '#0f4d24',
                    fx: [{ kind: 'fall', items: ['\u2744', '\u2022', '\u2022'], color: '#fff', n: 36 }] },
    ultra:        { name: 'Ultra Christmas',  icon: '\uD83C\uDF85', c1: '#15803d', c1d: '#0b4d23', c2: '#dc2626', accent: '#c81e1e',
                    top: 'frame', colors: ['#ff2a2a', '#22d35e', '#ff2a2a', '#22d35e', '#ffe14d'], wire: '#0b3d1c', ultra: true, snowy: true,
                    stripes: ['#fff1f1', '#effcf2'], scan: ['#ff2a2a', '#22d35e'],
                    fx: [{ kind: 'fall', items: ['\u2744', '\u2022', '\u2022', '\u2745', '\u2022'], color: '#fff', n: 120 }] },
    ultrahalloween: { name: 'Ultra Halloween', icon: '\uD83E\uDD87', c1: '#3b1a5a', c1d: '#1f0b33', c2: '#ff7a00', accent: '#e86a10',
                    top: 'frame', colors: ['#ff7a00', '#a239ff', '#ff7a00', '#39ff14'], wire: '#111', ultra: true, flicker: true,
                    stripes: ['#fff0e0', '#f1e6ff'], scan: ['#ff7a00', '#a239ff'],
                    fx: [{ kind: 'fly', items: ['\uD83E\uDD87'], n: 18 }, { kind: 'fall', items: ['\uD83C\uDF42', '\uD83C\uDF41', '\uD83D\uDC7B', '\uD83C\uDF83'], n: 26 }, { kind: 'spiders', n: 6 }] },
    ultrajuly4:   { name: 'Ultra 4th of July', icon: '\uD83C\uDDFA\uD83C\uDDF8', c1: '#1c3f94', c1d: '#0f2560', c2: '#d32f2f', accent: '#c62828',
                    top: 'frame', colors: ['#ff2a2a', '#ffffff', '#2a5bff'], wire: '#0f2560', ultra: true,
                    stripes: ['#fff0f0', '#eef3ff'], scan: ['#ff2a2a', '#2a5bff'],
                    fx: [{ kind: 'fireworks' }, { kind: 'fall', items: ['\u2605'], color: '#e53935', n: 35 }, { kind: 'fall', items: ['\u2605'], color: '#2a5bff', n: 35 }] },
    ultrabirthday: { name: 'Ultra Birthday',  icon: '\uD83E\uDD73', c1: '#7b3fe4', c1d: '#5221a8', c2: '#ff5fa2', accent: '#7c5cbf',
                    top: 'frame', colors: ['#ff4f9a', '#ffd54f', '#4fc3f7', '#69e07a', '#c77dff'], wire: '#5221a8', ultra: true,
                    stripes: ['#fff0f7', '#f1ecff'], scan: ['#ff4f9a', '#4fc3f7'],
                    fx: [{ kind: 'rise', items: ['\uD83C\uDF88', '\uD83C\uDF88', '\uD83C\uDF81', '\uD83C\uDF88'], n: 30 }, { kind: 'confetti', n: 120 }] },
    halloween:    { name: 'Halloween',        icon: '\uD83C\uDF83', c1: '#4a2466', c1d: '#2a1239', c2: '#f57c00', accent: '#e86a10',
                    top: 'lights', colors: ['#ff8f00', '#8e24aa', '#ff8f00', '#43a047'], wire: '#1a1a1a',
                    fx: [{ kind: 'fly', items: ['\uD83E\uDD87'], n: 6 }, { kind: 'fall', items: ['\uD83C\uDF42', '\uD83C\uDF41'], n: 10 }, { kind: 'spiders', n: 3 }] },
    thanksgiving: { name: 'Thanksgiving',     icon: '\uD83E\uDD83', c1: '#7a4a1f', c1d: '#4e2c10', c2: '#e07b1a', accent: '#b5651d',
                    top: 'bunting', colors: ['#c0392b', '#e67e22', '#f1c40f', '#8e5a2b'],
                    fx: [{ kind: 'fall', items: ['\uD83C\uDF41', '\uD83C\uDF42', '\uD83C\uDF43'], n: 22 }] },
    valentines:   { name: 'Valentine\u2019s Day', icon: '\uD83D\uDC95', c1: '#c2185b', c1d: '#880e4f', c2: '#ff4f8b', accent: '#d81b60',
                    top: 'bunting', colors: ['#ff4f8b', '#ffffff', '#e53935', '#f8bbd0'],
                    fx: [{ kind: 'rise', items: ['\u2764\uFE0F', '\uD83D\uDC95', '\uD83D\uDC97'], n: 18 }] },
    stpatricks:   { name: 'St. Patrick\u2019s Day', icon: '\u2618\uFE0F', c1: '#1b8a3c', c1d: '#0d5a24', c2: '#e0b31b', accent: '#1b8a3c',
                    top: 'bunting', colors: ['#1b8a3c', '#ffffff', '#f39c12', '#4caf50'],
                    fx: [{ kind: 'fall', items: ['\u2618\uFE0F', '\uD83C\uDF40'], n: 20 }] },
    easter:       { name: 'Easter',           icon: '\uD83D\uDC23', c1: '#7e8ce0', c1d: '#5560b0', c2: '#f48fb1', accent: '#9575cd',
                    top: 'bunting', colors: ['#f8bbd0', '#b3e5fc', '#fff59d', '#c5e1a5', '#d1c4e9'],
                    fx: [{ kind: 'fall', items: ['\uD83C\uDF38', '\uD83E\uDD5A', '\uD83C\uDF3C'], n: 18 }] },
    july4:        { name: '4th of July',      icon: '\uD83C\uDF86', c1: '#1c3f94', c1d: '#0f2560', c2: '#d32f2f', accent: '#c62828',
                    top: 'bunting', colors: ['#d32f2f', '#ffffff', '#1c3f94'],
                    fx: [{ kind: 'fireworks' }, { kind: 'fall', items: ['\u2605'], color: '#fff', n: 14 }] },
    newyear:      { name: 'New Year',         icon: '\uD83C\uDF89', c1: '#222', c1d: '#000', c2: '#d4a017', accent: '#b8860b',
                    top: 'lights', colors: ['#ffd54f', '#ffffff', '#ffca28'], wire: '#444',
                    fx: [{ kind: 'confetti', n: 50 }, { kind: 'fireworks' }] },
    birthday:     { name: 'Birthday',         icon: '\uD83C\uDF82', c1: '#7b3fe4', c1d: '#5221a8', c2: '#ff5fa2', accent: '#7c5cbf',
                    top: 'bunting', colors: ['#ff5fa2', '#ffd54f', '#4fc3f7', '#81c784', '#ba68c8'],
                    fx: [{ kind: 'rise', items: ['\uD83C\uDF88', '\uD83C\uDF88', '\uD83C\uDF81'], n: 14 }, { kind: 'confetti', n: 30 }] },
    snow:         { name: 'Snow day',         icon: '\u2744\uFE0F', c1: '#3a7bd5', c1d: '#1d4f91', c2: '#7fc8f8', accent: '#3a7bd5',
                    top: '', fx: [{ kind: 'fall', items: ['\u2744', '\u2022', '\u2022', '\u2022'], color: '#fff', n: 60 }] },
    party:        { name: 'Party',            icon: '\uD83E\uDD73', c1: '#e53987', c1d: '#a3195b', c2: '#ffb300', accent: '#e53987',
                    top: 'bunting', colors: ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'],
                    fx: [{ kind: 'confetti', n: 70 }] }
  };

  function current() {
    var st = MaminSettings.get(), t = st.theme || (st.christmasMode ? 'christmas' : '');
    if (t === 'auto') t = byDate();
    if (t && !T[t]) selfUpdate();   // a theme this copy doesn't know: this file is an old saved copy
    return T[t] ? t : '';
  }
  // Fetch the newest copy of the site files past the browser's saved copy, then reload (once per tab)
  function selfUpdate() {
    try { if (sessionStorage.getItem('mamin_selfupdate')) return; sessionStorage.setItem('mamin_selfupdate', '1'); } catch (e) { return; }
    fetch('/mamin-auth.js', { cache: 'reload' }).then(function () { return fetch(location.href, { cache: 'reload' }); })
      .then(function () { location.reload(); }).catch(function () {});
  }

  function css(th) {
    var c = 'html.mamin-theme{--blue:' + th.c1 + ';--blue-dark:' + th.c1d + ';--pink:' + th.c2 + ';--pink-light:' + th.c2 + '33;'
      + '--mamin-blue:' + th.c1 + ';--mamin-blue-dark:' + th.c1d + ';--mamin-pink:' + th.c2 + ';--mamin-pink-light:' + th.c2 + '33;--accent:' + th.accent + ';}'
      + '#mamin-fx{position:fixed;inset:0;pointer-events:none;z-index:9000;overflow:hidden}'
      + '#mamin-fx i{position:absolute;font-style:normal;line-height:1;will-change:transform}'
      + '#mamin-fx .fall{top:-6vh;animation:mt-fall linear infinite}'
      + '#mamin-fx .rise{bottom:-8vh;animation:mt-rise linear infinite}'
      + '#mamin-fx .fly{left:-10vw;animation:mt-fly linear infinite}'
      + '#mamin-fx .conf{top:-3vh;width:7px;height:12px;border-radius:2px;animation:mt-conf linear infinite}'
      + '#mamin-fx .spider{top:0;width:1px;background:rgba(80,80,80,.6);animation:mt-spider ease-in-out infinite alternate}'
      + '#mamin-fx .spider::after{content:"\uD83D\uDD77\uFE0F";position:absolute;bottom:-14px;left:-11px;font-size:22px}'
      + '@keyframes mt-fall{0%{transform:translate(0,0) rotate(0)}50%{transform:translate(3vw,55vh) rotate(180deg)}100%{transform:translate(-1vw,112vh) rotate(360deg)}}'
      + '@keyframes mt-rise{0%{transform:translate(0,0)}50%{transform:translate(-3vw,-55vh)}100%{transform:translate(2vw,-115vh)}}'
      + '@keyframes mt-fly{0%{transform:translate(0,0)}25%{transform:translate(30vw,-6vh)}50%{transform:translate(60vw,4vh)}75%{transform:translate(90vw,-5vh)}100%{transform:translate(125vw,2vh)}}'
      + '@keyframes mt-conf{0%{transform:translate(0,0) rotate(0) rotateY(0)}100%{transform:translate(4vw,110vh) rotate(720deg) rotateY(1080deg)}}'
      + '@keyframes mt-spider{0%{height:6vh}100%{height:24vh}}'
      + '#mamin-top{position:relative;height:30px;overflow:hidden;z-index:60;pointer-events:none}'
      + '#mamin-top b{position:absolute;top:6px;width:9px;height:14px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;animation:mt-twinkle 1.8s ease-in-out infinite}'
      + '#mamin-top b::before{content:"";position:absolute;left:2px;top:-3px;width:5px;height:4px;border-radius:1px;background:#3b3b3b}'
      + '#mamin-top s{position:absolute;top:3px;width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;border-top:20px solid}'
      + '@keyframes mt-twinkle{0%,100%{opacity:1;filter:brightness(1.15)}50%{opacity:.45;filter:brightness(.7)}}'
      + '#mamin-fw{position:fixed;inset:0;pointer-events:none;z-index:8999}'
      + '@media (prefers-reduced-motion:reduce){#mamin-fx,#mamin-fw{display:none}#mamin-top b,#mamin-lights b{animation:none}}';
    if (th.ultra) c += ''
      // a frame of Christmas lights around the whole screen
      + '#mamin-lights{position:fixed;inset:0;pointer-events:none;z-index:9001}'
      + '#mamin-lights .w{position:absolute;background:' + th.wire + '}'
      + '#mamin-lights b{position:absolute;width:12px;height:18px;margin:0 0 0 -6px;transform-origin:50% 0;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;animation:mt-blink 1.1s steps(1) infinite}'
      + '#mamin-lights b::before{content:"";position:absolute;left:3px;top:-4px;width:6px;height:5px;border-radius:1px;background:#2b2b2b}'
      + '@keyframes mt-blink{0%,100%{opacity:1;filter:brightness(1.2)}50%{opacity:.35;filter:brightness(.6)}}'
      // red and green everywhere
      + 'html.mamin-ultra:not(.mamin-nobg) body{background:repeating-linear-gradient(135deg,' + th.stripes[0] + ' 0 28px,' + th.stripes[1] + ' 28px 56px) fixed !important}'
      + 'html.mamin-ultra ::selection{background:' + th.c2 + ';color:#fff}'
      + (th.snowy ? 'html.mamin-ultra #mamin-fx i{text-shadow:0 0 1px #3d6a9e,0 0 2px #3d6a9e,0 0 6px rgba(60,95,140,.7) !important}' : '')
      // gate scanner corners and line
      + 'html.mamin-ultra .box i:nth-child(odd){border-color:' + th.scan[0] + ' !important}html.mamin-ultra .box i:nth-child(even){border-color:' + th.scan[1] + ' !important}'
      + 'html.mamin-ultra .box .line{background:' + th.scan[1] + ' !important;box-shadow:0 0 14px ' + th.scan[1] + ' !important}'
      // spooky flicker
      + (th.flicker ? '#mamin-flicker{position:fixed;inset:0;pointer-events:none;z-index:8999;background:#0a0014;opacity:0;animation:mt-flick 9s infinite}'
        + '@keyframes mt-flick{0%,86%,88.5%,91%,100%{opacity:0}87%{opacity:.55}90%{opacity:.35}}' : '');
    return c;
  }

  function lightFrame(th) {
    var el = document.createElement('div'); el.id = 'mamin-lights';
    function build() {
      el.innerHTML = '';
      var W = innerWidth, H = innerHeight, gap = 46, k = 0, pts = [];
      ['top', 'bottom', 'left', 'right'].forEach(function (side) {
        var w = document.createElement('i'); w.className = 'w';
        w.style.cssText = side === 'top' ? 'left:0;right:0;top:6px;height:2px' : side === 'bottom' ? 'left:0;right:0;bottom:6px;height:2px'
          : side === 'left' ? 'top:0;bottom:0;left:6px;width:2px' : 'top:0;bottom:0;right:6px;width:2px';
        el.appendChild(w);
      });
      for (var x = 20; x < W; x += gap) { pts.push([x, 7, 0]); pts.push([x, H - 7, 180]); }        // top: down, bottom: up
      for (var y = 20 + gap; y < H - 30; y += gap) { pts.push([7, y, -90]); pts.push([W - 7, y, 90]); }  // left: right, right: left
      pts.forEach(function (p) {
        var b = document.createElement('b'), c = th.colors[k % th.colors.length];
        // every bulb points straight in, away from its edge
        b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; b.style.transform = 'rotate(' + p[2] + 'deg) translateY(4px)';
        b.style.background = c; b.style.boxShadow = '0 0 10px 3px ' + c;
        b.style.animationDelay = (k % 2 ? -0.55 : 0) + 's'; k++;
        el.appendChild(b);
      });
    }
    build(); addEventListener('resize', build);
    return el;
  }

  function topStrip(th) {
    if (!th.top || th.top === 'frame') return null;
    var el = document.createElement('div'); el.id = 'mamin-top';
    var w = window.innerWidth;
    if (th.top === 'lights') {
      el.style.background = 'linear-gradient(' + th.wire + ',' + th.wire + ') 0 5px/100% 2px no-repeat';
      for (var i = 0; i * 38 < w + 40; i++) {
        var b = document.createElement('b'), c = th.colors[i % th.colors.length];
        b.style.left = (i * 38 + 10) + 'px'; b.style.background = c; b.style.boxShadow = '0 0 8px 2px ' + c;
        b.style.animationDelay = (-(i * 0.37) % 1.8) + 's'; el.appendChild(b);
      }
    } else {
      el.style.background = 'linear-gradient(#777,#777) 0 2px/100% 1px no-repeat';
      for (var j = 0; j * 30 < w + 30; j++) {
        var f = document.createElement('s'); f.style.left = (j * 30) + 'px'; f.style.borderTopColor = th.colors[j % th.colors.length];
        el.appendChild(f);
      }
    }
    return el;
  }

  function effects(th) {
    var box = document.createElement('div'); box.id = 'mamin-fx';
    var CONF = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ff5fa2', '#ffffff'];
    (th.fx || []).forEach(function (fx) {
      if (fx.kind === 'fireworks') { fireworks(); return; }
      for (var k = 0; k < (fx.n || 10); k++) {
        var e = document.createElement('i'), r = Math.random();
        if (fx.kind === 'confetti') {
          e.className = 'conf'; e.style.left = (r * 100) + 'vw'; e.style.background = (th.colors && Math.random() < .6 ? th.colors : CONF)[k % 5 % ((th.colors || CONF).length)];
          e.style.animationDuration = (6 + Math.random() * 7) + 's'; e.style.animationDelay = (-Math.random() * 13) + 's';
        } else if (fx.kind === 'spiders') {
          e.className = 'spider'; e.style.left = (10 + Math.random() * 80) + 'vw';
          e.style.animationDuration = (4 + Math.random() * 4) + 's'; e.style.animationDelay = (-Math.random() * 6) + 's';
        } else {
          e.className = fx.kind; e.textContent = fx.items[k % fx.items.length];
          if (fx.color) { e.style.color = fx.color; e.style.textShadow = '0 0 3px rgba(120,140,170,.7)'; }
          var small = e.textContent === '\u2022';
          e.style.fontSize = (small ? 6 + Math.random() * 8 : fx.kind === 'fly' ? 22 + Math.random() * 14 : 14 + Math.random() * 14) + 'px';
          if (fx.kind === 'fly') { e.style.top = (8 + Math.random() * 45) + 'vh'; e.style.animationDuration = (11 + Math.random() * 10) + 's'; e.style.animationDelay = (-Math.random() * 20) + 's'; }
          else { e.style.left = (r * 100) + 'vw'; e.style.animationDuration = (9 + Math.random() * 12) + 's'; e.style.animationDelay = (-Math.random() * 20) + 's'; }
          e.style.opacity = (0.55 + Math.random() * 0.45).toFixed(2);
        }
        box.appendChild(e);
      }
    });
    return box;
  }

  // gentle fireworks in the upper part of the screen
  function fireworks() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = document.createElement('canvas'); cv.id = 'mamin-fw'; document.body.appendChild(cv);
    var ctx = cv.getContext('2d'), parts = [], W, H, next = 0;
    function size() { W = cv.width = innerWidth; H = cv.height = innerHeight; } size(); addEventListener('resize', size);
    var COLS = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#ffffff', '#ff80ab'];
    function burst() {
      var x = W * (0.15 + Math.random() * 0.7), y = H * (0.12 + Math.random() * 0.3), c = COLS[Math.random() * COLS.length | 0], n = 46;
      for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, sp = 1.6 + Math.random() * 1.8; parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c: c }); }
    }
    function tick(t) {
      if (t > next) { burst(); next = t + 1800 + Math.random() * 2600; }
      ctx.clearRect(0, 0, W, H);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.vx *= 0.985; p.vy *= 0.985; p.life -= 0.011;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1; requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function apply() {
    var key = current(); if (!key) return;
    if (/^\/admin(\/|$)/.test(location.pathname)) return;
    if (/[?&]kiosk=1/.test(location.search)) return;   // pass shown inside the gate scanner: the scanner is already decorated
    var th = T[key];
    document.documentElement.classList.add('mamin-theme', 'mamin-theme-' + key);
    if (key === 'christmas' || key === 'ultra') document.documentElement.classList.add('mamin-xmas');
    if (th.ultra) document.documentElement.classList.add('mamin-ultra');
    var st = document.createElement('style'); st.id = 'mamin-theme-style'; st.textContent = css(th);
    (document.head || document.documentElement).appendChild(st);
    function decorate() {
      var top = topStrip(th); if (top) document.body.insertBefore(top, document.body.firstChild);
      document.body.appendChild(effects(th));
      if (th.top === 'frame') document.body.appendChild(lightFrame(th));
      if (th.flicker) { var fl = document.createElement('div'); fl.id = 'mamin-flicker'; document.body.appendChild(fl); }
    }
    if (document.body) decorate(); else document.addEventListener('DOMContentLoaded', decorate);
  }

  return { list: T, byDate: byDate, current: current, apply: apply };
})();
MaminThemes.apply();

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

// ============================================================
// Members-only details (emails, phone numbers): anything marked
// class="mamin-members-only" is removed from the page unless you're signed in.
// ============================================================
(function () {
  var signedIn = !!MaminAuth.user();
  var st = document.createElement('style');
  st.textContent = signedIn ? '' : '.mamin-members-only{display:none !important}';
  (document.head || document.documentElement).appendChild(st);
  if (signedIn) return;
  function strip() {
    Array.prototype.forEach.call(document.querySelectorAll('.mamin-members-only'), function (el) { el.parentNode.removeChild(el); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', strip); else strip();
})();

