/**
 * api.js — طبقة الربط المركزية (PHP API + وضع محلي متكامل)
 * يدعم: دخول المريض بـ OTP، تسجيل طبيب بـ OTP ثابت، التحقق المزدوج Dual-OTP، وسجل المعاينات للأدمن
 */

const API_URL = (typeof window !== 'undefined' && window.NHW_SERVER_URL) ? String(window.NHW_SERVER_URL).replace(/\/+$/, '') + '/php/api.php' : 'php/api.php';
const LOCAL_KEY = 'nhw_local_store_v11';

const FALLBACK_SEED = {
  active_patient_id: 'PAT-1002',
  patients: [
    {
      id: 'PAT-1001',
      full_name: 'عمرو خالد حمزة',
      national_id: '30000000000001',
      phone: '01000000001',
      relation: 'مريض مستقل',
      blood_type: 'O+',
      governorate: 'دمياط',
      allergies: ['البنسلين', 'السلفا'],
      chronic_diseases: ['ضغط الدم المرتفع'],
      otp: { code: '663923', expires_at: '30 دقيقة', active: true },
      alert_settings: { lead_minutes: 15, sms_whatsapp: true, notify_companion: true, upcoming_visit: true, file_access_alert: true },
      glucose_readings: [
        { id: 'GLU-101', datetime: '2026-11-27 08:30', value: 108, context: 'صائم', status: 'طبيعي', sms_sent: false }
      ],
      medications: [
        { id: 'MED-1', name: 'كونكور 5 مجم (Concor 5mg)', dosage: 'قرص واحد صباحاً', time: '08:00', duration: 'مستمر', source: 'روشتة طبيب', taken_today: false },
        { id: 'MED-2', name: 'فيتامين د3 1000 وحدة', dosage: 'كبسولة بعد الغداء', time: '14:00', duration: '30 يوماً', source: 'إضافة شخصية', taken_today: true }
      ],
      records: [
        { id: 'REC-101', date: '2026-11-18', type: 'روشتة إلكترونية', title: 'متابعة ضغط الدم (ICD-10: I10)', governorate: 'دمياط', facility: 'مستشفى دمياط العام', doctor: 'د. هشام فؤاد رزق', details: 'كونكور 5 مجم — قرص يومياً صباحاً.' },
        { id: 'REC-102', date: '2026-11-10', type: 'تحاليل معملية', title: 'صورة دم كاملة ووظائف كلى', governorate: 'دمياط', facility: 'معمل المختبر — فرع دمياط', doctor: 'د. منى خالد الشاذلي', details: 'النتائج ضمن المعدل الطبيعي.' }
      ],
      audit_logs: [
        { datetime: '2026-11-18 11:20', doctor: 'د. هشام فؤاد رزق', doctor_otp: '321468', governorate: 'دمياط', facility: 'مستشفى دمياط العام', auth_method: 'Dual-OTP (طبيب + مريض)', action: 'فتح السجل ومعاينة المريض' }
      ]
    },
    {
      id: 'PAT-1002',
      full_name: 'دينا سامح رشاد',
      national_id: '30000000000002',
      phone: '01000000002',
      relation: 'أم (مرافق عائلي)',
      blood_type: 'A+',
      governorate: 'دمياط',
      allergies: ['الأسبرين'],
      chronic_diseases: ['السكري من النوع الثاني', 'خشونة المفاصل'],
      otp: { code: '819736', expires_at: '30 دقيقة', active: true },
      alert_settings: { lead_minutes: 30, sms_whatsapp: true, notify_companion: true, upcoming_visit: true, file_access_alert: true },
      glucose_readings: [
        { id: 'GLU-201', datetime: '2026-11-27 09:00', value: 162, context: 'بعد الأكل بساعتين', status: 'طبيعي', sms_sent: false }
      ],
      medications: [
        { id: 'MED-3', name: 'أنسولين لانتوس (Lantus Insulin)', dosage: '16 وحدة قبل النوم', time: '22:00', duration: 'مستمر', source: 'روشتة طبيب', taken_today: false },
        { id: 'MED-4', name: 'جلوكوفاج 1000 مجم', dosage: 'قرص بعد العشاء', time: '20:00', duration: 'مستمر', source: 'روشتة طبيب', taken_today: false }
      ],
      records: [
        { id: 'REC-201', date: '2026-11-12', type: 'روشتة إلكترونية', title: 'متابعة السكري وجرعة الأنسولين (ICD-10: E11)', governorate: 'الدقهلية', facility: 'مستشفى المنصورة الجامعي', doctor: 'د. منى خالد الشاذلي', details: 'أنسولين لانتوس 16 وحدة ليلاً + جلوكوفاج 1000 مجم.' }
      ],
      audit_logs: [
        { datetime: '2026-11-12 13:10', doctor: 'د. منى خالد الشاذلي', doctor_otp: '993563', governorate: 'الدقهلية', facility: 'مستشفى المنصورة الجامعي', auth_method: 'Dual-OTP (طبيب + مريض)', action: 'معاينة السجل وتجديد روشتة الأنسولين' }
      ]
    }
  ],
  sms_logs: [
    { id: 'SMS-1001', datetime: '2026-11-27 11:30', patient_id: 'PAT-1002', phone: '01000000002', channel: 'SMS (هواتف قديمة وذكية)', type: 'تذكير جرعة أنسولين', message: 'تذكير المحفظة الصحية: موعد جرعة أنسولين لانتوس (16 وحدة) الساعة 22:00.', delivery_status: 'تم الإرسال' }
  ],
  examination_logs: [
    { id: 'EXM-501', datetime: '2026-11-18 11:20', doctor_name: 'د. هشام فؤاد رزق', doctor_otp: '272951', patient_name: 'عمرو خالد حمزة', patient_otp: '817560', governorate: 'دمياط', facility: 'مستشفى دمياط العام', summary: 'دخل د. هشام فؤاد رزق لمعاينة ملف عمرو خالد حمزة' },
    { id: 'EXM-502', datetime: '2026-11-12 13:10', doctor_name: 'د. منى خالد الشاذلي', doctor_otp: '480635', patient_name: 'دينا سامح رشاد', patient_otp: '817839', governorate: 'الدقهلية', facility: 'مستشفى المنصورة الجامعي', summary: 'دخلت د. منى خالد الشاذلي لمعاينة ملف دينا سامح رشاد' }
  ],
  active_doctor: {
    id: 'DOC-301', name: 'د. هشام فؤاد رزق', name_en: 'Dr. Hisham Fouad Rizk', specialty: 'استشاري الباطنة والقلب', specialty_en: 'Internal Medicine & Cardiology Consultant', governorate_en: 'Damietta', facility_en: 'Damietta General Hospital', syndicate_id: 'EG-MED-10001',
    doctor_otp: '705232', avatar: 'assets/doc-1.jpg', status: 'معتمد', governorate: 'دمياط',
    facility_type: 'مستشفى حكومي', facility_name: 'مستشفى دمياط العام',
    documents: { national_id: 'موثق', graduation_cert: 'موثق', syndicate_card: 'موثق' }
  },
  doctors: [
    { id: 'DOC-301', name: 'د. هشام فؤاد رزق', name_en: 'Dr. Hisham Fouad Rizk', specialty: 'استشاري الباطنة والقلب', specialty_en: 'Internal Medicine & Cardiology Consultant', governorate_en: 'Damietta', facility_en: 'Damietta General Hospital', syndicate_id: 'EG-MED-10001', doctor_otp: '792820', avatar: 'assets/doc-1.jpg', governorate: 'دمياط', facility_type: 'مستشفى حكومي', facility_name: 'مستشفى دمياط العام', status: 'معتمد', documents: { national_id: '28504111200319', graduation_cert: 'طب المنصورة 2010', syndicate_card: 'كارنيه #10001' } },
    { id: 'DOC-302', name: 'د. منى خالد الشاذلي', name_en: 'Dr. Mona Khaled El-Shazly', specialty: 'أخصائي الغدد الصماء والسكري', specialty_en: 'Endocrinology & Diabetes Specialist', governorate_en: 'Dakahlia', facility_en: 'Mansoura University Hospital', syndicate_id: 'EG-MED-10002', doctor_otp: '102761', avatar: 'assets/doc-2.jpg', governorate: 'الدقهلية', facility_type: 'مستشفى حكومي', facility_name: 'مستشفى المنصورة الجامعي', status: 'معتمد', documents: { national_id: '29009221300412', graduation_cert: 'طب القاهرة 2014', syndicate_card: 'كارنيه #10002' } },
    { id: 'DOC-303', name: 'د. أيمن صلاح فهمي', name_en: 'Dr. Ayman Salah Fahmy', specialty: 'أخصائي الصدر والحساسية', specialty_en: 'Pulmonology & Allergy Specialist', governorate_en: 'Cairo', facility_en: 'Al-Shifa Specialized Clinic', syndicate_id: 'EG-MED-10003', doctor_otp: '612490', avatar: 'assets/doc-3.jpg', governorate: 'القاهرة', facility_type: 'عيادة خاصة', facility_name: 'عيادة الشفاء التخصصية', status: 'معتمد', documents: { national_id: '29307150101894', graduation_cert: 'طب عين شمس 2017', syndicate_card: 'كارنيه #10003' } }
  ],
  issued_prescriptions: [
    { rx_number: 'RX-2026-901', date: '2026-11-18', patient_name: 'عمرو خالد حمزة', governorate: 'دمياط', facility: 'مستشفى دمياط العام', diagnosis: 'I10 — ارتفاع ضغط الدم الأساسي', medications: 'كونكور 5 مجم', sync_status: 'مُرحّلة للمحفظة' }
  ],
  epidemiological_alerts: [
    { icd10: 'J11 — الإنفلونزا الموسمية', governorate: 'القاهرة', cases_today: 142, trend: 'مرتفع', alert_level: 'تنبيه مبكر' },
    { icd10: 'I10 — ارتفاع ضغط الدم الأساسي', governorate: 'دمياط', cases_today: 58, trend: 'مستقر', alert_level: 'طبيعي' },
    { icd10: 'E11 — السكري من النوع الثاني', governorate: 'الدقهلية', cases_today: 84, trend: 'مستقر', alert_level: 'طبيعي' }
  ],
  facilities: [
    { name: 'مستشفى دمياط العام', type: 'مستشفى حكومي', governorate: 'دمياط', encryption: 'E2EE / TLS 1.3', status: 'متصل لحظياً' },
    { name: 'مستشفى المنصورة الجامعي', type: 'مستشفى حكومي', governorate: 'الدقهلية', encryption: 'E2EE / TLS 1.3', status: 'متصل لحظياً' },
    { name: 'معمل المختبر — فرع دمياط', type: 'معمل تحاليل خاص', governorate: 'دمياط', encryption: 'E2EE / TLS 1.3', status: 'متصل لحظياً' }
  ]
};

function getLocalStore() {
  const saved = localStorage.getItem(LOCAL_KEY);
  if (!saved) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(FALLBACK_SEED));
    return structuredClone(FALLBACK_SEED);
  }
  return JSON.parse(saved);
}

function saveLocalStore(data) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
}

// [TAG: JS-API-LOCAL-STORAGE]
async function apiRequest(action, payload = null, query = '') {
  try {
    let cred = ''; try { cred = sessionStorage.getItem('nhw_cred') || ''; } catch (e) {}
    let q = query || '';
    let body = payload;
    if (cred) {
      if (body) body = Object.assign({}, body, { credential: body.credential || cred });
      else q += (q ? '&' : '') + 'credential=' + encodeURIComponent(cred);
    }
    const url = `${API_URL}?action=${encodeURIComponent(action)}${q ? '&' + q : ''}`;
    const ctl = new AbortController(); const tmo = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(url, payload ? { signal: ctl.signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    } : { method: 'GET', signal: ctl.signal });
    clearTimeout(tmo);
    const text = await res.text();
    const json = JSON.parse(text);
    try {
      if (json && json.doctor && json.doctor.doctor_otp && (action === 'doctor_login' || action === 'demo_login' || action === 'doctor_face_login')) sessionStorage.setItem('nhw_cred', json.doctor.doctor_otp);
      if (json && json.patient && json.patient.otp && json.patient.otp.code && (action === 'patient_login_otp' || action === 'register_patient' || action === 'refresh_otp')) sessionStorage.setItem('nhw_cred', json.patient.otp.code);
      else if (json && json.data && Array.isArray(json.data.patients)) {
        const aid = sessionStorage.getItem('nhw_active_patient');
        const me = aid && json.data.patients.find((p) => p.id === aid);
        if (me && me.otp && me.otp.code) sessionStorage.setItem('nhw_cred', me.otp.code);
      }
    } catch (e) {}
    if (json.data && Array.isArray(json.data.patients) && json.data.patients.length) saveLocalStore(json.data);
    return json;
  } catch {
    return handleLocalFallback(action, payload, query);
  }
}

function handleLocalFallback(action, payload, query) {
  const store = getLocalStore();
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

  if (window.nhwLocalExtra) { const extra = window.nhwLocalExtra(action, payload, store, saveLocalStore); if (extra) return extra; }
  if (action === 'state') return { ok: true, data: store };

  if (action === 'register_patient') {
    const id = 'PAT-' + Math.floor(2000 + Math.random() * 7999);
    const refDoc = (payload.referring_doctor || '').trim();
    const rxImg = payload.prescription_image || '';
    const initRecords = [];
    if (rxImg) {
      initRecords.push({
        id: 'REC-' + Math.floor(1000 + Math.random() * 8999),
        date: nowStr.slice(0, 10),
        type: 'روشتة مرفوعة',
        title: refDoc ? `روشتة طبية من ${refDoc}` : 'روشتة طبية مرفوعة عند التسجيل',
        details: refDoc ? `دكتور المتابعة / المستشفى: ${refDoc}` : 'صورة روشتة مرفقة بواسطة المريض عند إنشاء المحفظة.',
        facility: refDoc || 'بوابة المريض',
        governorate: payload.governorate || 'القاهرة',
        doctor: refDoc || 'مرفق من المريض',
        image: rxImg
      });
    }
    const patient = {
      id, full_name: payload.full_name, age: payload.age || '', national_id: (payload.national_id || '').trim() || 'غير مسجل (اختياري)', phone: payload.phone || '01000000000',
      relation: payload.relation || 'مريض بمفرده', blood_type: payload.blood_type || 'O+', governorate: payload.governorate || 'القاهرة',
      referring_doctor: refDoc,
      prescription_image: rxImg,
      allergies: (payload.allergies || '').split(/[،,]/).map(s => s.trim()).filter(Boolean),
      chronic_diseases: (payload.chronic_diseases || '').split(/[،,]/).map(s => s.trim()).filter(Boolean),
      otp: { code: String(Math.floor(100000 + Math.random() * 900000)), expires_at: '30 دقيقة', active: true },
      alert_settings: { lead_minutes: 15, sms_whatsapp: true, notify_companion: true, upcoming_visit: true, file_access_alert: true },
      glucose_readings: [], medications: [], records: initRecords,
      audit_logs: [{ datetime: nowStr, doctor: 'النظام المشفر', doctor_otp: '—', governorate: payload.governorate, facility: 'التسجيل الذاتي', auth_method: 'تشفير طرفي', action: rxImg ? 'إنشاء محفظة صحية + رفع روشتة' : 'إنشاء محفظة صحية' }]
    };
    store.patients.push(patient);
    store.active_patient_id = id;
    saveLocalStore(store);
    return { ok: true, patient, data: store };
  }

  if (action === 'patient_login_otp') {
    const cred = (payload.credential || '').trim();
    const p = store.patients.find(x => x.national_id === cred || x.otp.code === cred);
    if (!p) return { ok: false, message: 'لم يتم العثور على مريض بهذا الكود أو الرقم القومي.' };
    store.active_patient_id = p.id;
    saveLocalStore(store);
    return { ok: true, patient: p, data: store };
  }

  if (action === 'doctor_login') {
    const syn = (payload.syndicate_id || '').trim().toLowerCase();
    const nid = (payload.national_id || '').trim().toLowerCase();
    const doc = store.doctors.find(d =>
      (syn && ((d.syndicate_id || '').toLowerCase() === syn || (d.doctor_otp || '').toLowerCase() === syn)) ||
      (nid && ((d.documents?.national_id || '').toLowerCase() === nid || (d.national_id || '').toLowerCase() === nid || (d.doctor_otp || '').toLowerCase() === nid))
    );
    if (!doc) return { ok: false, message: 'لم يتم العثور على طبيب بهذا الكارنيه أو الرقم القومي (استخدم كود العرض التجريبي).' };
    store.active_doctor = doc;
    saveLocalStore(store);
    return { ok: true, doctor: doc, data: store };
  }

  if (action === 'register_doctor') {
    const docOtp = String(Math.floor(100000 + Math.random() * 900000));
    const doc = {
      id: 'DOC-' + Math.floor(400 + Math.random() * 599),
      name: payload.name,
      phone: payload.phone || '',
      age: payload.age || '',
      address: payload.address || '',
      specialty: payload.specialty,
      syndicate_id: payload.syndicate_id,
      doctor_otp: docOtp,
      avatar: 'assets/doc-1.jpg',
      governorate: payload.governorate || payload.address || 'مصر',
      facility_type: payload.facility_type || 'عيادة / مستشفى',
      facility_name: payload.facility_name || payload.address || 'مسجل بالمنظومة',
      status: 'قيد المراجعة',
      documents: {
        national_id: payload.national_id || 'موثق',
        graduation_cert: payload.degree_image ? 'مرفق صورة شهادة الطب' : 'طب بشري',
        syndicate_card: `كارنيه #${payload.syndicate_id}`,
        degree_image: payload.degree_image || '',
        license_card_image: payload.license_card_image || ''
      }
    };
    store.doctors.push(doc);
    store.active_doctor = doc;
    saveLocalStore(store);
    return { ok: true, doctor: doc, data: store };
  }

  if (action === 'open_session') {
    const patientOtp = (payload.patient_otp || payload.otp || '').trim();
    const doctorOtp = (payload.doctor_otp || store.active_doctor?.doctor_otp || '').trim();
    const doc = store.doctors.find(d => d.doctor_otp === doctorOtp);
    if (!doc) return { ok: false, message: 'كود OTP الخاص بالطبيب غير صحيح (استخدم كود العرض التجريبي).' };
    const p = store.patients.find(x => (x.otp && x.otp.code === patientOtp) || x.id === patientOtp || x.national_id === patientOtp);
    if (!p) return { ok: false, message: 'كود OTP الخاص بالمريض غير صحيح أو منتهي الصلاحية.' };

    store.active_doctor = doc;
    p.audit_logs.unshift({
      datetime: nowStr, doctor: doc.name, doctor_otp: doctorOtp, governorate: doc.governorate,
      facility: doc.facility_name, auth_method: `Dual-OTP (طبيب ${doctorOtp} + مريض ${patientOtp})`,
      action: 'فتح جلسة معاينة طبية موثقة'
    });
    store.examination_logs = store.examination_logs || [];
    store.examination_logs.unshift({
      id: 'EXM-' + Math.floor(600 + Math.random() * 399),
      datetime: nowStr, doctor_name: doc.name, doctor_otp: doctorOtp,
      patient_name: p.full_name, patient_otp: patientOtp,
      governorate: doc.governorate, facility: doc.facility_name,
      summary: `دخل ${doc.name} لمعاينة ملف المريض ${p.full_name}`
    });
    saveLocalStore(store);
    return { ok: true, patient: p, doctor: doc, data: store };
  }

  if (action === 'log_glucose') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    const value = Number(payload.value);
    const context = payload.context || 'صائم';
    let status = 'طبيعي'; let smsSent = false; let smsType = '';
    if (value < 70) { status = 'هبوط سكر (حرج)'; smsSent = true; smsType = 'تحذير هبوط سكر عاجل'; }
    else if (value >= 250) { status = 'ارتفاع شديد (حرج)'; smsSent = true; smsType = 'تحذير ارتفاع سكر شديد'; }
    else if ((context === 'صائم' && value > 130) || (context !== 'صائم' && value > 180)) { status = 'مرتفع'; smsSent = true; smsType = 'تنبيه ارتفاع السكر'; }

    let smsEntry = null;
    if (p) {
      if (payload.phone) p.phone = payload.phone;
      p.glucose_readings = p.glucose_readings || [];
      p.glucose_readings.unshift({ id: 'GLU-' + Date.now(), datetime: nowStr, value, context, status, sms_sent: smsSent });
      if (smsSent) {
        smsEntry = {
          id: 'SMS-' + Math.floor(1000 + Math.random() * 8999), datetime: nowStr, patient_id: p.id,
          phone: p.phone || '01000000000', channel: 'SMS (هواتف قديمة وذكية)', type: smsType,
          message: `تنبيه المحفظة الصحية (${p.full_name}): قياس السكر ${value} mg/dL (${context}) — الحالة: ${status}.`,
          delivery_status: 'تم الإرسال'
        };
        store.sms_logs = store.sms_logs || [];
        store.sms_logs.unshift(smsEntry);
      }
    }
    saveLocalStore(store);
    return { ok: true, status_label: status, sms_sent: smsSent, sms: smsEntry, data: store };
  }

  if (action === 'trigger_insulin_reminder') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    let smsEntry = null;
    if (p) {
      const med = p.medications[0] || { name: 'جرعة الأنسولين', dosage: 'الجرعة المقررة', time: nowStr.slice(11, 16) };
      smsEntry = {
        id: 'SMS-' + Math.floor(1000 + Math.random() * 8999), datetime: nowStr, patient_id: p.id,
        phone: p.phone || '01000000000', channel: 'SMS (هواتف قديمة وذكية)', type: 'تذكير موعد الأنسولين',
        message: `تذكير المحفظة الصحية: حان موعد (${med.name} — ${med.dosage}) للمريض ${p.full_name} الساعة ${med.time}.`,
        delivery_status: 'تم الإرسال'
      };
      store.sms_logs = store.sms_logs || [];
      store.sms_logs.unshift(smsEntry);
    }
    saveLocalStore(store);
    return { ok: true, sms: smsEntry, data: store };
  }

  if (action === 'refresh_otp' || action === 'revoke_otp') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    if (p) {
      if (action === 'refresh_otp') p.otp = { code: String(Math.floor(100000 + Math.random() * 900000)), expires_at: '30 دقيقة', active: true };
      else p.otp.active = false;
    }
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  if (action === 'confirm_dose') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    const m = p?.medications.find(x => x.id === payload.med_id);
    if (m) m.taken_today = true;
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  if (action === 'add_med') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    p?.medications.push({ id: 'MED-' + Date.now(), name: payload.name, dosage: payload.dosage, time: payload.time, duration: payload.duration, source: 'إضافة شخصية', taken_today: false });
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  if (action === 'delete_med') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    if (p) p.medications = p.medications.filter(x => x.id !== payload.med_id);
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  if (action === 'update_alert_settings') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    if (p) Object.assign(p.alert_settings, payload.settings);
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  if (action === 'verify_doctor') {
    const q = decodeURIComponent((query.split('q=')[1] || '')).toLowerCase();
    const results = store.doctors.filter(d => d.name.toLowerCase().includes(q) || d.syndicate_id.toLowerCase().includes(q));
    return { ok: true, results };
  }

  if (action === 'update_doctor_location') {
    Object.assign(store.active_doctor, payload);
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  if (action === 'save_archive_rx') {
    const doc = store.active_doctor || store.doctors[0] || { governorate: 'القاهرة', facility_name: 'عيادة معتمدة' };
    const existingNum = (payload.rx_number || '').trim();
    if (existingNum) {
      const idx = (store.issued_prescriptions || []).findIndex(r => r.rx_number === existingNum);
      if (idx !== -1) {
        store.issued_prescriptions[idx] = {
          ...store.issued_prescriptions[idx],
          patient_name: (payload.patient_name || '').trim(),
          diagnosis: (payload.diagnosis || '').trim(),
          medications: (payload.medications || '').trim(),
          schedule_notes: (payload.schedule_notes || '').trim(),
          sync_status: 'معدّلة ومحدّثة'
        };
      }
      saveLocalStore(store);
      return { ok: true, rx_number: existingNum, data: store };
    } else {
      const newNum = 'RX-' + new Date().getFullYear() + '-' + Math.floor(100 + Math.random() * 899);
      store.issued_prescriptions = store.issued_prescriptions || [];
      store.issued_prescriptions.unshift({
        rx_number: newNum,
        date: nowStr.slice(0, 10),
        patient_name: (payload.patient_name || '').trim(),
        governorate: doc.governorate || 'القاهرة',
        facility: doc.facility_name || 'عيادة معتمدة',
        diagnosis: (payload.diagnosis || '').trim(),
        medications: (payload.medications || '').trim(),
        schedule_notes: (payload.schedule_notes || '').trim(),
        sync_status: 'مرحّلة للمحفظة'
      });
      saveLocalStore(store);
      return { ok: true, rx_number: newNum, data: store };
    }
  }

  if (action === 'issue_rx') {
    const p = store.patients.find(x => x.id === payload.patient_id);
    const doc = store.active_doctor;
    const rxNumber = 'RX-2026-' + Math.floor(100 + Math.random() * 899);
    const summary = payload.medications.map(m => `${m.name} (${m.dosage})`).join('، ');
    payload.medications.forEach(m => p.medications.push({ id: 'MED-' + Math.random(), ...m, source: 'روشتة طبيب', taken_today: false }));
    p.records.unshift({ id: rxNumber, date: nowStr.slice(0, 10), type: 'روشتة إلكترونية', title: payload.diagnosis, governorate: doc.governorate, facility: doc.facility_name, doctor: doc.name, details: summary });
    store.issued_prescriptions.unshift({ rx_number: rxNumber, date: nowStr.slice(0, 10), patient_name: p.full_name, governorate: doc.governorate, facility: doc.facility_name, diagnosis: payload.diagnosis, medications: summary, sync_status: 'مُرحّلة للمحفظة' });
    store.epidemiological_alerts.unshift({ icd10: payload.diagnosis, governorate: doc.governorate, cases_today: 1, trend: 'رصد جديد', alert_level: 'متابعة' });
    saveLocalStore(store);
    return { ok: true, rx_number: rxNumber, data: store };
  }

  if (action === 'doctor_decision') {
    const d = store.doctors.find(x => x.id === payload.doctor_id);
    if (d) d.status = payload.decision === 'approve' ? 'معتمد' : 'مرفوض';
    saveLocalStore(store);
    return { ok: true, data: store };
  }

  return { ok: false, message: 'إجراء غير مدعوم' };
}
