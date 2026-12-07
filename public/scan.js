/* scan.js: emergency face scan page (authorized doctor/responder, consented patients only) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var doctorOtp = '', running = false, timer = null;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var setStatus = function (t) { $('scan-status').textContent = t; };

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof initSideDrawer === 'function') initSideDrawer();
    if (typeof apiRequest === 'function') apiRequest('state').then(function (r) { if (r.ok) APP_STATE = r.data; });
    $('scan-auth-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = $('scan-doctor-otp').value.trim();
      var res = await apiRequest('doctor_login', { syndicate_id: v });
      if (!res.ok) return showToast('كود الطبيب غير صحيح.');
      if (res.doctor.status !== 'معتمد') return showToast('الحساب لم يُعتمد بعد، المسح السريع للأطباء المعتمدين فقط.');
      if (!res.master && !res.doctor.demo && String(res.doctor.doctor_otp) !== v) return showToast('أدخل كود الطبيب وليس رقم القيد.');
      doctorOtp = v; $('scan-auth').hidden = true;
      showToast('مرحباً ' + res.doctor.name);
      var mode = $('scan-mode');
      if (mode) { mode.hidden = false; } else { $('scan-cam').hidden = false; prepare(); }
    });
    $('scan-start').addEventListener('click', start);
    $('scan-stop').addEventListener('click', function () { stop('تم إيقاف المسح'); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop('تم إيقاف الكاميرا'); });
    window.addEventListener('pagehide', function () { NHWFace.stopCamera(); });
  });

  async function prepare() {
    if (!NHWFace.available()) { setStatus('هذا الجهاز لا يدعم الكاميرا'); $('scan-start').disabled = true; return; }
    setStatus('جاري تجهيز نموذج التعرف على الوجه...');
    $('scan-start').disabled = true;
    try { await NHWFace.loadModels(); setStatus('اضغط ابدأ المسح'); } catch (e) { setStatus(NHWFace.errorText(e)); return; }
    $('scan-start').disabled = false;
  }

  async function start() {
    if (running) return;
    $('scan-result').hidden = true; $('scan-result').classList.remove('show');
    $('scan-start').disabled = true; setStatus('جاري تشغيل الكاميرا...');
    try { await NHWFace.startCamera($('scan-video')); } catch (e) { setStatus(NHWFace.errorText(e)); $('scan-start').disabled = false; return; }
    running = true; $('scan-start').hidden = true; $('scan-stop').hidden = false;
    var oval = $('scan-oval'); oval.className = 'scan-oval scanning'; setStatus('جاري البحث عن وجه...');
    var t0 = Date.now(), samples = [];
    (async function loop() {
      if (!running) return;
      if (Date.now() - t0 > 25000) return stop('انتهى الوقت. حاول مرة أخرى مع إضاءة أفضل.');
      var r = null;
      try { r = await NHWFace.detect($('scan-video')); } catch (e) { setStatus('خطأ في التعرف: ' + ((e && (e.name || e.message)) || '')); timer = setTimeout(loop, 500); return; }
      if (!running) return;
      if (!r) { samples = []; setStatus('لا يوجد وجه واضح. قرّب الوجه من الإطار'); }
      else {
        samples.push(r.descriptor); setStatus('تم رصد وجه... ثبّت الوضع (' + samples.length + '/3)');
        if (samples.length >= 3) {
          var avg = NHWFace.average(samples); running = false; NHWFace.stopCamera();
          setStatus('جاري المطابقة...');
          var res = await apiRequest('face_scan', { doctor_otp: doctorOtp, descriptor: avg });
          if (res && res.ok && res.matched) {
            setStatus('تم العثور على تطابق. أكّد هويتك ببصمة/وجه الهاتف...');
            var bio = await confirmDevice();
            if (!bio.ok) { var o = $('scan-oval'); o.className = 'scan-oval nomatch'; setStatus(bio.msg); $('scan-start').hidden = false; $('scan-start').disabled = false; $('scan-stop').hidden = true; showToast(bio.msg); return; }
          }
          return show(res);
        }
      }
      timer = setTimeout(loop, 250);
    })();
  }

  // Phone biometric (fingerprint / face unlock, or the phone PIN as fallback) confirms the person holding the device.
  // It only runs in the Android app; on the website there is no phone biometric, so it is skipped.
  async function confirmDevice() {
    var C = window.Capacitor, B = C && C.Plugins && C.Plugins.BiometricAuthNative;
    if (!(C && C.isNativePlatform && C.isNativePlatform()) || !B) return { ok: true, skipped: true };
    try {
      await B.internalAuthenticate({ reason: 'تأكيد هوية مستخدم الجهاز لفتح ملف المريض', androidTitle: 'المحفظة الصحية القومية', androidSubtitle: 'أكّد هويتك لفتح الملف الطبي', cancelTitle: 'إلغاء', allowDeviceCredential: true, androidConfirmationRequired: false, maxAttempts: 3 });
      return { ok: true };
    } catch (e) {
      var code = e && (e.code || e.message) || '';
      if (/biometryNotEnrolled|passcodeNotSet|noDeviceCredential/i.test(code)) return { ok: false, msg: 'فعّل بصمة أو قفل شاشة على الهاتف لاستخدام هذه الخطوة.' };
      return { ok: false, msg: 'لم يتم تأكيد هوية مستخدم الجهاز. لن يُعرض الملف.' };
    }
  }

  function stop(msg) {
    running = false; clearTimeout(timer); NHWFace.stopCamera();
    $('scan-oval').className = 'scan-oval'; $('scan-start').hidden = false; $('scan-start').disabled = false; $('scan-stop').hidden = true;
    setStatus(msg || 'اضغط ابدأ المسح');
  }

  function card(p, opt) {
    opt = opt || {};
    var chips = function (a, cls) { return a && a.length ? '<div class="sr-chips">' + a.map(function (x) { return '<span class="sr-chip ' + (cls || '') + '">' + esc(x) + '</span>'; }).join('') + '</div>' : '<span class="sr-sub">لا يوجد</span>'; };
    var tel = String(p.phone || '').replace(/[^0-9+]/g, '');
    var ec = p.emergency_contact || {}, etel = String(ec.phone || '').replace(/[^0-9+]/g, '');
    return '<div class="sr-card">' +
      '<div class="sr-head">' + (p.photo ? '<img class="sr-photo" alt="" src="' + esc(p.photo) + '">' : '') + '<div class="sr-id"><div class="sr-name">' + esc(p.full_name) + '</div><div class="sr-sub">' + esc(p.id) + (p.age ? ' · ' + esc(p.age) + ' سنة' : '') + (p.governorate ? ' · ' + esc(p.governorate) : '') + '</div></div>' +
      '<div class="sr-blood"><small>فصيلة الدم</small>' + esc(p.blood_type) + '</div></div>' +
      '<div class="sr-emerg">بيانات طوارئ فقط</div>' +
      (p.photos && p.photos.length > 1 ? '<div class="sr-photos">' + p.photos.map(function (u) { return '<img alt="" src="' + esc(u) + '">'; }).join('') + '</div>' : '') +
      '<div class="sr-sec"><h4>الحساسية</h4>' + chips(p.allergies, 'warn') + '</div>' +
      '<div class="sr-sec"><h4>الأمراض المزمنة</h4>' + chips(p.chronic_diseases) + '</div>' +
      (p.blood_card ? '<div class="sr-sec"><h4>كارت الدم</h4><span class="sr-sub">' + esc(p.blood_card.card_no || '') + (p.blood_card.donor ? ' · متبرع' : '') + (p.blood_card.last_donation ? ' · آخر تبرع ' + esc(p.blood_card.last_donation) : '') + '</span></div>' : '') +
      (p.address ? '<div class="sr-sec"><h4>العنوان</h4><span class="sr-sub">' + esc(p.address) + '</span></div>' : '') +
      '<div class="sr-sec"><h4>جهة اتصال الطوارئ</h4><span class="sr-sub">' + ((ec.name || ec.phone) ? esc(ec.name || '') + (ec.phone ? ' · <span dir="ltr">' + esc(ec.phone) + '</span>' : '') : 'غير مسجلة') + '</span></div>' +
      (etel ? '<a class="btn btn-primary sr-call" href="tel:' + esc(etel) + '">اتصال بجهة الطوارئ</a>' : (tel ? '<a class="btn btn-primary sr-call" href="tel:' + esc(tel) + '">اتصال بالمريض</a>' : '')) +
      '</div>';
  }

  function show(res) {
    var box = $('scan-result'), oval = $('scan-oval');
    $('scan-start').hidden = false; $('scan-start').disabled = false; $('scan-start').textContent = 'مسح جديد'; $('scan-stop').hidden = true;
    if (!res.ok) { oval.className = 'scan-oval nomatch'; setStatus(res.message || 'تعذر المسح'); showToast(res.message || 'تعذر المسح'); return; }
    if (!res.matched) {
      oval.className = 'scan-oval nomatch'; setStatus('لا يوجد تطابق');
      box.innerHTML = '<div class="sr-none"><h3>لا يوجد تطابق</h3><p class="sr-sub">' + esc(res.message) + '</p></div>';
    } else {
      oval.className = 'scan-oval found'; setStatus('تم التعرف على المريض (' + res.confidence + '%)');
      box.innerHTML = card(res.patient) + '<p class="sr-note">سُجّل هذا الاطلاع في سجل وصول المريض باسم الطبيب.</p>';
    }
    box.hidden = false; void box.offsetWidth; box.classList.add('show');
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Search by name (2+ letters, live). Arabic variants and diacritics are handled by the server.
  function initNameSearch() {
    var mn = $('mode-name'); if (!mn) return;
    var timer2 = null, seq = 0;
    mn.addEventListener('click', function () { $('scan-mode').hidden = true; $('scan-name').hidden = false; $('name-q').focus(); });
    $('name-back').addEventListener('click', function () { $('scan-name').hidden = true; $('scan-mode').hidden = false; });
    $('name-q').addEventListener('input', function () {
      clearTimeout(timer2); var q = this.value.trim(), box = $('name-results');
      if (q.length < 2) { box.innerHTML = '<p class="sr-sub">اكتب حرفين على الأقل.</p>'; return; }
      timer2 = setTimeout(async function () {
        var my = ++seq; var res = await apiRequest('name_search', { doctor_otp: doctorOtp, query: q });
        if (my !== seq) return;
        if (!res.ok) { box.innerHTML = '<p class="sr-sub">' + esc(res.message || 'تعذر البحث') + '</p>'; return; }
        box.innerHTML = res.results.length ? res.results.map(function (p) { return card(p); }).join('') + '<p class="sr-note">سُجّل هذا الاطلاع في سجل وصول كل مريض باسم الطبيب.</p>' : '<p class="sr-sub">لا توجد نتائج مطابقة.</p>';
      }, 280);
    });
  }
  document.addEventListener('DOMContentLoaded', initNameSearch);

  window.__nhwScan = { show: show, otp: function () { return doctorOtp; }, face: function () { $('scan-cam').hidden = false; prepare(); } };
})();
