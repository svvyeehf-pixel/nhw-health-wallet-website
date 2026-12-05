/* app.js: Capacitor shell behaviour (loads in <head>, before motion.js) */
(function () {
  'use strict';
  var KEY = 'nhw-motion';
  try { if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, 'on'); } catch (e) {} // phones report <=4 cores; keep animations on by default in the app

  var Cap = window.Capacitor, native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  var P = (Cap && Cap.Plugins) || {};

  // splash overlay (shows the logo, fades out when the page is ready)
  document.addEventListener('DOMContentLoaded', function () {
    if (!document.body) return;
    var s = document.createElement('div'); s.id = 'nhw-splash';
    s.innerHTML = '<img src="assets/logo.svg" alt="">';
    document.body.appendChild(s);
    var hide = function () { s.classList.add('hide'); setTimeout(function () { s.remove(); }, 450); };
    if (document.readyState === 'complete') setTimeout(hide, 350); else window.addEventListener('load', function () { setTimeout(hide, 350); });
    setTimeout(hide, 2500);
  });

  function closeTopLayer() {
    var modal = document.querySelector('.modal-overlay.open, .modal-overlay.active, .modal-backdrop.open, .modal.open, [id$="-modal"].open, [id$="-modal"].active');
    if (modal) { var c = modal.querySelector('.close-btn'); if (c) { c.click(); return true; } }
    var drawer = document.getElementById('side-drawer');
    if (drawer && /open|active/.test(drawer.className) && typeof window.toggleSideDrawer === 'function') { window.toggleSideDrawer(); return true; }
    var chat = document.getElementById('local-chat-panel');
    if (chat && chat.classList.contains('open') && typeof window.toggleLocalChat === 'function') { window.toggleLocalChat(false); return true; }
    return false;
  }
  window.__nhwBack = closeTopLayer;

  if (native) {
    document.addEventListener('DOMContentLoaded', function () {
      try { if (P.StatusBar) { P.StatusBar.setStyle({ style: 'LIGHT' }); P.StatusBar.setBackgroundColor({ color: '#FFFFFF' }); } } catch (e) {}
      try { if (P.SplashScreen) P.SplashScreen.hide(); } catch (e) {}
    });
    if (P.App && P.App.addListener) {
      P.App.addListener('backButton', function (ev) {
        if (closeTopLayer()) return;
        var onHome = /(^|\/)(index\.html)?$/.test(location.pathname);
        if (!onHome) { location.href = 'index.html'; return; }
        P.App.exitApp();
      });
    }
  }
  // blob downloads do not work inside an Android WebView: write the file to cache and open the share sheet
  if (native) {
    document.addEventListener('DOMContentLoaded', function () {
      window.downloadBlob = function (filename, content, mimeType) {
        var FS = P.Filesystem, SH = P.Share;
        if (!FS || !SH) { if (typeof showToast === 'function') showToast('التصدير غير متاح'); return; }
        FS.writeFile({ path: filename, data: String(content), directory: 'CACHE', encoding: 'utf8' })
          .then(function (r) { return SH.share({ title: filename, url: r.uri, dialogTitle: 'حفظ / مشاركة الملف' }); })
          .catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; if (typeof showToast === 'function') showToast('تعذر تصدير الملف'); });
      };
    });
  }
})();
