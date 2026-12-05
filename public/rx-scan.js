/* rx-scan.js: prescription photo -> medicines table via Gemini (doctor page, approved doctors) */
(function () {
  'use strict';
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var busy = false, lastMeds = [];

  function mount() {
    var form = document.getElementById('issue-rx-form');
    if (!form || document.getElementById('rx-scan-box')) return;
    var box = document.createElement('div'); box.id = 'rx-scan-box'; box.className = 'rx-scan-box';
    box.innerHTML =
      '<div class="rx-scan-head"><b>قراءة روشتة ورقية بالذكاء الاصطناعي</b><small>صوّر الروشتة وستتحول إلى جدول: الدواء، لإيه، والحالات التي يعالجها.</small></div>' +
      '<input type="file" id="rx-scan-file" accept="image/*" capture="environment" hidden>' +
      '<button type="button" class="btn btn-outline" id="rx-scan-btn" style="width:100%">تصوير / رفع صورة الروشتة</button>' +
      '<div id="rx-scan-result" style="margin-top:10px"></div>';
    form.parentNode.insertBefore(box, form);
    document.getElementById('rx-scan-btn').onclick = function () { document.getElementById('rx-scan-file').click(); };
    document.getElementById('rx-scan-file').onchange = onFile;
  }

  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1280, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
      };
      img.onerror = reject; img.src = url;
    });
  }

  async function onFile(e) {
    var f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f || busy) return;
    var doc = (typeof APP_STATE !== 'undefined' && APP_STATE && (APP_STATE.active_doctor || (APP_STATE.doctors || [])[0])) || null;
    if (!doc || !doc.doctor_otp) { showToast('سجّل دخول الطبيب أولاً.'); return; }
    busy = true;
    var out = document.getElementById('rx-scan-result');
    out.innerHTML = '<p class="scan-hint">جاري قراءة الروشتة بالذكاء الاصطناعي...</p>';
    try {
      var b64 = await shrink(f);
      var res = await apiRequest('analyze_prescription', { doctor_otp: doc.doctor_otp, image: b64, mime: 'image/jpeg' });
      if (!res.ok) { out.innerHTML = '<p class="scan-hint">' + esc(res.message || 'تعذرت القراءة') + '</p>'; showToast(res.message || 'تعذرت القراءة'); return; }
      lastMeds = res.medicines || [];
      if (!lastMeds.length) { out.innerHTML = '<p class="scan-hint">لم يتم العثور على أدوية واضحة في الصورة. حاول بصورة أوضح.</p>'; return; }
      out.innerHTML =
        '<table class="rx-scan-table"><thead><tr><th>الدواء</th><th>الجرعة</th><th>لإيه</th><th>يعالج</th></tr></thead><tbody>' +
        lastMeds.map(function (m) { return '<tr><td><b>' + esc(m.name) + '</b></td><td>' + esc(m.dosage || '—') + '</td><td>' + esc(m.purpose || '—') + '</td><td>' + esc(m.conditions || '—') + '</td></tr>'; }).join('') +
        '</tbody></table>' +
        '<button type="button" class="btn btn-primary" id="rx-scan-add" style="width:100%;margin-top:8px">إضافة الأدوية إلى الروشتة الحالية</button>';
      document.getElementById('rx-scan-add').onclick = addAll;
    } catch (err) { out.innerHTML = '<p class="scan-hint">تعذرت قراءة الصورة.</p>'; }
    finally { busy = false; }
  }

  function addAll() {
    if (!lastMeds.length) return;
    if (typeof draftMeds === 'undefined' || typeof renderDraftMedsList !== 'function') { showToast('افتح جلسة معاينة أولاً.'); return; }
    lastMeds.forEach(function (m) { draftMeds.push({ name: m.name + (m.purpose ? ' (' + m.purpose + ')' : ''), dosage: m.dosage || 'حسب الروشتة', time: '09:00', duration: '7 أيام' }); });
    renderDraftMedsList();
    showToast('تمت إضافة ' + lastMeds.length + ' دواء إلى الروشتة.');
    document.getElementById('rx-scan-result').innerHTML = '';
    lastMeds = [];
  }

  var t = setInterval(function () { if (document.getElementById('issue-rx-form')) { clearInterval(t); mount(); } }, 300);
  window.addEventListener('pagehide', function () { clearInterval(t); });
})();
