// National Health Wallet backend (Node.js, zero dependencies).
// Same API contract as php/api.php: GET/POST /php/api.php?action=... (also /api?action=...)
// Serves the website (static files) and the mobile app from one server.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT || '8080', 10);
const WEB_ROOT = path.resolve(process.env.WEB_ROOT || path.join(__dirname, 'public'));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const SEED_FILE = path.join(__dirname, 'data', 'seed_data.json');
const MAX_BODY = 12 * 1024 * 1024; // prescription / degree images arrive as base64

const pad = (n) => String(n).padStart(2, '0');
function cairoNow(offsetMin = 0) {
  const d = new Date(Date.now() + offsetMin * 60000);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t).value;
  const hh = g('hour') === '24' ? '00' : g('hour');
  return { date: `${g('year')}-${g('month')}-${g('day')}`, dt: `${g('year')}-${g('month')}-${g('day')} ${hh}:${g('minute')}`, year: g('year'), hm: `${hh}:${g('minute')}` };
}
const rnd = (a, b) => crypto.randomInt(a, b + 1);
const otp = () => String(rnd(100000, 999999)).padStart(6, '0');
const s = (v, d = '') => (v === undefined || v === null ? d : String(v)).trim();

// ---------- storage ----------
const db = require('./nhwdb');
let store;
function loadStore() {
  if (store) return store;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = fs.existsSync(DATA_FILE) ? DATA_FILE : SEED_FILE;
  store = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const k of ['patients', 'doctors', 'sms_logs', 'examination_logs', 'issued_prescriptions']) if (!Array.isArray(store[k])) store[k] = [];
  return store;
}
function saveStore() {
  const tmp = DATA_FILE + '.tmp';
  if (db.enabled()) { db.save(store); return; }
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, DATA_FILE);
  try { syncExports(); } catch (e) { console.error('export sync failed', e.message); }
}
function csvCell(v) { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function syncExports() {
  const dir = path.join(DATA_DIR, 'exports'); fs.mkdirSync(dir, { recursive: true });
  const rows = [['معرف المريض', 'الاسم الرباعي', 'الرقم القومي', 'الهاتف', 'صلة القرابة', 'فصيلة الدم', 'المحافظة', 'الحساسية', 'الأمراض المزمنة', 'كود OTP']];
  for (const p of store.patients) rows.push([p.id, p.full_name, p.national_id, p.phone, p.relation, p.blood_type, p.governorate, (p.allergies || []).join(' - '), (p.chronic_diseases || []).join(' - '), p.otp && p.otp.code]);
  fs.writeFileSync(path.join(dir, 'patients_excel.csv'), '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n');
}

// Demo mode: a fixed test code (set in NHW_DEMO_CODE, never in the app) opens the demo doctor portal. Off switch: NHW_DEMO_MODE=off or the developers toggle.
function demoOn() { return process.env.NHW_DEMO_MODE !== 'off' && !!store && store.demo_enabled !== false && !!process.env.NHW_DEMO_PEPPER; }
// Demo doctor codes are never stored: a doctor keeps only HMAC(pepper, code); the pepper lives in the server environment.
function demoDerive(code) { return 'dm-' + crypto.createHmac('sha256', String(process.env.NHW_DEMO_PEPPER || '')).update(String(code)).digest('hex').slice(0, 20); }
function demoDoctorFor(code) { if (!demoOn() || !/^[A-Za-z0-9-]{6,24}$/.test(String(code || ''))) return null; const dv = demoDerive(code); return store.doctors.find((d) => d.demo && d.doctor_otp === dv) || null; }
const DEMO_DOC_ID = 'DOC-DEMO';
function statusBlock(d) {
  if (!d || d.status === 'معتمد') return null;
  if (d.status === 'مرفوض') return 'تم رفض طلبك. السبب: ' + (d.rejection_reason || 'غير مذكور');
  return 'طلبك قيد المراجعة بانتظار رد الإدارة. لا يمكنك الدخول قبل الموافقة.';
}
function safeFace(o) { if (!o || !o.face) return o; const { face, ...rest } = o; return Object.assign(rest, { face_enrolled: !!(face && face.consent) }); }
function descList(v, max) { return (Array.isArray(v) ? v : []).slice(0, max).map((x) => validDescriptor(x)).filter(Boolean); }
// Session code rotation: every active patient code is replaced with a fresh random one every 15 minutes.
const OTP_ROTATE_MS = 15 * 60 * 1000;
function rotateDueOtps() {
  const nowMs = Date.now(); let changed = false;
  for (const p of store.patients) {
    if (!p.otp || p.otp.active === false || !p.otp.code) continue;
    if (!p.otp.rotated_at) { p.otp.rotated_at = nowMs; p.otp.expires_at = cairoNow(15).dt; changed = true; continue; }
    if (nowMs - p.otp.rotated_at >= OTP_ROTATE_MS) {
      let c = otp(); while (c === p.otp.code) c = otp();
      p.otp = { code: c, prev: p.otp.code, expires_at: cairoNow(15).dt, active: true, rotated_at: nowMs };
      changed = true;
    }
  }
  if (changed) saveStore();
}
// Per-request caller identity, resolved from the credential passed with the request.
let currentAuth = null;
function authFor(cred) {
  cred = s(cred);
  if (!cred) return null;
  const p = store.patients.find((x) => (x.otp && x.otp.active !== false && (x.otp.code === cred || (x.otp.prev && x.otp.prev === cred))) || (x.national_id && x.national_id === cred));
  if (p) return { patientId: p.id };
  const low = cred.toLowerCase();
  const d = store.doctors.find((x) => (x.doctor_otp && s(x.doctor_otp).toLowerCase() === low) || (x.syndicate_id && s(x.syndicate_id).toLowerCase() === low) || s(x.documents && x.documents.national_id).toLowerCase() === low);
  if (d) return { doctorId: d.id };
  const dd = demoDoctorFor(cred);
  if (dd) return { doctorId: dd.id };
  return null;
}
// Public view of the store: face templates/photos, other people's OTPs, national IDs, phones and logs never leave the server.
// Only the authenticated caller sees their own OTP / national ID / phone.
function pub(auth) {
  auth = auth || currentAuth || {};
  const pid = s(auth.patientId), did = s(auth.doctorId);
  const ownDocOtp = did ? s((store.doctors.find((d) => d.id === did) || {}).doctor_otp) : '';
  const cleanLogs = (logs) => (Array.isArray(logs) ? logs : []).map((l) => Object.assign({}, l, { doctor_otp: (ownDocOtp && l.doctor_otp === ownDocOtp) ? l.doctor_otp : (l.doctor_otp ? '—' : l.doctor_otp), patient_otp: (l.patient_otp ? '—' : l.patient_otp) }));
  return Object.assign({}, store, {
    patients: store.patients.map((p) => {
      const { face, ...rest } = p;
      const o = Object.assign({}, rest, { face_enrolled: !!(face && face.consent && face.descriptor), face_enrolled_at: face && face.enrolled_at, audit_logs: cleanLogs(p.audit_logs) });
      if (p.id !== pid) { o.otp = undefined; o.national_id = ''; o.phone = ''; o.address = ''; if (o.blood_card) o.blood_card = Object.assign({}, o.blood_card, { emergency_phone: '' }); }
      return o;
    }),
    doctors: store.doctors.map((d) => {
      let o = Object.assign({}, d);
      if (o.documents) o = Object.assign({}, o, { documents: Object.assign({}, o.documents, { degree_image: o.documents.degree_image ? 'محفوظة (للإدارة فقط)' : '', license_card_image: o.documents.license_card_image ? 'محفوظة (للإدارة فقط)' : '', national_id: (did && o.id === did) ? o.documents.national_id : '' }) });
      if (o.demo || o.id !== did) o.doctor_otp = '';
      if (o.face) { const { face, ...rest } = o; o = Object.assign(rest, { face_enrolled: !!(face && face.consent) }); }
      return o;
    }),
    active_doctor: undefined,
    examination_logs: cleanLogs(store.examination_logs),
    sms_logs: undefined,
    demo_mode: demoOn(),
    demo_enabled: undefined,
    scan_logs: undefined,
    developers: undefined,
    change_log: undefined,
    gemini_key: undefined,
    dev_tokens: undefined,
  });
}

// ---------- Gemini (free AI Studio tier): prescription image -> medicines table ----------
const https = require('https');
function geminiAnalyze(imageB64, mime) {
  const models = (process.env.GEMINI_MODELS ? process.env.GEMINI_MODELS.split(',') : ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash']);
  const prompt = 'هذه صورة روشتة طبية. استخرج منها الأدوية فقط. أجب بصيغة JSON فقط بدون أي نص آخر: {"medicines":[{"name":"اسم الدواء","dosage":"الجرعة كما في الروشتة أو فارغ","purpose":"لإيه الدواء ده بيستخدم","conditions":"الأمراض أو الحالات اللي بيعالجها"}]}. لو الصورة مش واضحة أو مفيهاش أدوية رجّع {"medicines":[]}.';
  const body = (model) => JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: imageB64 } }] }], generationConfig: { response_mime_type: 'application/json', temperature: 0.1 } });
  const call = (model) => new Promise((resolve, reject) => {
    const req = https.request({ hostname: 'generativelanguage.googleapis.com', path: '/v1beta/models/' + model + ':generateContent', method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': store.gemini_key, 'Content-Length': Buffer.byteLength(body(model)) }, timeout: 25000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => { req.destroy(new Error('timeout')); });
    req.on('error', reject);
    req.end(body(model));
  });
  return (async () => {
    let last = null;
    for (const m of models) {
      const r = await call(m);
      if (r.status === 404) { last = r; continue; }
      if (r.status === 429) { const e = new HttpErr(429, 'تم تجاوز حد الاستخدام المجاني حالياً. حاول بعد دقيقة.'); throw e; }
      if (r.status === 400 || r.status === 403) { throw new HttpErr(502, 'مفتاح Gemini مرفوض. راجع المفتاح في منطقة المطورين.'); }
      if (r.status !== 200) { throw new HttpErr(502, 'تعذر الاتصال بخدمة الذكاء الاصطناعي.'); }
      try {
        const j = JSON.parse(r.text);
        const txt = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts || []).map((p) => p.text || '').join('');
        const parsed = JSON.parse(txt.replace(/```[a-z]*|```/g, '').trim());
        const meds = (Array.isArray(parsed.medicines) ? parsed.medicines : []).slice(0, 15).map((x) => ({ name: s(x.name), dosage: s(x.dosage), purpose: s(x.purpose), conditions: s(x.conditions) })).filter((x) => x.name);
        return { medicines: meds, model: m };
      } catch (e) { throw new HttpErr(502, 'تعذر فهم رد خدمة الذكاء الاصطناعي. حاول بصورة أوضح.'); }
    }
    throw new HttpErr(502, 'نموذج الذكاء الاصطناعي غير متاح حالياً.');
  })();
}

// Master code: one code (set in NHW_MASTER_CODE, never in the repo) that opens developers area, doctor, patient and quick-scan.
function isMaster(c) {
  const m = String(process.env.NHW_MASTER_CODE || ''), x = String(c || '');
  if (m.length < 6 || x.length !== m.length) return false;
  return crypto.timingSafeEqual(Buffer.from(m), Buffer.from(x));
}
function masterDoctor() { return store.doctors.find((d) => d.status === 'معتمد' && !d.demo && !(d.face && d.face.consent) && d.doctor_otp) || store.doctors.find((d) => d.status === 'معتمد' && d.doctor_otp) || null; }
function masterPatient() { return store.patients.find((p) => /ياسر/.test(p.full_name || '') && p.otp && p.otp.code) || store.patients.find((p) => p.otp && p.otp.code) || null; }

function devAuth(i) {
  const t = s(i.token);
  const e = t && (store.dev_tokens || []).find((x) => x.token === t);
  if (!e) fail(403, 'جلسة المطورين منتهية. سجّل الدخول من جديد.');
  return e.name || 'مطوّر';
}
function devCodeOk(code) {
  for (const d of store.developers || []) {
    const h = crypto.scryptSync(code, d.salt, 32);
    const x = Buffer.from(d.hash, 'hex');
    if (x.length === h.length && crypto.timingSafeEqual(x, h)) return d.name;
  }
  return null;
}
function logChange(actor, action, target, detail) {
  store.change_log = store.change_log || [];
  store.change_log.unshift({ datetime: cairoNow().dt, actor, action, target: target || '', detail: detail || '' });
  store.change_log.length = Math.min(store.change_log.length, 1000);
}

// ---------- drug safety (port of php/drug_safety.php) ----------
const DRUG_MAP = {
  nsaid: ['كتافلام', 'فولتارين', 'بروفين', 'إيبوبروفين', 'ايبوبروفين', 'كيتولاك', 'ديكلوفيناك', 'نابروكسين', 'cataflam', 'voltaren', 'brufen', 'ibuprofen', 'ketolac', 'diclofenac', 'naproxen'],
  aspirin: ['أسبرين', 'اسبرين', 'أسبوسيد', 'اسبوسيد', 'جوسبرين', 'aspirin', 'aspocid', 'jusprin'],
  steroid: ['كورتيزون', 'ديكساميثازون', 'بريدنيزولون', 'بريدنيزون', 'سوليوبريد', 'cortisone', 'dexamethasone', 'prednisolone', 'prednisone'],
  decongestant: ['كونجستال', 'كومتريكس', '123', 'بنادول كولد', 'سودوإيفيدرين', 'congestal', 'comtrex', 'pseudoephedrine'],
  bp_med: ['كونكور', 'بيسوبرولول', 'إندرال', 'كابوتن', 'كوفرسيل', 'لازكس', 'ليسينوبريل', 'لوسارتان', 'concor', 'capoten', 'lasix', 'lisinopril', 'losartan'],
  ace_arb: ['كابوتن', 'كوفرسيل', 'ليسينوبريل', 'لوسارتان', 'فالسارتان', 'capoten', 'coversyl', 'lisinopril', 'losartan'],
  potassium_diuretic: ['سبيرونولاكتون', 'ألداكتون', 'الداكتون', 'spironolactone', 'aldactone'],
  diabetes_med: ['أنسولين', 'انسولين', 'لانتوس', 'نوفورابيد', 'جلوكوفاج', 'ميتفورمين', 'أماريل', 'insulin', 'lantus', 'glucophage', 'metformin'],
  anticoagulant: ['ماريفان', 'وارفارين', 'بلافيكس', 'زاريلتو', 'marevan', 'warfarin', 'plavix', 'xarelto'],
  macrolide: ['كلاريثرومايسين', 'كلاسيد', 'إريثرومايسين', 'clarithromycin', 'klacid', 'erythromycin'],
  statin: ['أتورفاستاتين', 'أتور', 'ليبيتور', 'سيمفاستاتين', 'زوكور', 'كريستور', 'atorvastatin', 'simvastatin', 'rosuvastatin'],
  nitrate: ['نيتروجليسرين', 'دينيترا', 'إيزوسوربيد', 'مونوماك', 'nitroglycerin', 'isosorbide'],
  pde5: ['سيلدينافيل', 'فياجرا', 'تادالافيل', 'سيالس', 'sildenafil', 'viagra', 'tadalafil', 'cialis'],
  opioid: ['ترامادول', 'كودايين', 'مورفين', 'tramadol', 'codeine', 'morphine'],
  benzo: ['ألبرازولام', 'زاناكس', 'ديازيبام', 'فاليوم', 'كلونازيبام', 'alprazolam', 'xanax', 'diazepam', 'valium'],
};
const PAIRS = [
  ['nsaid', 'aspirin', 'خطر حرق وقرحة ونزيف المعدة — البديل: باراسيتامول بعد استشارة الطبيب.'],
  ['nsaid', 'steroid', 'خطر شديد لقرحة ونزيف المعدة — البديل: باراسيتامول أو واقي معدة بإشراف طبي.'],
  ['nsaid', 'anticoagulant', 'خطر نزيف داخلي حاد مع دواء السيولة — يُمنع الجمع.'],
  ['nitrate', 'pde5', 'ممنوع تماماً: هبوط حاد ومميت في ضغط الدم بين النترات والسيلدينافيل.'],
  ['statin', 'macrolide', 'خطر تلف العضلات وإصابة الكلى بين الستاتين ومضادات الماكروليد.'],
  ['ace_arb', 'potassium_diuretic', 'خطر ارتفاع البوتاسيوم بالدم (Hyperkalemia) — يتطلب متابعة طبيب قلب.'],
  ['opioid', 'benzo', 'تحذير صندوق أسود: خطر بطء أو توقف التنفس عند دمج الأفيونات مع المهدئات.'],
];
function drugClasses(name) {
  const l = String(name || '').toLowerCase();
  return Object.keys(DRUG_MAP).filter((c) => DRUG_MAP[c].some((k) => l.includes(k)));
}
function checkDrugSafety(medName, patient) {
  const w = [];
  const classes = drugClasses(medName);
  const dis = (patient.chronic_diseases || []).join(' ').toLowerCase();
  if (dis.includes('ضغط') && classes.includes('decongestant')) w.push(`ممنوع لمرضى الضغط: (${medName}) يرفع ضغط الدم. البديل: بخاخ محلول ملحي أو دواء برد خالٍ من مزيلات الاحتقان.`);
  if (dis.includes('سكر') && classes.includes('steroid')) w.push(`تحذير سكري: الكورتيزون (${medName}) يرفع سكر الدم بشدة ويتطلب تعديل جرعة الأنسولين تحت إشراف الطبيب.`);
  for (const ex of patient.medications || []) {
    const oc = drugClasses(ex.name);
    for (const [a, b, msg] of PAIRS) {
      if ((classes.includes(a) && oc.includes(b)) || (classes.includes(b) && oc.includes(a))) w.push(`تداخل بين (${medName}) و(${ex.name}): ${msg}`);
    }
  }
  return w;
}


// ---------- face helpers ----------
const FACE_THRESHOLD = 0.5, FACE_MARGIN = 0.04;
function validDescriptor(d) {
  if (!Array.isArray(d) || d.length !== 128) return null;
  const o = d.map(Number);
  return o.every((x) => Number.isFinite(x) && Math.abs(x) < 10) ? o : null;
}
function dist(a, b) { let t = 0; for (let k = 0; k < 128; k++) { const x = a[k] - b[k]; t += x * x; } return Math.sqrt(t); }
function matchFace(patients, d) {
  const ranked = patients.filter((p) => p.face && p.face.consent && Array.isArray(p.face.descriptor)).map((p) => ({ p, dist: Math.min(dist(p.face.descriptor, d), ...((Array.isArray(p.face.extra) ? p.face.extra : []).map((x) => dist(x, d)))) })).sort((a, b) => a.dist - b.dist);
  if (!ranked.length || ranked[0].dist > FACE_THRESHOLD) return { match: null };
  if (ranked[1] && ranked[1].dist - ranked[0].dist < FACE_MARGIN) return { match: null }; // ambiguous
  return { match: ranked[0].p, distance: ranked[0].dist };
}
function validPhoto(v) {
  // small resized JPEG (data URL), stored only for people who gave consent
  return (typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(v) && v.length <= 120000) ? v : '';
}
function emergencySummary(p) {
  // EMERGENCY data only (not the full record): identity, photo, blood, allergies, chronic diseases, emergency contact, address.
  const bc = p.blood_card || {};
  return {
    id: p.id, photo: ((p.face && p.face.consent && p.face.photos && p.face.photos[0]) || ''), photos: ((p.face && p.face.consent && Array.isArray(p.face.photos)) ? p.face.photos.slice(0, 4) : []), full_name: p.full_name, age: p.age || '',
    blood_type: p.blood_type, phone: p.phone, governorate: p.governorate, address: p.address || '',
    blood_card: p.blood_card ? { card_no: bc.card_no, donor: !!bc.donor, last_donation: bc.last_donation || '', rh: bc.rh || p.blood_type } : null,
    emergency_contact: { name: bc.emergency_contact || '', phone: bc.emergency_phone || '' },
    allergies: p.allergies || [], chronic_diseases: p.chronic_diseases || [],
  };
}
function normName(v) {
  return String(v == null ? '' : v).toLowerCase().normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036F]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function sms(patientId, phone, type, message) {
  const e = { id: 'SMS-' + rnd(1000, 9999), datetime: cairoNow().dt, patient_id: patientId, phone: phone || '01000000000', channel: 'SMS (يدعم الهواتف القديمة والذكية)', type, message, delivery_status: 'تم الإرسال (بوابة محلية جاهزة للربط)' };
  store.sms_logs.unshift(e);
  return e;
}

const splitList = (v) => s(v).replace(/,/g, '،').split('،').map((x) => x.trim()).filter(Boolean);
class HttpErr extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpErr(status, message); };
const findPatient = (id) => store.patients.find((p) => p.id === id);

// ---------- actions ----------
const actions = {
  state(i, q) {
    const auth = authFor(s((q && q.get('credential')) || i.credential));
    if (!auth) return { ok: true, data: { patients: [], doctors: [], examination_logs: [], issued_prescriptions: [], facilities: store.facilities || [], demo_mode: demoOn() } };
    currentAuth = auth;
    return { ok: true, data: pub() };
  },

  register_patient(i) {
    const fullName = s(i.full_name);
    if (!fullName) fail(422, 'يرجى إدخال الاسم.');
    const nid = s(i.national_id) || 'غير مسجل (اختياري)';
    let newId; do { newId = 'PAT-' + rnd(2000, 9999); } while (findPatient(newId));
    const ref = s(i.referring_doctor), rx = typeof i.prescription_image === 'string' ? i.prescription_image : '';
    const gov = s(i.governorate, 'القاهرة') || 'القاهرة';
    const now = cairoNow();
    const recs = rx ? [{ id: 'REC-' + rnd(1000, 9999), date: now.date, type: 'روشتة مرفوعة', title: ref ? `روشتة طبية من ${ref}` : 'روشتة طبية مرفوعة عند التسجيل', details: ref ? `دكتور المتابعة / المستشفى: ${ref}` : 'صورة روشتة مرفقة بواسطة المريض عند إنشاء المحفظة.', facility: ref || 'بوابة المريض', governorate: gov, doctor: ref || 'مرفق من المريض', image: rx }] : [];
    const p = {
      id: newId, full_name: fullName, age: s(i.age), national_id: nid, phone: s(i.phone, '01000000000') || '01000000000',
      relation: s(i.relation, 'مريض بمفرده') || 'مريض بمفرده', blood_type: s(i.blood_type, 'O+') || 'O+', governorate: gov,
      referring_doctor: ref, prescription_image: rx, allergies: splitList(i.allergies), chronic_diseases: splitList(i.chronic_diseases),
      otp: { code: otp(), expires_at: cairoNow(15).dt, active: true, rotated_at: Date.now() },
      alert_settings: { lead_minutes: 15, sms_whatsapp: true, notify_companion: true, upcoming_visit: true, file_access_alert: true },
      glucose_readings: [], medications: [], records: recs,
      audit_logs: [{ datetime: now.dt, doctor: 'النظام المشفر', doctor_otp: '—', governorate: gov, facility: 'بوابة التسجيل الذاتي', auth_method: 'تشفير طرفي', action: rx ? 'إنشاء المحفظة الصحية + رفع روشتة' : 'إنشاء المحفظة الصحية المشفرة' }],
    };
    const fd = descList(i.face_descriptors, 4);
    if (fd.length && i.face_consent === true) {
      p.face = { descriptor: fd[0], extra: fd.slice(1), consent: true, enrolled_at: now.dt, enrolled_by: 'تسجيل ذاتي (بصمة رقمية + صور مصغرة بموافقة المريض)', photos: (Array.isArray(i.face_photos) ? i.face_photos : []).slice(0, 4).map(validPhoto).filter(Boolean) };
      p.audit_logs.unshift({ datetime: now.dt, doctor: 'المريض نفسه', doctor_otp: '—', governorate: gov, facility: 'بوابة التسجيل الذاتي', auth_method: 'موافقة صريحة', action: 'تفعيل بصمة الوجه السريعة (' + fd.length + ' صورة، تُحفظ البصمة الرقمية فقط)' });
    }
    store.patients.push(p); store.active_patient_id = newId; saveStore();
    currentAuth = { patientId: newId };
    return { ok: true, patient: safeFace(p), data: pub() };
  },

  patient_login_otp(i) {
    const cred = s(i.credential);
    const p = cred && store.patients.find((x) => x.national_id === cred || (x.otp && x.otp.code === cred && x.otp.active !== false));
    if (!p) fail(404, 'لم يتم العثور على مريض بهذا الكود أو الرقم القومي.');
    store.active_patient_id = p.id; saveStore();
    currentAuth = { patientId: p.id };
    return { ok: true, patient: safeFace(p), data: pub() };
  },

  doctor_login(i) {
    const syn = s(i.syndicate_id).toLowerCase(), nid = s(i.national_id).toLowerCase();
    const d = store.doctors.find((d) => {
      const dSyn = s(d.syndicate_id).toLowerCase(), dNid = s((d.documents && d.documents.national_id) || d.national_id).toLowerCase(), dOtp = s(d.doctor_otp).toLowerCase();
      return (syn && (dSyn === syn || dOtp === syn)) || (nid && (dNid === nid || dOtp === nid));
    });
    if (!d) fail(404, 'لم يتم العثور على طبيب بهذا الكارنيه أو الرقم القومي.');
    { const m = statusBlock(d); if (m) fail(403, m); }
    if (d.face && d.face.consent && !demoOn()) fail(403, 'هذا الحساب يتطلب الدخول بالباركود الثابت ثم مسح الوجه.');
    store.active_doctor = safeFace(d); saveStore();
    currentAuth = { doctorId: d.id };
    return { ok: true, master: i.__master === true, doctor: safeFace(d), data: pub() };
  },

  register_doctor(i) {
    const name = s(i.name), specialty = s(i.specialty), syn = s(i.syndicate_id);
    if (!name || !specialty || !syn) fail(422, 'يرجى استكمال بيانات الطبيب ورقم القيد النقابي.');
    const address = s(i.address);
    let id; do { id = 'DOC-' + rnd(400, 999); } while (store.doctors.some((d) => d.id === id));
    const d = {
      id, name, phone: s(i.phone), age: s(i.age), address, specialty, syndicate_id: syn, doctor_otp: otp(), avatar: 'assets/doc-1.jpg',
      governorate: s(i.governorate, address || 'مصر') || 'مصر', facility_type: s(i.facility_type, 'عيادة / مستشفى') || 'عيادة / مستشفى',
      facility_name: s(i.facility_name, address || 'مسجل بالمنظومة') || 'مسجل بالمنظومة', status: 'قيد المراجعة',
      documents: { national_id: s(i.national_id, 'موثق') || 'موثق', graduation_cert: i.degree_image ? 'مرفق صورة شهادة الطب' : 'شهادة بكالوريوس طب', syndicate_card: `كارنيه #${syn}`, degree_image: i.degree_image || '', license_card_image: i.license_card_image || '' },
    };
    const fdd = descList(i.face_descriptors, 3);
    if (fdd.length && i.face_consent === true) d.face = { descriptor: fdd[0], extra: fdd.slice(1), consent: true, enrolled_at: cairoNow().dt };
    d.submitted_at = cairoNow().dt;
    store.doctors.push(d); saveStore();
    currentAuth = { doctorId: d.id };
    return { ok: true, pending: true, request_id: d.id, doctor: safeFace(d), data: pub() };
  },

  open_session(i) {
    const pOtp = s(i.patient_otp || i.otp);
    const dOtp = s(i.doctor_otp || (store.active_doctor && store.active_doctor.doctor_otp));
    const doc = store.doctors.find((d) => d.doctor_otp === dOtp && dOtp);
    if (!doc) fail(404, 'كود OTP الخاص بالطبيب غير صحيح.');
    store.active_doctor = doc;
    const p = pOtp && store.patients.find((x) => x.otp && x.otp.active && x.otp.code === pOtp);
    if (!p) fail(404, 'كود OTP الخاص بالمريض غير صحيح أو تم إنهاء الجلسة.');
    const now = cairoNow().dt;
    p.audit_logs = p.audit_logs || [];
    p.audit_logs.unshift({ datetime: now, doctor: doc.name, doctor_otp: dOtp, governorate: doc.governorate, facility: doc.facility_name, auth_method: `Dual-OTP (طبيب ${dOtp} + مريض ${pOtp})`, action: 'فتح جلسة معاينة طبية موثقة' });
    store.examination_logs.unshift({ id: 'EXM-' + rnd(600, 999), datetime: now, doctor_name: doc.name, doctor_otp: dOtp, patient_name: p.full_name, patient_otp: pOtp, governorate: doc.governorate, facility: doc.facility_name, summary: `دخل ${doc.name} لمعاينة ملف المريض ${p.full_name}` });
    saveStore();
    currentAuth = { doctorId: doc.id };
    return { ok: true, patient: safeFace(p), doctor: safeFace(doc), data: pub() };
  },

  log_glucose(i) {
    const pid = i.patient_id || store.active_patient_id;
    const value = parseInt(i.value, 10) || 0, ctx = s(i.context, 'صائم') || 'صائم', phone = s(i.phone);
    if (value < 30 || value > 600) fail(422, 'قراءة السكر يجب أن تكون بين 30 و 600.');
    const p = findPatient(pid); if (!p) fail(404, 'المريض غير موجود.');
    let status = 'طبيعي', needs = false, type = '';
    if (value < 70) { status = 'هبوط سكر (حرج)'; needs = true; type = 'تحذير هبوط سكر عاجل'; }
    else if (value >= 250) { status = 'ارتفاع شديد (حرج)'; needs = true; type = 'تحذير ارتفاع سكر شديد'; }
    else if ((ctx === 'صائم' && value > 130) || (ctx !== 'صائم' && value > 180)) { status = 'مرتفع'; needs = true; type = 'تنبيه ارتفاع السكر'; }
    if (phone) p.phone = phone;
    p.glucose_readings = p.glucose_readings || [];
    p.glucose_readings.unshift({ id: 'GLU-' + rnd(100, 999), datetime: cairoNow().dt, value, context: ctx, status, sms_sent: needs });
    let entry = null;
    if (needs) entry = sms(pid, p.phone, type, `تنبيه المحفظة الصحية (${p.full_name}): قياس السكر ${value} mg/dL (${ctx}) — الحالة: ${status}.`);
    saveStore();
    return { ok: true, status_label: status, sms_sent: needs, sms: entry, data: pub() };
  },

  trigger_insulin_reminder(i) {
    const pid = i.patient_id || store.active_patient_id;
    const p = findPatient(pid); let entry = null;
    if (p) {
      const med = (p.medications && p.medications[0]) || { name: 'جرعة الأنسولين', dosage: 'الجرعة المقررة', time: cairoNow().hm };
      entry = sms(pid, p.phone, 'تذكير موعد الأنسولين', `تذكير المحفظة الصحية: حان موعد (${med.name} — ${med.dosage}) للمريض ${p.full_name} الساعة ${med.time}.`);
    }
    saveStore();
    return { ok: true, sms: entry, data: pub() };
  },

  refresh_otp(i) {
    const p = findPatient(i.patient_id || store.active_patient_id);
    if (!p) fail(404, 'المريض غير موجود.');
    const cred = s(i.credential);
    if (!cred || !((p.otp && (p.otp.code === cred || p.otp.prev === cred)) || p.national_id === cred)) fail(403, 'أدخل كود OTP الحالي للمريض لتجديد الكود.');
    p.otp = { code: otp(), expires_at: cairoNow(15).dt, active: true, rotated_at: Date.now() };
    saveStore(); currentAuth = { patientId: p.id }; return { ok: true, patient: safeFace(p), data: pub() };
  },
  revoke_otp(i) {
    const p = findPatient(i.patient_id || store.active_patient_id);
    if (p) { p.otp = p.otp || {}; p.otp.active = false; }
    saveStore(); return { ok: true, data: pub() };
  },

  confirm_dose(i) {
    const p = findPatient(i.patient_id);
    if (p) for (const m of p.medications || []) if (m.id === i.med_id) m.taken_today = true;
    saveStore(); return { ok: true, data: pub() };
  },

  add_med(i) {
    const name = s(i.name);
    if (!name) fail(422, 'يرجى إدخال اسم الدواء.');
    let warnings = [];
    const p = findPatient(i.patient_id);
    if (p) {
      warnings = checkDrugSafety(name, p);
      p.medications = p.medications || [];
      p.medications.push({ id: 'MED-' + rnd(100, 999), name, dosage: s(i.dosage, 'قرص') || 'قرص', time: s(i.time, '09:00') || '09:00', duration: s(i.duration, '7 أيام') || '7 أيام', source: 'إضافة شخصية', taken_today: false });
    }
    saveStore(); return { ok: true, safety_warnings: warnings, data: pub() };
  },

  delete_med(i) {
    const p = findPatient(i.patient_id);
    if (p) p.medications = (p.medications || []).filter((m) => m.id !== i.med_id);
    saveStore(); return { ok: true, data: pub() };
  },

  update_alert_settings(i) {
    const p = findPatient(i.patient_id);
    if (p && i.settings && typeof i.settings === 'object') p.alert_settings = Object.assign({}, p.alert_settings, i.settings);
    saveStore(); return { ok: true, data: pub() };
  },

  verify_doctor(i, q) {
    const query = s(q.get('q')).toLowerCase();
    const results = store.doctors.filter((d) => query && (s(d.name).toLowerCase().includes(query) || s(d.syndicate_id).toLowerCase().includes(query))).map((d) => ({ id: d.id, name: d.name, name_en: d.name_en || '', specialty: d.specialty, specialty_en: d.specialty_en || '', syndicate_id: d.syndicate_id, governorate: d.governorate, governorate_en: d.governorate_en || '', facility_name: d.facility_name, facility_type: d.facility_type, status: d.status, avatar: d.avatar || '' }));
    return { ok: true, results };
  },

  update_doctor_location(i) {
    if (!store.active_doctor) fail(404, 'لا يوجد طبيب مسجّل الدخول.');
    const a = store.active_doctor;
    a.governorate = s(i.governorate, a.governorate); a.facility_type = s(i.facility_type, a.facility_type); a.facility_name = s(i.facility_name, a.facility_name);
    const d = store.doctors.find((x) => x.id === a.id); if (d) Object.assign(d, { governorate: a.governorate, facility_type: a.facility_type, facility_name: a.facility_name });
    saveStore(); currentAuth = { doctorId: a.id }; return { ok: true, data: pub() };
  },

  save_archive_rx(i) {
    const doc = store.active_doctor || store.doctors[0] || { governorate: 'القاهرة', facility_name: 'عيادة معتمدة' };
    const rxNum = s(i.rx_number);
    if (rxNum) {
      const r = store.issued_prescriptions.find((x) => x.rx_number === rxNum);
      if (r) {
        r.patient_name = s(i.patient_name, r.patient_name); r.diagnosis = s(i.diagnosis, r.diagnosis); r.medications = s(i.medications, r.medications);
        r.schedule_notes = s(i.schedule_notes); r.sync_status = 'معدّلة ومحدّثة';
      }
      saveStore(); return { ok: true, rx_number: rxNum, data: pub() };
    }
    const n = 'RX-' + cairoNow().year + '-' + rnd(100, 899);
    store.issued_prescriptions.unshift({ rx_number: n, date: cairoNow().date, patient_name: s(i.patient_name), governorate: doc.governorate || 'القاهرة', facility: doc.facility_name || 'عيادة معتمدة', diagnosis: s(i.diagnosis), medications: s(i.medications), schedule_notes: s(i.schedule_notes), sync_status: 'مرحّلة للمحفظة' });
    saveStore(); return { ok: true, rx_number: n, data: pub() };
  },

  issue_rx(i) {
    const pid = s(i.patient_id), diagnosis = s(i.diagnosis), items = Array.isArray(i.medications) ? i.medications : [];
    if (!pid || !diagnosis || !items.length) fail(422, 'أدخل التشخيص ودواءً واحداً على الأقل.');
    const doc = store.active_doctor; if (!doc) fail(403, 'يجب تسجيل دخول الطبيب أولاً.');
    const p = findPatient(pid); if (!p) fail(404, 'المريض غير موجود.');
    const rxNumber = 'RX-' + cairoNow().year + '-' + rnd(100, 999), summary = []; let warnings = [];
    p.medications = p.medications || []; p.records = p.records || [];
    for (const it of items) {
      warnings = warnings.concat(checkDrugSafety(it.name, p));
      summary.push(`${it.name} (${it.dosage})`);
      p.medications.push({ id: 'MED-' + rnd(100, 999), name: it.name, dosage: it.dosage, time: it.time || '09:00', duration: it.duration || '7 أيام', source: 'روشتة طبيب', taken_today: false });
    }
    p.records.unshift({ id: rxNumber, date: cairoNow().date, type: 'روشتة إلكترونية', title: diagnosis, governorate: doc.governorate, facility: doc.facility_name, doctor: doc.name, details: summary.join(' — ') });
    store.issued_prescriptions.unshift({ rx_number: rxNumber, date: cairoNow().date, patient_name: p.full_name, governorate: doc.governorate, facility: doc.facility_name, diagnosis, medications: summary.join('، '), sync_status: 'مُرحّلة للمحفظة' });
    saveStore(); return { ok: true, rx_number: rxNumber, safety_warnings: warnings, data: pub() };
  },


  // ----- Emergency face scan (prototype: consented, enrolled patients only; approved doctor/responder only; every scan is logged) -----
  enroll_face(i) {
    const p = findPatient(s(i.patient_id));
    if (!p) fail(404, 'المريض غير موجود.');
    const cred = s(i.credential);
    if (!cred || !((p.otp && p.otp.active && (p.otp.code === cred || p.otp.prev === cred)) || p.national_id === cred)) fail(403, 'أدخل كود OTP الحالي للمريض لتأكيد الهوية.');
    if (i.consent !== true) fail(422, 'يجب موافقة المريض الصريحة لتفعيل المسح السريع.');
    const d = validDescriptor(i.descriptor);
    if (!d) fail(422, 'بصمة الوجه غير صالحة.');
    p.face = { descriptor: d, consent: true, enrolled_at: cairoNow().dt };
    p.audit_logs = p.audit_logs || [];
    p.audit_logs.unshift({ datetime: cairoNow().dt, doctor: 'المريض نفسه', doctor_otp: '—', governorate: p.governorate, facility: 'تطبيق المحفظة', auth_method: 'OTP المريض', action: 'تفعيل المسح السريع بالوجه للطوارئ (بموافقة المريض)' });
    saveStore(); currentAuth = { patientId: p.id }; return { ok: true, data: pub() };
  },

  revoke_face(i) {
    const p = findPatient(s(i.patient_id));
    if (!p) fail(404, 'المريض غير موجود.');
    const cred = s(i.credential);
    if (!cred || !((p.otp && (p.otp.code === cred || p.otp.prev === cred)) || p.national_id === cred)) fail(403, 'أدخل كود OTP الحالي للمريض لتأكيد الهوية.');
    delete p.face;
    p.audit_logs = p.audit_logs || [];
    p.audit_logs.unshift({ datetime: cairoNow().dt, doctor: 'المريض نفسه', doctor_otp: '—', governorate: p.governorate, facility: 'تطبيق المحفظة', auth_method: 'OTP المريض', action: 'إلغاء المسح السريع بالوجه وحذف بصمة الوجه' });
    saveStore(); currentAuth = { patientId: p.id }; return { ok: true, data: pub() };
  },

  face_scan(i) {
    const dOtp = s(i.doctor_otp);
    const doc = dOtp && store.doctors.find((d) => d.doctor_otp === dOtp);
    if (!doc) fail(403, 'كود الطبيب / المسعف غير صحيح.');
    if (doc.status !== 'معتمد') fail(403, 'الحساب لم يُعتمد بعد، المسح السريع للأطباء المعتمدين فقط.');
    const d = validDescriptor(i.descriptor);
    if (!d) fail(422, 'بصمة الوجه غير صالحة.');
    const res = matchFace(store.patients, d);
    store.scan_logs = store.scan_logs || [];
    const now = cairoNow().dt;
    if (!res.match) {
      store.scan_logs.unshift({ datetime: now, doctor: doc.name, result: 'لا يوجد تطابق' });
      store.scan_logs.length = Math.min(store.scan_logs.length, 500);
      saveStore();
      return { ok: true, matched: false, message: 'لا يوجد تطابق مع أي مشترك مفعّل للمسح السريع.' };
    }
    const p = res.match;
    p.audit_logs = p.audit_logs || [];
    p.audit_logs.unshift({ datetime: now, doctor: doc.name, doctor_otp: dOtp, governorate: doc.governorate, facility: doc.facility_name, auth_method: 'مسح وجه طارئ (بموافقة مسبقة)', action: 'اطلاع طارئ على البيانات الحيوية بالمسح السريع' });
    store.scan_logs.unshift({ datetime: now, doctor: doc.name, patient_id: p.id, result: 'تطابق' });
    store.scan_logs.length = Math.min(store.scan_logs.length, 500);
    saveStore();
    return { ok: true, matched: true, confidence: Math.round(Math.max(0, 1 - res.distance) * 100), patient: emergencySummary(p) };
  },

  name_search(i) {
    const dOtp = s(i.doctor_otp);
    const doc = dOtp && store.doctors.find((d) => d.doctor_otp === dOtp);
    if (!doc) fail(403, 'كود الطبيب / المسعف غير صحيح.');
    if (doc.status !== 'معتمد') fail(403, 'الحساب لم يُعتمد بعد، البحث للأطباء المعتمدين فقط.');
    const q = normName(i.query);
    if (q.length < 2) return { ok: true, results: [], message: 'اكتب حرفين على الأقل.' };
    const words = q.split(' ');
    const hits = store.patients.filter((p) => { const n = normName(p.full_name); return words.every((w) => n.split(' ').some((t) => t.startsWith(w))); }).slice(0, 8);
    store.scan_logs = store.scan_logs || [];
    const now = cairoNow().dt;
    hits.forEach((p) => {
      p.audit_logs = p.audit_logs || [];
      p.audit_logs.unshift({ datetime: now, doctor: doc.name, doctor_otp: dOtp, governorate: doc.governorate, facility: doc.facility_name, auth_method: 'بحث بالاسم (طبيب معتمد)', action: 'اطلاع طارئ على البيانات الحيوية بالبحث بالاسم' });
    });
    if (hits.length) { store.scan_logs.unshift({ datetime: now, doctor: doc.name, result: 'بحث بالاسم: ' + hits.length + ' نتيجة' }); store.scan_logs.length = Math.min(store.scan_logs.length, 500); }
    saveStore();
    return { ok: true, results: hits.map(emergencySummary) };
  },

  barcode_scan(i) {
    const dOtp = s(i.doctor_otp);
    const doc = dOtp && store.doctors.find((d) => d.doctor_otp === dOtp);
    if (!doc) fail(403, 'كود الطبيب / المسعف غير صحيح.');
    if (doc.status !== 'معتمد') fail(403, 'الحساب لم يُعتمد بعد، المسح للأطباء المعتمدين فقط.');
    const pid = s(i.patient_id).toUpperCase();
    const p = /^PAT-\d{1,8}$/.test(pid) && findPatient(pid);
    store.scan_logs = store.scan_logs || [];
    const now = cairoNow().dt;
    if (!p) { store.scan_logs.unshift({ datetime: now, doctor: doc.name, result: 'باركود غير معروف' }); saveStore(); return { ok: true, matched: false, message: 'الباركود غير مسجل في المحفظة.' }; }
    p.audit_logs = p.audit_logs || [];
    p.audit_logs.unshift({ datetime: now, doctor: doc.name, doctor_otp: dOtp, governorate: doc.governorate, facility: doc.facility_name, auth_method: 'مسح باركود/سوار', action: 'اطلاع طارئ على البيانات الحيوية بمسح الباركود' });
    store.scan_logs.unshift({ datetime: now, doctor: doc.name, patient_id: p.id, result: 'باركود' });
    store.scan_logs.length = Math.min(store.scan_logs.length, 500);
    saveStore();
    return { ok: true, matched: true, confidence: 100, patient: emergencySummary(p) };
  },

  analyze_prescription(i) {
    const dOtp = s(i.doctor_otp);
    const doc = dOtp && store.doctors.find((d) => d.doctor_otp === dOtp);
    if (!doc) fail(403, 'كود الطبيب غير صحيح.');
    if (doc.status !== 'معتمد') fail(403, 'قراءة الروشتات بالذكاء الاصطناعي للأطباء المعتمدين فقط.');
    if (!store.gemini_key) fail(412, 'مفتاح Gemini غير محفوظ بعد. أضفه من منطقة المطورين.');
    const img = s(i.image);
    const mime = ['image/jpeg', 'image/png', 'image/webp'].includes(s(i.mime)) ? s(i.mime) : 'image/jpeg';
    if (!img || img.length > 11 * 1024 * 1024 || !/^[A-Za-z0-9+/=]+$/.test(img)) fail(422, 'صورة الروشتة غير صالحة.');
    return geminiAnalyze(img, mime).then((r) => ({ ok: true, medicines: r.medicines, model: r.model }));
  },

  // ----- Developers area (graduation team only): token login, API stats, Gemini key storage -----
  dev_login(i) {
    const code = s(i.code);
    const expected = process.env.NHW_DEV_CODE || '';
    if (!code) fail(403, 'كود المطورين غير صحيح.');
    let name = devCodeOk(code);
    if (!name && expected && code === expected) name = 'مسؤول الخادم';
    if (!name && isMaster(code)) name = 'الكود الرئيسي';
    if (!name) fail(403, 'كود المطورين غير صحيح.');
    store.dev_tokens = store.dev_tokens || [];
    const token = crypto.randomBytes(24).toString('hex');
    store.dev_tokens.unshift({ token, name, at: cairoNow().dt });
    store.dev_tokens.length = Math.min(store.dev_tokens.length, 20);
    logChange(name, 'دخول منطقة المطورين', '', '');
    saveStore();
    return { ok: true, token, name };
  },

  dev_overview(i) {
    const name = devAuth(i);
    const pats = store.patients.map((p) => { const { face, otp, ...rest } = p; return Object.assign(rest, { face_enrolled: !!(face && face.consent && face.descriptor) }); });
    return { ok: true, developer: name, patients: pats, doctors: store.doctors.map((d) => ({ id: d.id, name: d.name, specialty: d.specialty, facility_name: d.facility_name, governorate: d.governorate, status: d.status, syndicate_id: d.syndicate_id })), prescriptions: store.issued_prescriptions.length };
  },

  dev_set_photo(i) {
    const name = devAuth(i);
    const p = findPatient(s(i.patient_id));
    if (!p || !p.face || !p.face.consent) fail(404, 'المريض غير موجود أو لم تُفعَّل بصمة وجهه.');
    const ph = i.photo ? validPhoto(i.photo) : '';
    if (i.photo && !ph) fail(422, 'الصورة غير صالحة.');
    const bt = s(i.blood_type); if (/^(A|B|AB|O)[+-]$/.test(bt)) { p.blood_type = bt; if (p.blood_card) p.blood_card.rh = bt; }
    if (ph) p.face.photos = [ph, ...((p.face.photos || []).filter((x) => x !== ph))].slice(0, 4);
    logChange(name, 'إضافة صورة مصغرة للمسح السريع (بموافقة)', p.id, p.full_name);
    saveStore();
    return { ok: true, id: p.id, photos: p.face.photos.length };
  },

  dev_copy_face_to_doctor(i) {
    const name = devAuth(i);
    const p = findPatient(s(i.patient_id));
    const d = store.doctors.find((x) => x.id === s(i.doctor_id) && x.demo);
    if (!p || !p.face || !p.face.consent || !p.face.descriptor) fail(404, 'المريض غير موجود أو لم تُفعَّل بصمة وجهه.');
    if (!d) fail(404, 'حساب الطبيب التجريبي غير موجود.');
    d.face = { descriptor: p.face.descriptor, extra: p.face.extra || [], consent: true, enrolled_at: cairoNow().dt, enrolled_by: name, photos: (p.face.photos || []).slice(0, 4) };
    logChange(name, 'نسخ بصمة الوجه إلى حساب طبيب تجريبي (بموافقة)', d.id, p.full_name);
    saveStore();
    return { ok: true, doctor: d.id };
  },

  dev_changes(i) {
    devAuth(i);
    return { ok: true, changes: (store.change_log || []).slice(0, 300) };
  },

  dev_add_patient(i) {
    const name = devAuth(i);
    const fullName = s(i.full_name);
    if (!fullName) fail(422, 'يرجى إدخال الاسم.');
    if (i.consent !== true) fail(422, 'يجب تأكيد موافقة الشخص صاحب الصورة.');
    const d = validDescriptor(i.descriptor);
    if (!d) fail(422, 'بصمة الوجه غير صالحة (لم يُكتشف وجه واضح في الصورة).');
    let newId; do { newId = 'PAT-' + rnd(2000, 9999); } while (findPatient(newId));
    const bt = s(i.blood_type, 'O+') || 'O+', gov = s(i.governorate, 'القاهرة') || 'القاهرة', now = cairoNow();
    const p = {
      id: newId, full_name: fullName, age: s(i.age), national_id: s(i.national_id) || 'غير مسجل (اختياري)', phone: s(i.phone, '01000000000') || '01000000000',
      relation: 'مريض مستقل', blood_type: bt, governorate: gov, address: s(i.address),
      blood_card: { card_no: s(i.blood_card_no) || ('BC-' + newId.slice(-4) + '-' + rnd(100000, 999999)), donor: i.donor === true, last_donation: s(i.last_donation), rh: bt, emergency_contact: s(i.emergency_contact), emergency_phone: s(i.emergency_phone) },
      allergies: splitList(i.allergies), chronic_diseases: splitList(i.chronic_diseases),
      otp: { code: otp(), expires_at: cairoNow(15).dt, active: true, rotated_at: Date.now() },
      alert_settings: { lead_minutes: 15, sms_whatsapp: true, notify_companion: true, upcoming_visit: true, file_access_alert: true },
      glucose_readings: [], medications: [], records: [],
      face: { descriptor: d, consent: true, enrolled_at: now.dt, enrolled_by: name },
      audit_logs: [{ datetime: now.dt, doctor: 'النظام المشفر', doctor_otp: '—', governorate: gov, facility: 'منطقة المطورين', auth_method: 'موافقة صريحة موثقة بواسطة ' + name, action: 'إضافة مريض + تفعيل المسح السريع بالوجه (بصمة رقمية + نسخة صغيرة من الصورة بموافقة صاحبها)' }],
    };
    store.patients.push(p);
    logChange(name, 'إضافة مريض بصورة وجه (بموافقة)', newId, fullName);
    saveStore();
    return { ok: true, id: newId };
  },

  doctor_face_login(i) {
    // Fixed doctor code (barcode value) first, then the doctor's own face.
    const code = s(i.doctor_code);
    if (i.__master === true) { const md = masterDoctor(); if (!md) fail(404, 'لا يوجد طبيب معتمد.'); store.active_doctor = safeFace(md); saveStore(); return { ok: true, master: true, doctor: safeFace(md), data: pub() }; }
    const d = code && store.doctors.find((x) => x.doctor_otp === code);
    const logF = (r) => { store.scan_logs = store.scan_logs || []; store.scan_logs.unshift({ datetime: cairoNow().dt, doctor: d ? d.name : '—', result: 'دخول طبيب: ' + r }); store.scan_logs.length = Math.min(store.scan_logs.length, 500); };
    if (!d) fail(404, 'كود الطبيب غير صحيح.');
    { const m = statusBlock(d); if (m) fail(403, m); }
    if (!d.face || !d.face.consent) { logF('لا توجد بصمة وجه'); saveStore(); fail(403, 'لا توجد بصمة وجه مسجلة لهذا الطبيب. سجّل بصمة الوجه أولاً.'); }
    const dd = validDescriptor(i.descriptor);
    if (!dd) fail(422, 'بصمة الوجه غير صالحة.');
    const best = Math.min(dist(d.face.descriptor, dd), ...((d.face.extra || []).map((x) => dist(x, dd))));
    if (best > FACE_THRESHOLD) { logF('وجه غير مطابق'); saveStore(); fail(403, 'الوجه لا يطابق الطبيب صاحب هذا الكود.'); }
    logF('نجاح'); store.active_doctor = safeFace(d); saveStore();
    return { ok: true, doctor: safeFace(d), data: pub() };
  },

  demo_login(i) {
    const d = demoDoctorFor(s(i.code));
    if (!d) fail(403, 'كود العرض غير صحيح أو وضع العرض متوقف.');
    store.active_doctor = Object.assign({}, d, { doctor_otp: s(i.code) });
    store.scan_logs = store.scan_logs || [];
    store.scan_logs.unshift({ datetime: cairoNow().dt, doctor: d.name, result: 'دخول بكود العرض التجريبي' });
    saveStore();
    return { ok: true, doctor: Object.assign({}, d, { doctor_otp: s(i.code) }), data: pub() };
  },

  dev_set_demo(i) {
    const name = devAuth(i);
    store.demo_enabled = i.on === true;
    logChange(name, store.demo_enabled ? 'تفعيل وضع العرض' : 'إيقاف وضع العرض', '', '');
    saveStore();
    return { ok: true, demo_mode: demoOn(), configured: !!process.env.NHW_DEMO_CODE };
  },

  doctor_status(i) {
    const d = store.doctors.find((x) => x.id === s(i.doctor_id) && !x.demo);
    if (!d) fail(404, 'الطلب غير موجود.');
    return { ok: true, status: d.status, reason: d.status === 'مرفوض' ? (d.rejection_reason || '') : '', name: d.name };
  },

  dev_pending_doctors(i) {
    devAuth(i);
    const list = store.doctors.filter((d) => !d.demo && d.status !== 'معتمد').map((d) => ({
      id: d.id, name: d.name, age: d.age, phone: d.phone, address: d.address, specialty: d.specialty, syndicate_id: d.syndicate_id,
      status: d.status, submitted_at: d.submitted_at || '', rejection_reason: d.rejection_reason || '', face_enrolled: !!(d.face && d.face.consent),
      degree_image: d.documents && typeof d.documents.degree_image === 'string' ? d.documents.degree_image : '',
      license_card_image: d.documents && typeof d.documents.license_card_image === 'string' ? d.documents.license_card_image : '',
    }));
    return { ok: true, doctors: list };
  },

  dev_review_doctor(i) {
    const name = devAuth(i);
    const d = store.doctors.find((x) => x.id === s(i.doctor_id) && !x.demo);
    if (!d) fail(404, 'الطبيب غير موجود.');
    const dec = s(i.decision);
    if (dec === 'approve') { d.status = 'معتمد'; d.rejection_reason = ''; d.reviewed_by = name; }
    else if (dec === 'reject') {
      const reason = s(i.reason);
      if (reason.length < 3) fail(422, 'اكتب سبب الرفض (3 أحرف على الأقل).');
      d.status = 'مرفوض'; d.rejection_reason = reason.slice(0, 300); d.reviewed_by = name;
    } else fail(422, 'قرار غير معروف.');
    d.reviewed_at = cairoNow().dt;
    logChange(name, dec === 'approve' ? 'اعتماد طبيب' : 'رفض طبيب', d.id, d.name);
    saveStore();
    return { ok: true, status: d.status };
  },

  dev_add_face_angle(i) {
    // Extra reference angle for a person who already gave consent (descriptor only, no image stored).
    const name = devAuth(i);
    const p = findPatient(s(i.patient_id));
    if (!p || !p.face || !p.face.consent) fail(404, 'لا يوجد مريض بموافقة مسجلة بهذا الرقم.');
    if (i.consent !== true) fail(422, 'يجب تأكيد موافقة صاحب الصورة.');
    const d = validDescriptor(i.descriptor);
    if (!d) fail(422, 'بصمة الوجه غير صالحة.');
    p.face.extra = (p.face.extra || []).concat([d]).slice(-6);
    logChange(name, 'إضافة زاوية وجه إضافية (بموافقة)', p.id, p.full_name);
    saveStore();
    return { ok: true, angles: 1 + p.face.extra.length };
  },

  dev_add_mock_patient(i) {
    // Name-only mock record (no photo, no face, no real health data) so team members are found by name search.
    const name = devAuth(i);
    const fullName = s(i.full_name);
    if (!fullName) fail(422, 'يرجى إدخال الاسم.');
    if (store.patients.some((p) => normName(p.full_name) === normName(fullName))) return { ok: true, existing: true };
    let newId; do { newId = 'PAT-' + rnd(2000, 9999); } while (findPatient(newId));
    const now = cairoNow();
    store.patients.push({
      id: newId, full_name: fullName, age: '', national_id: 'غير مسجل (اختياري)', phone: '01000000000', relation: 'مريض مستقل',
      blood_type: 'غير معروف (تجريبي)', governorate: 'غير محدد (تجريبي)', address: 'بيانات تجريبية (Mock)',
      blood_card: { card_no: 'BC-' + newId.slice(-4) + '-' + rnd(100000, 999999), donor: false, last_donation: '', rh: '', emergency_contact: '', emergency_phone: '' },
      allergies: [], chronic_diseases: ['لا يوجد (تجريبي)'], otp: { code: otp(), expires_at: cairoNow(15).dt, active: true, rotated_at: Date.now() },
      alert_settings: { lead_minutes: 15, sms_whatsapp: true, notify_companion: true, upcoming_visit: true, file_access_alert: true },
      glucose_readings: [], medications: [], records: [],
      audit_logs: [{ datetime: now.dt, doctor: 'النظام المشفر', doctor_otp: '—', governorate: '', facility: 'منطقة المطورين', auth_method: 'إضافة بواسطة ' + name, action: 'سجل تجريبي بالاسم فقط (بدون صورة أو وجه). يُحذف عند الطلب.' }],
    });
    logChange(name, 'إضافة سجل تجريبي بالاسم فقط', newId, fullName);
    saveStore();
    return { ok: true, id: newId };
  },

  dev_stats(i) {
    devAuth(i);
    return { ok: true, stats: {
      patients: store.patients.length,
      doctors: store.doctors.length,
      approved_doctors: store.doctors.filter((d) => d.status === 'معتمد').length,
      prescriptions: store.issued_prescriptions.length,
      examinations: store.examination_logs.length,
      scans: (store.scan_logs || []).length,
      uptime_sec: Math.round(process.uptime()),
      server_time: cairoNow().dt,
      gemini_configured: !!store.gemini_key,
      version: '1.0 (Node)',
    }, scan_logs: (store.scan_logs || []).slice(0, 50) };
  },

  set_gemini_key(i) {
    devAuth(i);
    const key = s(i.key);
    if (!/^(AIza|AQ\.)[\w.-]{20,120}$/.test(key)) fail(422, 'صيغة المفتاح غير صحيحة. مفاتيح AI Studio تبدأ بـ AIza أو AQ.');
    store.gemini_key = key;
    saveStore();
    return { ok: true, message: 'تم حفظ مفتاح Gemini على الخادم. لا يظهر في أي واجهة.' };
  },

  doctor_decision(i) {
    // Approval now needs a developer/admin session; use dev_review_doctor (with rejection reason).
    fail(403, 'الاعتماد من منطقة المطورين فقط (مع سبب الرفض).');
  },
};

// ---------- http ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.csv': 'text/csv; charset=utf-8', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream' };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()' };
const hits = new Map();
function limited(req, bucket, max) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
  const k = bucket + '|' + ip, now = Date.now(), e = hits.get(k);
  if (!e || now - e.t > 60000) { hits.set(k, { t: now, n: 1 }); return false; }
  return ++e.n > max;
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (n - v.t > 60000) hits.delete(k); }, 60000).unref();
function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS, SEC));
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { reject(new HttpErr(413, 'الملف المرفق كبير جداً.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try { const j = JSON.parse(raw); resolve(j && typeof j === 'object' && !Array.isArray(j) ? j : {}); } catch { reject(new HttpErr(400, 'صيغة الطلب غير صحيحة.')); }
    });
    req.on('error', reject);
  });
}
async function handleApi(req, res, url) {
  try {
    loadStore();
    const action = url.searchParams.get('action') || '';
    if (!Object.prototype.hasOwnProperty.call(actions, action)) return send(res, 400, { ok: false, message: 'طلب غير معروف' });
    const strict = ['patient_login_otp', 'doctor_login', 'doctor_face_login', 'demo_login', 'dev_set_demo', 'dev_review_doctor', 'open_session', 'face_scan', 'barcode_scan', 'enroll_face', 'dev_login', 'set_gemini_key', 'analyze_prescription', 'revoke_face'].includes(action);
    if (limited(req, 'api', 240) || (strict && limited(req, 'strict', 40))) return send(res, 429, { ok: false, message: 'محاولات كثيرة، حاول بعد دقيقة.' });
    const input = req.method === 'POST' ? await readBody(req) : {};
    delete input.__master;
    rotateDueOtps();
    if (process.env.NHW_MASTER_CODE) {
      const md = () => masterDoctor(), mp = () => masterPatient();
      for (const k of ['doctor_otp', 'national_id', 'syndicate_id', 'doctor_code']) if (isMaster(input[k])) { const d = md(); if (d) { input[k] = d.doctor_otp; input.__master = true; } }
      for (const k of ['credential', 'patient_otp', 'otp']) if (isMaster(input[k])) { const p = mp(); if (p) input[k] = p.otp.code; }
      if (isMaster(url.searchParams.get('credential'))) { const p = mp(); if (p) url.searchParams.set('credential', p.otp.code); }
    }
    currentAuth = authFor(s(input.credential || url.searchParams.get('credential')));
    if (demoOn() && action !== 'demo_login') for (const k of ['doctor_otp', 'national_id', 'syndicate_id', 'doctor_code']) { const dd = demoDoctorFor(input[k]); if (dd) input[k] = dd.doctor_otp; }
    const WRITES = ['register_patient', 'register_doctor', 'refresh_otp', 'revoke_otp', 'add_med', 'delete_med', 'confirm_dose', 'log_glucose', 'save_archive_rx', 'issue_rx', 'enroll_face', 'revoke_face', 'verify_doctor', 'update_doctor_location', 'doctor_decision', 'update_alert_settings', 'set_gemini_key'];
    Promise.resolve(actions[action](input, url.searchParams))
      .then((out) => {
        if (WRITES.includes(action)) {
          const dn = s(input.doctor_otp) && store.doctors.find((d) => d.doctor_otp === s(input.doctor_otp));
          const dev = s(input.token) && (store.dev_tokens || []).find((x) => x.token === s(input.token));
          logChange(dev ? dev.name : dn ? dn.name : 'تطبيق المحفظة', action, s(input.patient_id) || s(input.doctor_id), '');
          saveStore();
        }
        send(res, 200, out);
      })
      .catch((e) => { if (e instanceof HttpErr) return send(res, e.status, { ok: false, message: e.message }); console.error(e); send(res, 500, { ok: false, message: 'خطأ داخلي في الخادم.' }); });
  } catch (e) {
    if (e instanceof HttpErr) return send(res, e.status, { ok: false, message: e.message });
    console.error(e); send(res, 500, { ok: false, message: 'خطأ داخلي في الخادم.' });
  }
}
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/' ) p = '/index.html';
  if (p.split('/').some((seg) => seg.startsWith('.'))) { res.writeHead(404); return res.end('Not found'); }
  const file = path.resolve(WEB_ROOT, '.' + p);
  if (!file.startsWith(WEB_ROOT + path.sep) && file !== WEB_ROOT) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    res.writeHead(200, Object.assign({ 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' }, SEC));
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (url.pathname === '/health') { loadStore(); return send(res, 200, { ok: true, patients: store.patients.length, doctors: store.doctors.length }); }
  if (url.pathname === '/php/api.php' || url.pathname === '/api' || url.pathname === '/api/index') return handleApi(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, url);
});
if (require.main === module) {
  const start = () => server.listen(PORT, () => console.log(`NHW backend + web on :${PORT} (web root ${WEB_ROOT}, storage ${db.enabled() ? 'postgres' : 'json file'})`));
  if (db.enabled()) {
    const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    db.init(seed).then((s) => { store = s; for (const k of ['patients', 'doctors', 'sms_logs', 'examination_logs', 'issued_prescriptions']) if (!Array.isArray(store[k])) store[k] = []; start(); }).catch((e) => { console.error('DB init failed:', e.message); process.exit(1); });
  } else start();
}
// Serverless entry (Vercel): reload the shared state from Postgres on every request, and keep the function alive until the write-through finished.
let dbReady = false;
async function serverless(req, res) {
  if (!dbReady) { const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')); store = await db.init(seed); dbReady = true; }
  else store = await db.load(JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')));
  for (const k of ['patients', 'doctors', 'sms_logs', 'examination_logs', 'issued_prescriptions']) if (!Array.isArray(store[k])) store[k] = [];
  const done = new Promise((r) => res.on('close', r));
  const realEnd = res.end.bind(res);
  res.end = function (...a) { db.idle().then(() => realEnd(...a)); return res; }; // answer only after the database write finished
  server.emit('request', req, res);
  await done; await db.idle();
}
module.exports = { server, checkDrugSafety, serverless };
