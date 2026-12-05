/* doctor-flow.js: doctor entry only through the doctor area; barcode + phone fingerprint + face login; patient list inside the doctor page. */
(function () {
  'use strict';
  var path = location.pathname, onDoctor = /doctor\.html$/.test(path);
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // the doctor page needs a doctor login made in this session
  if (onDoctor && sessionStorage.getItem('nhw_doctor_auth') !== '1') { location.replace('index.html?doctor_login=1'); return; }
  // phone fingerprint / device unlock (Android app only, skipped on the website)
  window.nhwConfirmDevice = async function (reason) {
    var C = window.Capacitor, B = C && C.Plugins && C.Plugins.BiometricAuthNative;
    if (!(C && C.isNativePlatform && C.isNativePlatform()) || !B) return { ok: true, skipped: true };
    try { await B.internalAuthenticate({ reason: reason || 'تأكيد هوية الطبيب بالبصمة', androidTitle: 'المحفظة الصحية القومية', androidSubtitle: 'ضع إصبعك على الحساس' }); return { ok: true }; }
    catch (e) { var code = e && (e.code || e.message) || ''; if (/biometryNotEnrolled|passcodeNotSet|noDeviceCredential/i.test(code)) return { ok: false, msg: 'فعّل البصمة أو قفل الشاشة على الهاتف أولاً.' }; return { ok: false, msg: 'لم يتم تأكيد البصمة.' }; }
  };
  function wrapApi() {
    if (window.__nhwDocWrap || typeof window.apiRequest !== 'function') return;
    window.__nhwDocWrap = true; var orig = window.apiRequest;
    window.apiRequest = async function (action, payload) {
      var res = await orig.apply(this, arguments);
      if (res && res.ok && (action === 'doctor_face_login' || action === 'demo_login')) sessionStorage.setItem('nhw_doctor_auth', '1');
      return res;
    };
  }
  function css() {
    var s = document.createElement('style');
    s.textContent = '#doctor-existing-login-form{display:none!important}#x-pl-list .x-pl-row{display:flex;justify-content:space-between;align-items:center;gap:.6rem;border:1px solid var(--green-border);border-radius:12px;padding:.55rem .8rem;margin:.4rem 0;background:#fff}#x-pl-list{max-height:55vh;overflow-y:auto}#x-pl-list .x-pl-name{font-weight:700}#x-pl-list .x-pl-sub{font-size:.78rem;color:var(--text-muted)}';
    document.head.appendChild(s);
  }
  function patientList() {
    var form = document.getElementById('session-gate-form'); if (!form || document.getElementById('x-pl')) return;
    var host = form.closest('.card') || form.parentNode;
    var box = document.createElement('div'); box.id = 'x-pl'; box.className = 'card'; box.style.cssText = 'padding:1rem;margin-bottom:1rem';
    box.innerHTML = '<div class="card-title" style="margin-bottom:.5rem">المرضى المسجلون (بيانات تجريبية)</div>' +
      '<p style="font-size:.8rem;color:var(--text-muted);margin:0 0 .5rem">اختر المريض ثم اطلب منه كود OTP المتغير الحالي من شاشته لفتح ملفه. لا يُفتح أي ملف بدون موافقة المريض.</p>' +
      '<input id="x-pl-q" class="form-control" placeholder="ابحث بالاسم" style="margin-bottom:.4rem"><div id="x-pl-list"></div><div id="x-pl-sel" style="font-size:.85rem;font-weight:700;color:var(--green-dark);margin-top:.4rem"></div>';
    host.parentNode.insertBefore(box, host);
    function draw() {
      var q = document.getElementById('x-pl-q').value.trim().toLowerCase(), ps = (typeof APP_STATE !== 'undefined' && APP_STATE && APP_STATE.patients) || [];
      var rows = ps.filter(function (p) { return !q || String(p.full_name).toLowerCase().indexOf(q) >= 0; });
      document.getElementById('x-pl-list').innerHTML = rows.length ? rows.map(function (p) {
        return '<div class="x-pl-row"><div><div class="x-pl-name">' + esc(p.full_name) + '</div><div class="x-pl-sub">' + esc(p.governorate || '') + '</div></div><button type="button" class="btn btn-emerald btn-sm" data-pid="' + esc(p.id) + '">متابعة الحالة</button></div>';
      }).join('') : '<p style="color:var(--text-muted);font-size:.85rem">لا يوجد مرضى مطابقون.</p>';
    }
    document.getElementById('x-pl-q').addEventListener('input', draw);
    box.addEventListener('click', function (e) {
      var id = e.target && e.target.getAttribute && e.target.getAttribute('data-pid'); if (!id) return;
      var p = ((typeof APP_STATE !== 'undefined' && APP_STATE && APP_STATE.patients) || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
      document.getElementById('x-pl-sel').textContent = 'المريض المختار: ' + p.full_name + '. اطلب منه كود OTP الحالي وأدخله في الخانة.';
      var inp = document.getElementById('otp-input'); if (inp) { inp.value = ''; inp.focus(); inp.scrollIntoView({ block: 'center' }); }
    });
    var tries = 0; (function wait() { if (typeof APP_STATE !== 'undefined' && APP_STATE && APP_STATE.patients) draw(); else if (tries++ < 40) setTimeout(wait, 250); })();
  }
  function init() {
    wrapApi(); css();
    if (onDoctor) patientList();
    if (/doctor_login=1/.test(location.search) && typeof openModal === 'function') { try { openModal('doctor-register-modal'); } catch (e) {} }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
