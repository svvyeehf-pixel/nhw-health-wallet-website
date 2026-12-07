/* enroll.js: patient-side opt-in card for the emergency face scan (patient.html) */
(function () {
  'use strict';
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var busy = false;

  function mount() {
    var host = document.getElementById('tab-dashboard');
    if (!host || document.getElementById('face-card')) return;
    var card = document.createElement('section'); card.id = 'face-card'; card.className = 'card face-card';
    host.appendChild(card); render();
  }
  function patient() { return typeof getActivePatient === 'function' ? getActivePatient() : null; }
  function render() {
    var card = document.getElementById('face-card'); if (!card || busy) return;
    var p = patient(); if (!p) { card.innerHTML = ''; return; }
    var on = !!(p.face_enrolled || (p.face && p.face.consent));
    var key = p.id + '|' + on + '|' + (document.documentElement.lang || '') + '|' + (document.documentElement.dir || '');
    if (card.dataset.key === key && card.innerHTML) return;
    card.dataset.key = key;
    card.innerHTML =
      '<h2 class="card-title">المسح السريع للطوارئ بالوجه</h2>' +
      '<p class="scan-hint">طبيب معتمد يتعرف عليك بمسح وجهك في الطوارئ ويرى بياناتك الحيوية. يُحفظ رقم التعريف فقط (لا صورة)، وكل اطلاع يُسجَّل، ويمكنك الإلغاء في أي وقت.</p>' +
      '<p><span class="face-badge ' + (on ? 'on' : 'off') + '">' + (on ? 'مفعّل' : 'غير مفعّل') + '</span></p>' +
      (on ? '<button class="btn btn-outline" id="face-revoke" type="button" style="width:100%">إلغاء التفعيل وحذف بصمة الوجه</button>' :
        '<label class="face-consent"><input type="checkbox" id="face-consent"><span>أوافق صراحةً على استخدام بصمة وجهي للاطلاع على بياناتي الطبية الحيوية في حالات الطوارئ فقط.</span></label>' +
        '<div class="face-preview" id="face-preview" hidden><video id="face-video" playsinline muted></video></div>' +
        '<div class="face-msg" id="face-msg"></div>' +
        '<button class="btn btn-primary" id="face-enroll" type="button" style="width:100%">تفعيل بالكاميرا الأمامية</button>');
    var en = document.getElementById('face-enroll'); if (en) en.onclick = enroll;
    var rv = document.getElementById('face-revoke'); if (rv) rv.onclick = revoke;
  }
  var msg = function (t) { var m = document.getElementById('face-msg'); if (m) m.textContent = t; };

  function otpFor(p) { return (p.otp && p.otp.code) || ''; }

  async function enroll() {
    var p = patient(); if (!p || busy) return;
    if (!document.getElementById('face-consent').checked) { showToast('يجب الموافقة الصريحة أولاً.'); return; }
    if (!NHWFace.available()) { showToast('هذا الجهاز لا يدعم الكاميرا.'); return; }
    busy = true; var btn = document.getElementById('face-enroll'); btn.disabled = true;
    try {
      msg('جاري تجهيز نموذج التعرف على الوجه...'); await NHWFace.loadModels();
      var prev = document.getElementById('face-preview'); prev.hidden = false;
      msg('جاري تشغيل الكاميرا...'); await NHWFace.startCamera(document.getElementById('face-video'));
      var list = [], t0 = Date.now();
      while (list.length < 5 && Date.now() - t0 < 25000) {
        var r = await NHWFace.detect(document.getElementById('face-video'));
        if (r) { list.push(r.descriptor); msg('ثبّت وجهك داخل الإطار (' + list.length + '/5)'); } else msg('لا يوجد وجه واضح. قرّب وجهك من الكاميرا');
        await new Promise(function (ok) { setTimeout(ok, 350); });
      }
      NHWFace.stopCamera();
      if (list.length < 5) { msg('لم يتم التقاط وجه واضح. حاول بإضاءة أفضل.'); return; }
      var res = await apiRequest('enroll_face', { patient_id: p.id, credential: otpFor(p), consent: true, descriptor: NHWFace.average(list) });
      if (!res.ok) { msg(res.message || 'تعذر التفعيل'); return; }
      APP_STATE = res.data; showToast('تم تفعيل المسح السريع بالوجه.');
    } catch (e) { NHWFace.stopCamera(); msg(NHWFace.errorText(e)); }
    finally { busy = false; var fc0 = document.getElementById('face-card'); if (fc0) fc0.dataset.key = ''; if (document.getElementById('face-card') && /تم تفعيل|مفعّل/.test(document.getElementById('face-card').textContent) === false) {} var pp = patient(); if (pp && (pp.face_enrolled || pp.face)) render(); else { var b = document.getElementById('face-enroll'); if (b) b.disabled = false; } }
  }
  async function revoke() {
    var p = patient(); if (!p || busy) return;
    var res = await apiRequest('revoke_face', { patient_id: p.id, credential: otpFor(p) });
    if (!res.ok) { showToast(res.message || 'تعذر الإلغاء'); return; }
    APP_STATE = res.data; showToast('تم إلغاء المسح السريع وحذف بصمة الوجه.'); render();
  }

  var waitState = setInterval(function () { if (typeof APP_STATE !== 'undefined' && APP_STATE && document.getElementById('tab-dashboard')) { clearInterval(waitState); mount(); } }, 200);
  var re = setInterval(function () { if (document.getElementById('face-card') && !busy) render(); }, 1500);
  window.addEventListener('pagehide', function () { clearInterval(re); if (window.NHWFace) NHWFace.stopCamera(); });
})();
