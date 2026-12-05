/* barcode.js: printable patient barcode card on the patient dashboard (JsBarcode CODE128 of the patient ID) */
(function () {
  'use strict';
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function patient() { return typeof getActivePatient === 'function' ? getActivePatient() : null; }
  function mount() {
    var host = document.getElementById('tab-dashboard');
    if (!host || document.getElementById('barcode-card') || typeof JsBarcode === 'undefined') return;
    var card = document.createElement('section'); card.id = 'barcode-card'; card.className = 'card face-card';
    host.appendChild(card); render();
  }
  function render() {
    var card = document.getElementById('barcode-card'); if (!card) return;
    var p = patient(); if (!p) { card.innerHTML = ''; return; }
    card.innerHTML =
      '<h2 class="card-title">بطاقة الباركود / السوار</h2>' +
      '<p class="scan-hint">اطبع هذه البطاقة واحتفظ بها معك أو على سوارك. عند مسحها بكاميرا الطبيب أو المسعف تظهر بياناتك الطبية الحيوية فوراً، ويُسجَّل كل اطلاع في سجل الوصول.</p>' +
      '<div class="barcode-box" style="background:#fff;border-radius:12px;padding:12px;text-align:center"><svg id="patient-barcode"></svg><div style="font-weight:700;margin-top:6px">' + esc(p.full_name) + ' — ' + esc(p.id) + '</div></div>' +
      '<button class="btn btn-primary" id="barcode-print" type="button" style="width:100%">طباعة البطاقة</button>';
    try { JsBarcode('#patient-barcode', p.id, { format: 'CODE128', displayValue: true, fontSize: 16, height: 60, margin: 8 }); } catch (e) {}
    document.getElementById('barcode-print').onclick = printCard;
  }
  function printCard() {
    var p = patient(); if (!p) return;
    var svg = document.getElementById('patient-barcode'); if (!svg) return;
    var w = window.open('', '_blank', 'width=420,height=340'); if (!w) { showToast('اسمح بالنوافذ المنبثقة للطباعة.'); return; }
    w.document.write('<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>بطاقة المريض</title>' +
      '<style>body{font-family:sans-serif;text-align:center;padding:24px}h3{margin:0 0 4px}.sub{color:#555;margin:0 0 12px}</style></head><body>' +
      '<h3>المحفظة الصحية القومية</h3><p class="sub">بطاقة تعريف المريض للطوارئ</p>' + svg.outerHTML +
      '<h3>' + esc(p.full_name) + '</h3><p class="sub">' + esc(p.id) + '</p>' +
      '<scr' + 'ipt>window.onload=function(){window.print()};</scr' + 'ipt></body></html>');
    w.document.close();
  }
  var wait = setInterval(function () { if (typeof APP_STATE !== 'undefined' && APP_STATE && document.getElementById('tab-dashboard')) { clearInterval(wait); mount(); } }, 200);
  var re = setInterval(function () { var c = document.getElementById('barcode-card'); if (c && !c.querySelector('svg rect')) render(); }, 2000);
  window.addEventListener('pagehide', function () { clearInterval(re); });
})();
