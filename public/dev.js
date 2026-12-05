/* dev.js: developers-only area (team code login, API stats, Gemini key storage) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var token = '';
  try { token = sessionStorage.getItem('nhw_dev_token') || ''; } catch (e) {}

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof initSideDrawer === 'function') initSideDrawer();
    $('dev-auth-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var res = await apiRequest('dev_login', { code: $('dev-code').value.trim() });
      if (!res.ok) return showToast(res.message || 'تعذر الدخول');
      token = res.token; try { sessionStorage.setItem('nhw_dev_token', token); } catch (e2) {}
      showPanel();
    });
    $('dev-gemini-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var res = await apiRequest('set_gemini_key', { token: token, key: $('dev-gemini-key').value.trim() });
      showToast(res.message || (res.ok ? 'تم الحفظ' : 'تعذر الحفظ'));
      if (res.ok) { $('dev-gemini-key').value = ''; refresh(); }
    });
    $('dev-add-form').addEventListener('submit', addPatient);
    if (token) showPanel();
  });

  async function addPatient(e) {
    e.preventDefault();
    var msg = function (t) { $('da-msg').textContent = t; };
    if (!$('da-consent').checked) return msg('يجب تأكيد موافقة صاحب الصورة.');
    var f = $('da-photo').files[0]; if (!f) return msg('اختر صورة.');
    try {
      msg('جاري تحميل نموذج الوجه...'); await NHWFace.loadModels();
      var img = new Image(); var url = URL.createObjectURL(f);
      await new Promise(function (ok, no) { img.onload = ok; img.onerror = no; img.src = url; });
      msg('جاري تحليل الصورة...');
      var r = await NHWFace.detect(img);
      var cv = document.createElement('canvas'), sc = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight)); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); var photo = cv.toDataURL('image/jpeg', 0.72); URL.revokeObjectURL(url);
      if (!r) return msg('لم يتم العثور على وجه واضح في الصورة. جرّب صورة أوضح.');
      var res = await apiRequest('dev_add_patient', { token: token, full_name: $('da-name').value.trim(), phone: $('da-phone').value.trim(), address: $('da-address').value.trim(), blood_type: $('da-blood').value.trim().toUpperCase(), chronic_diseases: $('da-chronic').value.trim(), allergies: $('da-allergy').value.trim(), blood_card_no: $('da-card').value.trim(), consent: true, descriptor: r.descriptor, photo: photo });
      if (!res.ok) return msg(res.message || 'تعذرت الإضافة');
      msg('تمت الإضافة: ' + res.id); $('dev-add-form').reset(); refresh();
    } catch (err) { msg(NHWFace.errorText ? NHWFace.errorText(err) : 'تعذر التحليل'); }
  }

  async function showPanel() {
    $('dev-auth').hidden = true; $('dev-panel').hidden = false;
    var base = (typeof window !== 'undefined' && window.NHW_SERVER_URL) ? String(window.NHW_SERVER_URL).replace(/\/+$/, '') : location.origin;
    $('dev-api-url').textContent = base + '/php/api.php?action=...';
    try { $('dev-qr').innerHTML = renderInternalQrSvg(base + '/php/api.php', 132); } catch (e) {}
    refresh();
  }
  async function refresh() {
    var res = await apiRequest('dev_stats', { token: token });
    if (!res.ok) { showToast(res.message || 'انتهت الجلسة'); $('dev-auth').hidden = false; $('dev-panel').hidden = true; return; }
    var st = res.stats, rows = [
      ['المرضى المسجلون', st.patients], ['الأطباء', st.doctors + ' (معتمد: ' + st.approved_doctors + ')'],
      ['الروشتات الصادرة', st.prescriptions], ['المعاينات الموثقة', st.examinations],
      ['عمليات المسح', st.scans], ['مدة التشغيل', Math.floor(st.uptime_sec / 60) + ' دقيقة'],
      ['وقت الخادم', st.server_time], ['إصدار الخادم', st.version]
    ];
    $('dev-stats').innerHTML = rows.map(function (r) { return '<div class="dev-stat"><small>' + esc(r[0]) + '</small><b>' + esc(r[1]) + '</b></div>'; }).join('');
    $('dev-gemini-status').textContent = st.gemini_configured ? 'المفتاح محفوظ على الخادم. قراءة الروشتات بالذكاء الاصطناعي جاهزة.' : 'لا يوجد مفتاح بعد. احفظ مفتاح AI Studio المجاني هنا ليعمل تحليل الروشتات.';
    var ov = await apiRequest('dev_overview', { token: token });
    if (ov.ok) {
      $('dev-who').textContent = 'قاعدة البيانات (عرض الطبيب) · ' + ov.developer;
      $('dev-db').innerHTML = '<h4>المرضى (' + ov.patients.length + ')</h4>' + ov.patients.map(function (p) {
        var bc = p.blood_card || {};
        return '<div class="dev-log"><b>' + esc(p.full_name) + '</b> · ' + esc(p.id) + ' · ' + esc(p.blood_type) + (p.face_enrolled ? ' · وجه مفعّل' : '') + '<br><small>' + esc(p.phone) + ' · ' + esc(p.address || p.governorate) + '<br>أمراض: ' + esc((p.chronic_diseases || []).join('، ') || 'لا يوجد') + ' · حساسية: ' + esc((p.allergies || []).join('، ') || 'لا يوجد') + '<br>كارت الدم: ' + esc(bc.card_no || '—') + '</small></div>';
      }).join('') + '<h4>الأطباء (' + ov.doctors.length + ')</h4>' + ov.doctors.map(function (d) { return '<div class="dev-log"><b>' + esc(d.name) + '</b> · ' + esc(d.specialty) + '<br><small>' + esc(d.facility_name) + ' · ' + esc(d.status) + '</small></div>'; }).join('');
    }
    var ch = await apiRequest('dev_changes', { token: token });
    $('dev-changes').innerHTML = ch.ok && ch.changes.length ? ch.changes.map(function (c) { return '<div class="dev-log"><b>' + esc(c.actor) + '</b> · ' + esc(c.action) + (c.target ? ' · ' + esc(c.target) : '') + '<br><small>' + esc(c.datetime) + '</small></div>'; }).join('') : '<p class="scan-hint">لا توجد تعديلات بعد.</p>';
    var logs = res.scan_logs || [];
    $('dev-scans').innerHTML = logs.length ? logs.map(function (l) { return '<div class="dev-log"><b>' + esc(l.doctor) + '</b> · ' + esc(l.result) + (l.patient_id ? ' · ' + esc(l.patient_id) : '') + '<br><small>' + esc(l.datetime) + '</small></div>'; }).join('') : '<p class="scan-hint">لا توجد عمليات مسح بعد.</p>';
  }
})();
