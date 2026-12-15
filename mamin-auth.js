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
// Shared sign-in. All three sites live on mamin-co.github.io,
// so they share this browser storage: sign in once, signed in everywhere.
// ============================================================
var MaminAuth = (function () {
  var KEY = 'mamin_user';

  function user() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var u = JSON.parse(raw);
      // Make sure the account still exists (in case it was removed or renamed)
      var acct = ACCOUNTS.find(function (a) { return a.name === u.name; });
      if (!acct) { localStorage.removeItem(KEY); return null; }
      return { name: acct.name, role: acct.role };
    } catch (e) { return null; }
  }

  function login(name, password) {
    name = String(name || '').trim().toLowerCase();
    password = String(password || '').trim();
    var acct = ACCOUNTS.find(function (a) {
      return a.name.toLowerCase() === name && a.password === password;
    });
    if (!acct) return null;
    try { localStorage.setItem(KEY, JSON.stringify({ name: acct.name, role: acct.role })); } catch (e) {}
    return { name: acct.name, role: acct.role };
  }

  function logout() {
    try {
      localStorage.removeItem(KEY);
      sessionStorage.removeItem('mmlounge_user');
      sessionStorage.removeItem('mmlounge_role');
    } catch (e) {}
  }

  function firstName(u) {
    u = u || user();
    return u ? u.name.split(' ')[0] : '';
  }

  return { user: user, login: login, logout: logout, firstName: firstName };
})();
