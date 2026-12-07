/* face-local.js: offline (no server) implementation of the face actions, same contract as the backend */
(function () {
  'use strict';
  var TH = 0.5, MARGIN = 0.04;
  var now = function () { var d = new Date(); var p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  var valid = function (d) { return Array.isArray(d) && d.length === 128 && d.every(function (x) { return typeof x === 'number' && isFinite(x) && Math.abs(x) < 10; }); };
  var dist = function (a, b) { var t = 0; for (var i = 0; i < 128; i++) { var x = a[i] - b[i]; t += x * x; } return Math.sqrt(t); };
  function summary(p) {
    return { id: p.id, full_name: p.full_name, age: p.age || '', blood_type: p.blood_type, phone: p.phone, governorate: p.governorate,
      allergies: p.allergies || [], chronic_diseases: p.chronic_diseases || [],
      medications: (p.medications || []).map(function (m) { return { name: m.name, dosage: m.dosage }; }),
      lab_results: (p.records || []).filter(function (r) { return /تحاليل|معمل/.test((r.type || '') + (r.title || '')); }).slice(0, 5).map(function (r) { return { date: r.date, title: r.title, facility: r.facility, details: r.details }; }),
      recent_records: (p.records || []).slice(0, 3).map(function (r) { return { date: r.date, type: r.type, title: r.title }; }) };
  }
  window.nhwLocalExtra = function (action, i, store, save) {
    i = i || {};
    var find = function (id) { return (store.patients || []).find(function (p) { return p.id === id; }); };
    if (action === 'enroll_face' || action === 'revoke_face') {
      var p = find(i.patient_id); if (!p) return { ok: false, message: 'المريض غير موجود.' };
      var cred = String(i.credential || '').trim();
      if (!cred || !((p.otp && p.otp.code === cred && (action === 'revoke_face' || p.otp.active)) || p.national_id === cred)) return { ok: false, message: 'أدخل كود التحقق الحالي للمريض لتأكيد الهوية.' };
      p.audit_logs = p.audit_logs || [];
      if (action === 'enroll_face') {
        if (i.consent !== true) return { ok: false, message: 'يجب موافقة المريض الصريحة لتفعيل المسح السريع.' };
        if (!valid(i.descriptor)) return { ok: false, message: 'بصمة الوجه غير صالحة.' };
        p.face = { descriptor: i.descriptor, consent: true, enrolled_at: now() }; p.face_enrolled = true;
        p.audit_logs.unshift({ datetime: now(), doctor: 'المريض نفسه', doctor_otp: '—', governorate: p.governorate, facility: 'تطبيق المحفظة', auth_method: 'كود المريض', action: 'تفعيل المسح السريع بالوجه للطوارئ (بموافقة المريض)' });
      } else {
        delete p.face; p.face_enrolled = false;
        p.audit_logs.unshift({ datetime: now(), doctor: 'المريض نفسه', doctor_otp: '—', governorate: p.governorate, facility: 'تطبيق المحفظة', auth_method: 'كود المريض', action: 'إلغاء المسح السريع بالوجه وحذف بصمة الوجه' });
      }
      save(store); return { ok: true, data: store };
    }
    if (action === 'face_scan') {
      var doc = (store.doctors || []).find(function (d) { return d.doctor_otp && d.doctor_otp === String(i.doctor_otp || '').trim(); });
      if (!doc) return { ok: false, message: 'كود الطبيب / المسعف غير صحيح.' };
      if (doc.status !== 'معتمد') return { ok: false, message: 'الحساب لم يُعتمد بعد، المسح السريع للأطباء المعتمدين فقط.' };
      if (!valid(i.descriptor)) return { ok: false, message: 'بصمة الوجه غير صالحة.' };
      var ranked = (store.patients || []).filter(function (p) { return p.face && p.face.consent && p.face.descriptor; }).map(function (p) { return { p: p, d: dist(p.face.descriptor, i.descriptor) }; }).sort(function (a, b) { return a.d - b.d; });
      if (!ranked.length || ranked[0].d > TH || (ranked[1] && ranked[1].d - ranked[0].d < MARGIN)) return { ok: true, matched: false, message: 'لا يوجد تطابق مع أي مشترك مفعّل للمسح السريع.' };
      var m = ranked[0].p; m.audit_logs = m.audit_logs || [];
      m.audit_logs.unshift({ datetime: now(), doctor: doc.name, doctor_otp: doc.doctor_otp, governorate: doc.governorate, facility: doc.facility_name, auth_method: 'مسح وجه طارئ (بموافقة مسبقة)', action: 'اطلاع طارئ على البيانات الحيوية بالمسح السريع' });
      save(store);
      return { ok: true, matched: true, confidence: Math.round(Math.max(0, 1 - ranked[0].d) * 100), patient: summary(m) };
    }
    if (action === 'barcode_scan') {
      var dc = (store.doctors || []).find(function (d) { return d.doctor_otp && d.doctor_otp === String(i.doctor_otp || '').trim(); });
      if (!dc) return { ok: false, message: 'كود الطبيب / المسعف غير صحيح.' };
      if (dc.status !== 'معتمد') return { ok: false, message: 'الحساب لم يُعتمد بعد، المسح للأطباء المعتمدين فقط.' };
      var bp = find(String(i.patient_id || '').toUpperCase());
      if (!bp) return { ok: true, matched: false, message: 'الباركود غير مسجل في المحفظة.' };
      bp.audit_logs = bp.audit_logs || [];
      bp.audit_logs.unshift({ datetime: now(), doctor: dc.name, doctor_otp: dc.doctor_otp, governorate: dc.governorate, facility: dc.facility_name, auth_method: 'مسح باركود/سوار', action: 'اطلاع طارئ على البيانات الحيوية بمسح الباركود' });
      save(store);
      return { ok: true, matched: true, confidence: 100, patient: summary(bp) };
    }
    return null;
  };
})();
