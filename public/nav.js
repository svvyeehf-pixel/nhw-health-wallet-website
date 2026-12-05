/* nav.js: adds the quick-scan entry points to the shared drawer and the landing hero */
(function () {
  'use strict';
  function addDrawer() {
    var body = document.querySelector('#side-drawer .drawer-body > div'); if (!body || document.getElementById('drawer-scan-link')) return !!document.getElementById('drawer-scan-link');
    var a = document.createElement('a'); a.id = 'drawer-scan-link'; a.href = 'scan.html'; a.className = 'drawer-link';
    a.innerHTML = '<span>المسح السريع للطوارئ (بالوجه)</span><span>←</span>'; body.appendChild(a);
    var d = document.createElement('a'); d.id = 'drawer-dev-link'; d.href = 'dev.html'; d.className = 'drawer-link';
    d.innerHTML = '<span>منطقة المطورين</span><span>←</span>'; body.appendChild(d); return true;
  }
  function addHero() {
    var h = document.querySelector('.hero-actions'); if (!h || document.getElementById('hero-scan-btn')) return;
    var a = document.createElement('a'); a.id = 'hero-scan-btn'; a.href = 'scan.html'; a.className = 'btn btn-soft'; a.textContent = 'المسح السريع للطوارئ'; h.appendChild(a);
  }
  var n = 0, t = setInterval(function () { addHero(); if (addDrawer() || ++n > 60) clearInterval(t); }, 150);
})();
