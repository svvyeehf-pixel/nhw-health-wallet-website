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
      '<p style="font-size:.8rem;color:var(--text-muted);margin:0 0 .5rem">اختر المريض ثم اطلب منه كود التحقق المتغير الحالي من شاشته لفتح ملفه. لا يُفتح أي ملف بدون موافقة المريض.</p>' +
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
      document.getElementById('x-pl-sel').textContent = 'المريض المختار: ' + p.full_name + '. اطلب منه كود التحقق الحالي وأدخله في الخانة.';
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

/* rx-create: "إنشاء روشتة" button after selecting a patient, auto-filled form, save via issue_rx, print layout. */
(function () {
  'use strict';
  if (!/doctor\.html$/.test(location.pathname) && !/(^|\/)doctor$/.test(location.pathname)) {
    // still capture doctor info after login on other pages
  }
  var T = {
    ar: { btn: 'إنشاء روشتة', title: 'إنشاء روشتة', patient: 'بيانات المريض', name: 'الاسم', nid: 'الرقم القومي', phone: 'الهاتف', blood: 'فصيلة الدم', allergies: 'الحساسية', chronic: 'الأمراض المزمنة', diag: 'التشخيص', diagph: 'اكتب التشخيص', meds: 'الأدوية', medname: 'اسم الدواء', dose: 'الجرعة (مثال: قرص بعد الأكل)', add: '+ إضافة دواء', del: 'حذف', save: 'حفظ', print: 'طباعة', close: 'إغلاق', saved: 'تم حفظ الروشتة رقم ', needs: 'اكتب التشخيص ودواءً واحداً على الأقل.', fail: 'تعذر حفظ الروشتة.', warn: 'تنبيه سلامة دوائية: ', site: 'محفظة صحية', doctor: 'الطبيب', patientL: 'المريض', date: 'التاريخ', rx: 'روشتة طبية', none: '—' },
    en: { btn: 'Create prescription', title: 'Create prescription', patient: 'Patient details', name: 'Name', nid: 'National ID', phone: 'Phone', blood: 'Blood type', allergies: 'Allergies', chronic: 'Chronic conditions', diag: 'Diagnosis', diagph: 'Enter the diagnosis', meds: 'Medications', medname: 'Medicine name', dose: 'Dose (e.g. one tablet after meals)', add: '+ Add medicine', del: 'Remove', save: 'Save', print: 'Print', close: 'Close', saved: 'Prescription saved: ', needs: 'Enter a diagnosis and at least one medicine.', fail: 'Could not save the prescription.', warn: 'Drug safety warning: ', site: 'Health Wallet', doctor: 'Doctor', patientL: 'Patient', date: 'Date', rx: 'Medical prescription', none: '-' }
  };
  function L() { var l = null; try { l = (window.getAppLanguage ? window.getAppLanguage() : localStorage.getItem('nhw_lang')); } catch (e) {} return l === 'en' ? 'en' : 'ar'; }
  function t(k) { return T[L()][k]; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m) { if (typeof showToast === 'function') showToast(m); else alert(m); }
  // remember the logged-in doctor (the server hides it from the shared state)
  function hook() {
    if (window.__nhwRxHook || typeof window.apiRequest !== 'function') return; window.__nhwRxHook = true;
    var o = window.apiRequest;
    window.apiRequest = async function (action) {
      var r = await o.apply(this, arguments);
      try { if (r && r.ok && r.doctor && /^(demo_login|doctor_face_login|doctor_login)$/.test(action)) sessionStorage.setItem('nhw_doc_info', JSON.stringify({ name: r.doctor.name, facility: r.doctor.facility_name, gov: r.doctor.governorate, spec: r.doctor.specialty })); } catch (e) {}
      return r;
    };
  }
  function docInfo() {
    var d = {}; try { d = JSON.parse(sessionStorage.getItem('nhw_doc_info') || '{}'); } catch (e) {}
    if (!d.name) { var a = (typeof APP_STATE !== 'undefined' && APP_STATE) || {}; var x = a.active_doctor || (a.doctors && a.doctors[0]) || {}; d = { name: x.name || '', facility: x.facility_name || '', gov: x.governorate || '' }; }
    return d;
  }
  function patient(id) { var ps = (typeof APP_STATE !== 'undefined' && APP_STATE && APP_STATE.patients) || []; return ps.filter(function (p) { return p.id === id; })[0]; }
  var sel = null, lastRx = '';
  function css() {
    var s = document.createElement('style'); s.id = 'nhw-rx-css';
    s.textContent = '#x-rx-btn{margin-top:.55rem}#nhw-rx-modal .rx-grid>div{display:flex;flex-direction:column;gap:.2rem}#nhw-rx-modal .rx-grid input,#nhw-rx-modal .rx-med input{width:100%;min-width:0}#nhw-rx-modal .rx-med{padding-bottom:.5rem;border-bottom:1px dashed rgba(127,127,127,.35)}#nhw-rx-modal .modal-card{max-width:560px;width:calc(100vw - 20px);max-height:90vh;overflow-y:auto;background-color:rgba(255,255,255,.95)!important}html[data-theme="dark"] #nhw-rx-modal .modal-card{background-color:rgba(16,22,20,.95)!important}#nhw-rx-modal .rx-grid{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;margin-bottom:.7rem}#nhw-rx-modal .rx-grid label{font-size:.78rem;color:var(--text-muted)}#nhw-rx-modal .rx-ro{background:rgba(127,127,127,.12)!important}#nhw-rx-modal .rx-med{display:grid;grid-template-columns:1fr 1fr auto;gap:.4rem;margin-bottom:.4rem;align-items:center}#nhw-rx-modal .rx-actions{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem}#nhw-rx-modal .rx-actions .btn{flex:1 1 auto}@media(max-width:520px){#nhw-rx-modal .rx-grid{grid-template-columns:1fr}#nhw-rx-modal .rx-med{grid-template-columns:1fr auto}#nhw-rx-modal .rx-med .rx-dose{grid-column:1/2}}' +
      '#nhw-rx-print{display:none}@media print{body>*:not(#nhw-rx-print){display:none!important}#nhw-rx-print{display:block!important;position:static;color:#000;background:#fff;font-family:inherit;padding:18mm 16mm;min-height:250mm;box-sizing:border-box}#nhw-rx-print .rxp-top{text-align:center;border-bottom:2px solid #2e6650;padding-bottom:10px;margin-bottom:16px}#nhw-rx-print .rxp-site{font-size:26px;font-weight:800;color:#2e6650}#nhw-rx-print .rxp-fac{font-size:15px;margin-top:4px}#nhw-rx-print .rxp-title{font-size:18px;font-weight:700;margin:10px 0}#nhw-rx-print .rxp-meta{font-size:14px;margin:4px 0}#nhw-rx-print ol{font-size:17px;line-height:2;padding-inline-start:26px}#nhw-rx-print .rxp-bottom{position:fixed;bottom:16mm;left:16mm;right:16mm;border-top:1px solid #444;padding-top:10px;display:flex;justify-content:space-between;gap:20px;font-size:15px;font-weight:700}}';
    document.head.appendChild(s);
  }
  function modal() {
    var m = document.getElementById('nhw-rx-modal'); if (m) return m;
    m = document.createElement('div'); m.id = 'nhw-rx-modal'; m.className = 'modal-backdrop';
    m.addEventListener('click', function (e) { if (e.target === m) m.classList.remove('open'); });
    document.body.appendChild(m); return m;
  }
  function medRow(n, d) {
    return '<div class="rx-med"><input class="form-control rx-name" placeholder="' + esc(t('medname')) + '" value="' + esc(n || '') + '"><input class="form-control rx-dose" placeholder="' + esc(t('dose')) + '" value="' + esc(d || '') + '"><button type="button" class="btn btn-soft btn-sm rx-del">' + esc(t('del')) + '</button></div>';
  }
  function open() {
    var p = patient(sel); if (!p) { return; }
    lastRx = '';
    var m = modal(), dir = L() === 'en' ? 'ltr' : 'rtl';
    var al = [].concat(p.allergies || []).join(', ') || t('none'), ch = [].concat(p.chronic_diseases || []).join(', ') || t('none');
    function ro(label, v) { if (!v || v === t('none')) return ''; return '<div><label>' + esc(label) + '</label><input class="form-control rx-ro" readonly value="' + esc(v || t('none')) + '"></div>'; }
    m.innerHTML = '<div class="modal-card" dir="' + dir + '"><div class="modal-header"><div class="card-title" style="margin:0">' + esc(t('title')) + '</div><button type="button" class="close-btn" id="rx-x" aria-label="' + esc(t('close')) + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div style="font-weight:700;margin:.6rem 0 .4rem">' + esc(t('patient')) + '</div><div class="rx-grid">' + ro(t('name'), p.full_name) + ro(t('nid'), p.national_id) + ro(t('phone'), p.phone) + ro(t('blood'), p.blood_type) + ro(t('allergies'), al === t('none') ? '' : al) + ro(t('chronic'), ch === t('none') ? '' : ch) + '</div>' +
      '<div class="form-group"><label>' + esc(t('diag')) + '</label><input class="form-control" id="rx-diag" placeholder="' + esc(t('diagph')) + '"></div>' +
      '<div style="font-weight:700;margin:.5rem 0 .4rem">' + esc(t('meds')) + '</div><div id="rx-meds">' + medRow() + '</div>' +
      '<button type="button" class="btn btn-soft btn-sm" id="rx-add">' + esc(t('add')) + '</button>' +
      '<div class="rx-actions"><button type="button" class="btn btn-primary" id="rx-save">' + esc(t('save')) + '</button><button type="button" class="btn btn-outline" id="rx-print">' + esc(t('print')) + '</button></div></div>';
    m.classList.add('open');
    m.querySelector('#rx-x').onclick = function () { m.classList.remove('open'); };
    m.querySelector('#rx-add').onclick = function () { m.querySelector('#rx-meds').insertAdjacentHTML('beforeend', medRow()); };
    m.querySelector('#rx-meds').addEventListener('click', function (e) { if (e.target.classList.contains('rx-del')) { var rows = m.querySelectorAll('.rx-med'); if (rows.length > 1) e.target.closest('.rx-med').remove(); else { e.target.closest('.rx-med').querySelectorAll('input').forEach(function (i) { i.value = ''; }); } } });
    m.querySelector('#rx-save').onclick = save;
    m.querySelector('#rx-print').onclick = print;
  }
  function collect() {
    var m = modal(), meds = [];
    m.querySelectorAll('.rx-med').forEach(function (r) { var n = r.querySelector('.rx-name').value.trim(), d = r.querySelector('.rx-dose').value.trim(); if (n) meds.push({ name: n, dosage: d || '-' }); });
    return { diagnosis: (m.querySelector('#rx-diag').value || '').trim(), medications: meds };
  }
  async function save() {
    var c = collect(); if (!c.diagnosis || !c.medications.length) return toast(t('needs'));
    var btn = document.getElementById('rx-save'); btn.disabled = true;
    try {
      var d = docInfo();
      var res = await window.apiRequest('issue_rx', { patient_id: sel, diagnosis: c.diagnosis, medications: c.medications, doctor_otp: undefined });
      if (!res || !res.ok) { toast((res && res.message) || t('fail')); return; }
      lastRx = res.rx_number || ''; toast(t('saved') + lastRx);
      if (res.safety_warnings && res.safety_warnings.length) toast(t('warn') + res.safety_warnings.join('، '));
      if (res.data && typeof APP_STATE !== 'undefined') APP_STATE = res.data;
    } catch (e) { toast(t('fail')); } finally { btn.disabled = false; }
  }
  function print() {
    var c = collect(), p = patient(sel) || {}, d = docInfo(), ar = L() === 'ar';
    if (!c.medications.length) return toast(t('needs'));
    var el = document.getElementById('nhw-rx-print'); if (!el) { el = document.createElement('div'); el.id = 'nhw-rx-print'; document.body.appendChild(el); }
    el.setAttribute('dir', ar ? 'rtl' : 'ltr');
    var today = new Date().toLocaleDateString(ar ? 'ar-EG' : 'en-GB');
    el.innerHTML = '<div class="rxp-top"><div class="rxp-site">' + esc(t('site')) + '</div>' + (d.facility ? '<div class="rxp-fac">' + esc(d.facility) + '</div>' : '') + '</div>' +
      '<div class="rxp-title">' + esc(t('rx')) + (lastRx ? ' — ' + esc(lastRx) : '') + '</div>' +
      '<div class="rxp-meta"><b>' + esc(t('date')) + ':</b> ' + esc(today) + '</div>' +
      (c.diagnosis ? '<div class="rxp-meta"><b>' + esc(t('diag')) + ':</b> ' + esc(c.diagnosis) + '</div>' : '') +
      '<ol>' + c.medications.map(function (x) { return '<li><b>' + esc(x.name) + '</b>' + (x.dosage && x.dosage !== '-' ? ' — ' + esc(x.dosage) : '') + '</li>'; }).join('') + '</ol>' +
      '<div class="rxp-bottom"><span>' + esc(t('patientL')) + ': ' + esc(p.full_name || '') + '</span><span>' + esc(t('doctor')) + ': ' + esc(d.name || '') + '</span></div>';
    window.print();
  }
  function showBtn() {
    var host = document.getElementById('x-pl-sel'); if (!host) return;
    var b = document.getElementById('x-rx-btn');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'x-rx-btn'; b.className = 'btn btn-primary btn-sm'; b.onclick = open; host.parentNode.insertBefore(b, host.nextSibling); }
    b.textContent = t('btn'); b.style.display = '';
  }
  function init() {
    hook(); css();
    document.addEventListener('click', function (e) { var id = e.target && e.target.getAttribute && e.target.getAttribute('data-pid'); if (id) { sel = id; setTimeout(showBtn, 0); } });
    setInterval(function () { var b = document.getElementById('x-rx-btn'); if (b) b.textContent = t('btn'); }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
