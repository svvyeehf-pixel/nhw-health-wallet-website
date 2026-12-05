/* barcode-scan.js: barcode mode on the emergency scan page (ZXing camera scan + manual ID entry) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var reader = null, busy = false;

  document.addEventListener('DOMContentLoaded', function () {
    var mf = $('mode-face'), mb = $('mode-barcode');
    if (mf) mf.addEventListener('click', function () { $('scan-mode').hidden = true; window.__nhwScan.face(); });
    if (mb) mb.addEventListener('click', startMode);
    var t = $('barcode-manual-toggle'); if (t) t.addEventListener('click', function () { var f = $('barcode-manual-form'); f.hidden = !f.hidden; });
    var f = $('barcode-manual-form'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); lookup($('barcode-manual-id').value.trim()); });
    window.addEventListener('pagehide', stopCam);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopCam(); });
  });

  function startMode() {
    $('scan-mode').hidden = true; $('scan-barcode').hidden = false;
    if (typeof ZXing === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('barcode-status').textContent = 'الكاميرا غير متاحة على هذا الجهاز. استخدم الإدخال اليدوي.';
      $('barcode-manual-form').hidden = false; return;
    }
    try {
      reader = new ZXing.BrowserMultiFormatReader();
      reader.decodeFromVideoDevice(null, 'barcode-video', function (res) {
        if (res && !busy) {
          var t = String(res.getText ? res.getText() : '').trim();
          var m = t.match(/PAT-\d+/i);
          if (m) { stopCam(); lookup(m[0].toUpperCase()); }
        }
      }).then(function () { $('barcode-status').textContent = 'وجّه الكاميرا نحو الباركود'; })
        .catch(function () { $('barcode-status').textContent = 'تعذر تشغيل الكاميرا. استخدم الإدخال اليدوي.'; $('barcode-manual-form').hidden = false; });
    } catch (e) { $('barcode-status').textContent = 'تعذر تشغيل الكاميرا. استخدم الإدخال اليدوي.'; $('barcode-manual-form').hidden = false; }
  }
  function stopCam() { if (reader) { try { reader.reset(); } catch (e) {} reader = null; } }

  async function lookup(pid) {
    if (busy || !pid) return; busy = true;
    var st = $('barcode-status'); if (st) st.textContent = 'جاري البحث عن المريض...';
    try {
      var res = await apiRequest('barcode_scan', { doctor_otp: window.__nhwScan.otp(), patient_id: pid });
      if (!res.ok) { if (st) st.textContent = res.message || 'تعذر البحث'; showToast(res.message || 'تعذر البحث'); return; }
      $('scan-barcode').hidden = true;
      window.__nhwScan.show(res);
    } finally { busy = false; }
  }
})();
