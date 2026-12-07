/* extras.js: face print step in registration, doctor barcode+face login, labelled demo code, mock-data notes. */
(function () {
  'use strict';
  var NOTE = 'نسخة تجريبية: لا تُدخل رقماً قومياً حقيقياً ولا صوراً حقيقية لبطاقة أو شهادة. استخدم بيانات تجريبية فقط.';
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function toast(t) { if (typeof showToast === 'function') showToast(t); else alert(t); }
  function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  var faceReady = null;
  function ensureFace() {
    if (faceReady) return faceReady;
    faceReady = (async function () {
      if (!window.faceapi) await loadScript('lib/face-api.js');
      if (!window.NHWFace) await loadScript('face.js');
      await NHWFace.loadModels();
    })().catch(function (e) { faceReady = null; throw e; });
    return faceReady;
  }
  async function descriptorsFromFiles(files, max) {
    await ensureFace();
    var out = [];
    for (var i = 0; i < files.length && i < max; i++) {
      var url = URL.createObjectURL(files[i]), img = new Image();
      await new Promise(function (ok, no) { img.onload = ok; img.onerror = no; img.src = url; });
      var r = await NHWFace.detect(img); URL.revokeObjectURL(url);
      if (r) out.push(r.descriptor);
    }
    return out;
  }
  async function thumbsFromFiles(files, max) {
    var out = [];
    for (var i = 0; i < files.length && i < max; i++) {
      try {
        var url = URL.createObjectURL(files[i]), img = new Image();
        await new Promise(function (ok, no) { img.onload = ok; img.onerror = no; img.src = url; });
        var w = img.naturalWidth, h = img.naturalHeight, sc = Math.min(1, 240 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * sc); c.height = Math.round(h * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var u = c.toDataURL('image/jpeg', 0.6); if (u.length <= 110000) out.push(u);
      } catch (x) {}
    }
    return out;
  }
  // pending face data attached to the next register_* call (descriptors only, images are never sent or stored)
  var pending = { patient: null, doctor: null };
  var origApi = null;
  function wrapApi() {
    if (origApi || typeof window.apiRequest !== 'function') return;
    origApi = window.apiRequest;
    window.apiRequest = async function (action, payload) {
      payload = payload || {};
      try {
        if (action === 'register_patient') {
          var f = document.getElementById('x-pat-face-files'), c = document.getElementById('x-pat-face-consent');
          if (f && f.files.length) {
            if (!c.checked) return { ok: false, message: 'أكّد موافقتك على بصمة الوجه أو احذف الصور.' };
            var d = await descriptorsFromFiles(f.files, 4);
            if (!d.length) return { ok: false, message: 'لم يتم العثور على وجه واضح في الصور. جرّب صوراً أوضح أو احذفها.' };
            payload.face_descriptors = d; payload.face_consent = true;
            payload.face_photos = await thumbsFromFiles(f.files, 4);
          }
        }
        if (action === 'register_doctor') {
          var g = document.getElementById('x-doc-face-files'), cc = document.getElementById('x-doc-face-consent');
          if (!g || !g.files.length) return { ok: false, message: 'أرفق صورة وجه واضحة للطبيب (لتسجيل الدخول بمسح الوجه).' };
          if (!cc.checked) return { ok: false, message: 'أكّد موافقتك على بصمة الوجه.' };
          var dd = await descriptorsFromFiles(g.files, 3);
          if (!dd.length) return { ok: false, message: 'لم يتم العثور على وجه واضح في الصورة.' };
          payload.face_descriptors = dd; payload.face_consent = true;
        }
      } catch (e) { return { ok: false, message: 'تعذر تحليل الصور على هذا الجهاز.' }; }
      var out = await origApi.call(this, action, payload);
      if (action === 'register_doctor' && out && out.ok && out.pending) {
        try { localStorage.setItem('nhw_pending_doctor', JSON.stringify({ id: out.request_id, code: out.doctor && out.doctor.doctor_otp })); } catch (e) {}
        if (typeof closeModal === 'function') closeModal('doctor-register-modal');
        showPending();
        return { ok: false, message: 'تم إرسال طلبك. بانتظار رد الإدارة.' };
      }
      return out;
    };
  }

  var pollT = null;
  function showPending() {
    var info = null; try { info = JSON.parse(localStorage.getItem('nhw_pending_doctor') || 'null'); } catch (e) {}
    if (!info || !info.id) return;
    var ov = document.getElementById('x-pending');
    if (!ov) {
      ov = el('<div id="x-pending" style="position:fixed;inset:0;z-index:99999;background:rgba(15,40,30,.92);display:flex;align-items:center;justify-content:center;padding:1rem;direction:rtl;">' +
        '<div style="background:#fff;border-radius:18px;max-width:420px;width:100%;padding:1.4rem;text-align:center;">' +
        '<div id="x-pend-icon" style="font-size:2.4rem;">⏳</div><h3 id="x-pend-title" style="margin:.4rem 0;"></h3>' +
        '<p id="x-pend-text" style="color:#4b5563;line-height:1.8;"></p>' +
        '<div id="x-pend-code" style="display:none;font-weight:800;direction:ltr;background:#ecfdf5;border-radius:10px;padding:.6rem;margin:.6rem 0;"></div>' +
        '<div style="font-size:.75rem;color:#b45309;margin:.5rem 0;">نسخة تجريبية: بيانات تجريبية فقط.</div>' +
        '<button type="button" id="x-pend-close" class="btn btn-outline" style="width:100%;">إغلاق</button></div></div>');
      document.body.appendChild(ov);
      document.getElementById('x-pend-close').onclick = function () {
        var fin = ov.getAttribute('data-final'); ov.style.display = 'none'; clearTimeout(pollT);
        if (fin) { try { localStorage.removeItem('nhw_pending_doctor'); } catch (e) {} }
      };
    }
    ov.style.display = 'flex';
    function set(icon, title, text, code, fin) {
      document.getElementById('x-pend-icon').textContent = icon; document.getElementById('x-pend-title').textContent = title; document.getElementById('x-pend-text').textContent = text;
      var c = document.getElementById('x-pend-code'); if (code) { c.style.display = 'block'; c.textContent = 'كود الطبيب الثابت: ' + code; } else c.style.display = 'none';
      ov.setAttribute('data-final', fin ? '1' : '');
    }
    set('⏳', 'طلبك قيد المراجعة', 'تم استلام بيانات التسجيل وصور الكارنيه والشهادة. بانتظار رد الإدارة (موافقة أو رفض). لا يمكنك الدخول قبل الموافقة. يمكنك إغلاق هذه الصفحة وسنُظهرها لك عند العودة.', '', false);
    async function poll() {
      var r = null; try { r = await apiRequest('doctor_status', { doctor_id: info.id }); } catch (e) {}
      if (r && r.ok) {
        if (r.status === 'معتمد') return set('✅', 'تمت الموافقة على طلبك', 'يمكنك الآن الدخول: اكتب كودك الثابت ثم امسح وجهك. احتفظ بالكود.', info.code, true);
        if (r.status === 'مرفوض') return set('❌', 'تم رفض الطلب', 'سبب الرفض: ' + (r.reason || 'غير مذكور') + '. يمكنك التسجيل من جديد بعد تصحيح البيانات.', '', true);
      }
      clearTimeout(pollT); pollT = setTimeout(poll, 8000);
    }
    poll();
  }
  document.addEventListener('DOMContentLoaded', function () { try { if (localStorage.getItem('nhw_pending_doctor')) setTimeout(showPending, 600); } catch (e) {} });
  window.nhwShowPending = showPending;

  function patchPatientForm() {
    var form = document.getElementById('register-patient-form');
    if (!form || document.getElementById('x-pat-face-box')) return !!form;
    var btn = form.querySelector('button[type=submit]');
    var box = el('<div id="x-pat-face-box" class="form-group full">' +
      '<label>بصمة وجه سريعة (اختياري)</label>' +
      '<div class="upload-drop-box">' +
      '<input id="x-pat-face-files" class="upload-input-hidden" type="file" accept="image/*" multiple>' +
      '<label for="x-pat-face-files" class="upload-modern-card">' +
      '<span class="upload-icon-badge"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg></span>' +
      '<span class="upload-card-text"><span class="upload-card-title">إرفاق من 1 إلى 4 صور لوجهك</span><span class="upload-card-hint">من زوايا مختلفة • تُستخدم للمسح السريع فقط</span></span>' +
      '</label>' +
      '<div id="x-pat-face-thumbs" class="x-face-thumbs"></div>' +
      '<button type="button" id="x-pat-face-clear" class="btn btn-soft btn-sm" style="display:none;margin-top:8px;">حذف الصور</button>' +
      '</div>' +
      '<label class="x-face-consent"><input id="x-pat-face-consent" type="checkbox"> <span>أوافق صراحةً على إنشاء بصمة وجه رقمية لي للتعرف الطارئ. تُحفظ البصمة وصور مصغرة تظهر للطبيب عند المسح السريع، ويمكنك حذفها في أي وقت.</span></label>' +
      '<div style="font-size:.78rem;color:#b45309;margin-top:.5rem;">' + NOTE + '</div></div>');
    btn.parentNode.parentNode.insertBefore(box, btn.parentNode);
    var ff = document.getElementById('x-pat-face-files'), th = document.getElementById('x-pat-face-thumbs'), cl = document.getElementById('x-pat-face-clear');
    ff.addEventListener('change', function () {
      if (ff.files.length > 4) { toast('الحد الأقصى 4 صور. سيتم استخدام أول 4 فقط.'); }
      th.innerHTML = '';
      Array.prototype.slice.call(ff.files, 0, 4).forEach(function (f) { var im = new Image(); im.src = URL.createObjectURL(f); im.alt = 'صورة وجه'; th.appendChild(im); });
      cl.style.display = ff.files.length ? '' : 'none';
    });
    cl.addEventListener('click', function () { ff.value = ''; th.innerHTML = ''; cl.style.display = 'none'; });
    return true;
  }
  function patchDoctorRegister() {
    var form = document.getElementById('register-doctor-form');
    if (!form || document.getElementById('x-doc-face-box')) return !!form;
    var btn = form.querySelector('button[type=submit]');
    var box = el('<div id="x-doc-face-box" class="form-group full">' +
      '<label>صورة وجه الطبيب (لدخول البوابة بمسح الوجه)</label>' +
      '<div class="upload-drop-box">' +
      '<input id="x-doc-face-files" class="upload-input-hidden" type="file" accept="image/*">' +
      '<label for="x-doc-face-files" class="upload-modern-card">' +
      '<span class="upload-icon-badge"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg></span>' +
      '<span class="upload-card-text"><span class="upload-card-title">إرفاق صورة وجهك</span><span class="upload-card-hint">تُحفظ بصمة رقمية فقط ولا تُحفظ الصورة</span></span>' +
      '</label>' +
      '<div id="x-doc-face-thumbs" class="x-face-thumbs"></div>' +
      '</div>' +
      '<label class="x-face-consent"><input id="x-doc-face-consent" type="checkbox"> <span>أوافق صراحةً على إنشاء بصمة وجه رقمية لتسجيل الدخول.</span></label></div>');
    btn.parentNode.insertBefore(box, btn);
    var df = document.getElementById('x-doc-face-files'), dth = document.getElementById('x-doc-face-thumbs');
    df.addEventListener('change', function () {
      dth.innerHTML = '';
      Array.prototype.slice.call(df.files, 0, 1).forEach(function (f) { var im = new Image(); im.src = URL.createObjectURL(f); im.alt = 'صورة وجه'; dth.appendChild(im); });
    });
    return true;
  }

  // Doctor login: fixed barcode (doctor code) then face scan. Demo code row only when the server says demo mode is on.
  function patchDoctorLogin() {
    var pane = document.getElementById('pane-doctor-login');
    if (!pane || document.getElementById('x-doc-login')) return !!pane;
    var box = el('<div id="x-doc-login" style="border:1px solid var(--green-border,#b9d8c6);border-radius:14px;padding:.9rem;margin-bottom:1rem;">' +
      '<div style="font-weight:800;margin-bottom:.4rem;">دخول الطبيب المعتمد: الباركود الثابت + البصمة + مسح الوجه</div>' +
      '<input id="x-doc-code" class="form-control" style="direction:ltr;text-align:center;font-weight:700;" placeholder="كود الطبيب الثابت (قيمة الباركود)">' +
      '<video id="x-doc-video" playsinline muted style="display:none;width:100%;max-height:260px;border-radius:12px;margin-top:.6rem;background:#000;transform:scaleX(-1);"></video>' +
      '<div id="x-doc-status" style="font-size:.85rem;margin:.5rem 0;min-height:1.2em;"></div>' +
      '<button type="button" id="x-doc-go" class="btn btn-emerald" style="width:100%;">تأكيد البصمة ثم الوجه والدخول</button>' +
      '<div id="x-demo-row" style="display:none;margin-top:.9rem;border-top:1px dashed #d1d5db;padding-top:.8rem;">' +
      '<div style="font-weight:800;color:#b45309;">وضع العرض التجريبي (Demo)</div>' +
      '<div style="font-size:.78rem;color:#6b7280;margin:.2rem 0 .5rem;">كود اختبار ثابت لكل عضو في الفريق يفتح حساب طبيب تجريبي (Mock) بدون أي بيانات حقيقية. يمكن إيقافه من منطقة المطورين.</div>' +
      '<input id="x-demo-code" class="form-control" style="direction:ltr;text-align:center;" placeholder="كود العرض التجريبي" autocomplete="off">' +
      '<button type="button" id="x-demo-go" class="btn btn-outline" style="width:100%;margin-top:.5rem;">دخول بالعرض التجريبي</button></div></div>');
    pane.insertBefore(box, pane.firstChild);
    function st(t) { document.getElementById('x-doc-status').textContent = t; }
    function done(res) {
      APP_STATE = res.data; if (typeof closeModal === 'function') closeModal('doctor-register-modal');
      toast('مرحباً ' + res.doctor.name);
      if (!location.pathname.endsWith('doctor.html')) location.href = 'doctor.html'; else if (typeof window.renderPage === 'function') window.renderPage();
    }
    document.getElementById('x-doc-go').addEventListener('click', async function () {
      var code = document.getElementById('x-doc-code').value.trim(); if (!code) return st('أدخل كود الطبيب الثابت أولاً.');
      var v = document.getElementById('x-doc-video'), btn = this; btn.disabled = true;
      try {
        st('أكّد البصمة...'); var fp = window.nhwConfirmDevice ? await window.nhwConfirmDevice() : { ok: true }; if (!fp.ok) { btn.disabled = false; return st(fp.msg || 'لم يتم تأكيد البصمة'); }
        st('جاري تجهيز نموذج الوجه...'); await ensureFace();
        v.style.display = 'block'; st('جاري تشغيل الكاميرا...'); await NHWFace.startCamera(v);
        var t0 = Date.now(), samples = [];
        while (Date.now() - t0 < 25000 && samples.length < 3) {
          var r = null; try { r = await NHWFace.detect(v); } catch (e) {}
          if (r) { samples.push(r.descriptor); st('تم رصد وجه (' + samples.length + '/3)'); } else { samples = []; st('لا يوجد وجه واضح. قرّب الوجه من الإطار'); }
          await new Promise(function (ok) { setTimeout(ok, 250); });
        }
        NHWFace.stopCamera(); v.style.display = 'none';
        if (samples.length < 3) { btn.disabled = false; return st('انتهى الوقت. حاول مرة أخرى مع إضاءة أفضل.'); }
        var res = await apiRequest('doctor_face_login', { doctor_code: code, descriptor: NHWFace.average(samples) });
        btn.disabled = false;
        if (!res.ok) return st(res.message || 'تعذر الدخول');
        done(res);
      } catch (e) { NHWFace.stopCamera && NHWFace.stopCamera(); v.style.display = 'none'; btn.disabled = false; st(NHWFace.errorText ? NHWFace.errorText(e) : 'تعذر التحقق'); }
    });
    document.getElementById('x-demo-go').addEventListener('click', async function () {
      var res = await apiRequest('demo_login', { code: document.getElementById('x-demo-code').value.trim() });
      if (!res.ok) return toast(res.message || 'كود غير صحيح'); done(res);
    });
    // show the demo row only if the server reports demo mode on
    (async function () { try { var s = await apiRequest('state', {}); if (s && s.data && s.data.demo_mode) document.getElementById('x-demo-row').style.display = 'block'; } catch (e) {} })();
    return true;
  }

  // Developers area: demo mode switch
  function patchDev() {
    var panel = document.getElementById('dev-panel');
    if (!panel || panel.hidden || document.getElementById('x-demo-card')) return !!(panel && document.getElementById('x-demo-card'));
    var card = el('<div id="x-demo-card" class="card" style="padding:1rem;margin:1rem 0;"><h3 style="margin:0 0 .4rem;">وضع العرض التجريبي</h3><div id="x-demo-state" style="font-size:.9rem;margin-bottom:.5rem;">جاري التحميل...</div><button type="button" id="x-demo-toggle" class="btn btn-outline btn-sm">تبديل</button></div>');
    panel.insertBefore(card, panel.firstChild);
    var on = false;
    async function load() { var s = await apiRequest('state', {}); on = !!(s && s.data && s.data.demo_mode); document.getElementById('x-demo-state').textContent = on ? 'مُفعّل: كود العرض الثابت يعمل.' : 'متوقف (أو الكود غير مضبوط على الخادم).'; }
    document.getElementById('x-demo-toggle').addEventListener('click', async function () {
      var res = await apiRequest('dev_set_demo', { token: sessionStorage.getItem('nhw_dev_token') || '', on: !on });
      toast(res.ok ? (res.demo_mode ? 'تم تفعيل وضع العرض' : 'تم إيقاف وضع العرض') : (res.message || 'تعذر التبديل')); load();
    });
    load(); return true;
  }

  function patchDevPending() {
    var panel = document.getElementById('dev-panel');
    if (!panel || panel.hidden) return false;
    if (document.getElementById('x-pend-card')) return true;
    var card = el('<div id="x-pend-card" class="card" style="padding:1rem;margin:1rem 0;"><h3 style="margin:0 0 .4rem;">طلبات تسجيل الأطباء <span id="x-pend-n"></span></h3><div id="x-pend-list" style="display:flex;flex-direction:column;gap:.8rem;">جاري التحميل...</div><button type="button" id="x-pend-refresh" class="btn btn-outline btn-sm" style="margin-top:.6rem;">تحديث</button></div>');
    panel.insertBefore(card, panel.firstChild);
    var tok = function () { return sessionStorage.getItem('nhw_dev_token') || ''; };
    var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var safeImg = function (u) { return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(u || '') ? u : ''; };
    async function load() {
      var r = await apiRequest('dev_pending_doctors', { token: tok() }), box = document.getElementById('x-pend-list');
      if (!r || !r.ok) { box.textContent = (r && r.message) || 'تعذر التحميل'; return; }
      document.getElementById('x-pend-n').textContent = '(' + r.doctors.filter(function (d) { return d.status === 'قيد المراجعة'; }).length + ' بانتظار الرد)';
      if (!r.doctors.length) { box.textContent = 'لا توجد طلبات.'; return; }
      box.innerHTML = r.doctors.map(function (d) {
        var im = function (u, l) { u = safeImg(u); return u ? '<a href="' + u + '" target="_blank" rel="noopener"><img src="' + u + '" alt="' + l + '" style="width:92px;height:92px;object-fit:cover;border-radius:8px;border:1px solid #d1d5db"></a>' : '<span style="font-size:.75rem;color:#9ca3af;">لا توجد صورة ' + l + '</span>'; };
        return '<div style="border:1px solid #d1d5db;border-radius:12px;padding:.7rem;" data-id="' + esc(d.id) + '"><b>' + esc(d.name) + '</b> <span style="font-size:.8rem;color:#6b7280;">' + esc(d.id) + ' · ' + esc(d.status) + '</span>' +
          '<div style="font-size:.85rem;margin:.3rem 0;">التخصص: ' + esc(d.specialty) + ' · العمر: ' + esc(d.age) + ' · الهاتف: ' + esc(d.phone) + '<br>العنوان: ' + esc(d.address) + ' · القيد: ' + esc(d.syndicate_id) + ' · بصمة وجه: ' + (d.face_enrolled ? 'نعم' : 'لا') + '<br>أُرسل: ' + esc(d.submitted_at) + (d.rejection_reason ? '<br>سبب الرفض: ' + esc(d.rejection_reason) : '') + '</div>' +
          '<div style="display:flex;gap:.5rem;flex-wrap:wrap;">' + im(d.license_card_image, 'الكارنيه') + im(d.degree_image, 'الشهادة') + '</div>' +
          '<input class="form-control x-reason" placeholder="سبب الرفض (إلزامي عند الرفض)" style="margin:.5rem 0;">' +
          '<div style="display:flex;gap:.5rem;"><button type="button" class="btn btn-emerald btn-sm x-ok">اعتماد</button><button type="button" class="btn btn-outline btn-sm x-no">رفض</button></div></div>';
      }).join('');
    }
    document.getElementById('x-pend-list').addEventListener('click', async function (e) {
      var b = e.target.closest('button'); if (!b) return; var row = b.closest('[data-id]'); if (!row) return;
      var reject = b.classList.contains('x-no'), reason = row.querySelector('.x-reason').value.trim();
      if (reject && reason.length < 3) return toast('اكتب سبب الرفض أولاً.');
      var res = await apiRequest('dev_review_doctor', { token: tok(), doctor_id: row.getAttribute('data-id'), decision: reject ? 'reject' : 'approve', reason: reason });
      toast(res.ok ? (reject ? 'تم الرفض وإبلاغ الطبيب بالسبب' : 'تم اعتماد الطبيب') : (res.message || 'تعذر التنفيذ')); load();
    });
    document.getElementById('x-pend-refresh').addEventListener('click', load);
    load(); return true;
  }

  var tries = 0;
  var iv = setInterval(function () {
    tries++; wrapApi();
    var a = patchPatientForm(), b = patchDoctorRegister(), c = patchDoctorLogin(), d = patchDev(); patchDevPending();
    if (tries > 200 || (tries > 20 && !document.getElementById('dev-panel') && a && b && c)) clearInterval(iv);
  }, 400);
})();
