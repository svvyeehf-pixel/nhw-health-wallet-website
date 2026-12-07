/* admin-ui.js: styled admin PIN entry (replaces the browser prompt) + gate on moh.html + data-labels for card layout. */
(function () {
  'use strict';
  var PIN = '1234'; // existing default of the project (client side only)
  var en = function () { return typeof getAppLanguage === 'function' && getAppLanguage() === 'en'; };
  function pinCard(onOk, onCancel) {
    var wrap = document.createElement('div');
    wrap.className = 'modal-card adm-pin-card';
    wrap.innerHTML = '<div class="adm-pin-icon">🔒</div><h3>' + (en() ? 'Admin Panel' : 'بانل الإدارة') + '</h3>' +
      '<p>' + (en() ? 'Enter the admin PIN to continue.' : 'أدخل كود الدخول للمتابعة.') + '</p>' +
      '<input class="form-control adm-pin-input" type="password" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="••••">' +
      '<div class="adm-pin-err"></div><div class="adm-pin-actions"><button type="button" class="btn btn-primary adm-ok">' + (en() ? 'Enter' : 'دخول') + '</button>' +
      '<button type="button" class="btn btn-soft adm-cancel">' + (en() ? 'Cancel' : 'إلغاء') + '</button></div>';
    var inp = wrap.querySelector('input'), err = wrap.querySelector('.adm-pin-err');
    function go() { if (inp.value.trim() === PIN) onOk(); else { err.textContent = en() ? 'Invalid Admin PIN.' : 'كود الإدارة غير صحيح.'; inp.value = ''; inp.focus(); } }
    wrap.querySelector('.adm-ok').onclick = go;
    wrap.querySelector('.adm-cancel').onclick = onCancel;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    setTimeout(function () { inp.focus(); }, 50);
    return wrap;
  }
  window.openAdminWithPin = function () {
    if (typeof toggleSideDrawer === 'function') { try { toggleSideDrawer(false); } catch (e) {} }
    var ov = document.createElement('div'); ov.className = 'modal-backdrop open'; ov.style.zIndex = '10001';
    function close() { ov.remove(); }
    ov.appendChild(pinCard(function () { sessionStorage.setItem('nhw_admin_auth', '1'); location.href = 'moh.html'; }, close));
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.body.appendChild(ov);
  };
  function gate() {
    if (!/moh\.html$/.test(location.pathname) || sessionStorage.getItem('nhw_admin_auth') === '1') return;
    var g = document.createElement('div'); g.id = 'adm-gate';
    g.appendChild(pinCard(function () { sessionStorage.setItem('nhw_admin_auth', '1'); g.remove(); }, function () { location.href = 'index.html'; }));
    document.body.appendChild(g);
  }
  function label(tb) {
    var t = tb.closest('table'); if (!t) return;
    var hs = [].map.call(t.querySelectorAll('thead th'), function (h) { return h.textContent.trim(); });
    [].forEach.call(tb.querySelectorAll('tr'), function (tr) { [].forEach.call(tr.children, function (td, i) { if (hs[i] && td.getAttribute('data-label') !== hs[i]) td.setAttribute('data-label', hs[i]); }); });
  }
  function watch() {
    [].forEach.call(document.querySelectorAll('.container tbody'), function (tb) {
      label(tb); new MutationObserver(function () { label(tb); }).observe(tb, { childList: true });
    });
  }
  function init() { gate(); watch(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* site-wide background layer (icon + app name, follows language) */
(function () {
  function lang() { return (window.getAppLanguage ? window.getAppLanguage() : localStorage.getItem('nhw_lang')) === 'en' ? 'en' : 'ar'; }
  function make() {
    if (!document.body) return;
    var bg = document.querySelector('.scan-bg');
    if (!bg) {
      bg = document.createElement('div'); bg.className = 'scan-bg'; bg.setAttribute('aria-hidden', 'true');
      var img = document.createElement('img'); img.alt = ''; img.src = 'assets/scan-watermark.png';
      var sp = document.createElement('span'); bg.appendChild(img); bg.appendChild(sp);
      document.body.insertBefore(bg, document.body.firstChild);
    }
    var sp2 = bg.querySelector('span');
    function upd() { var t = lang() === 'en' ? 'Health Wallet' : 'محفظة صحية'; if (sp2.textContent !== t) sp2.textContent = t; }
    upd(); setInterval(upd, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', make); else make();
})();
