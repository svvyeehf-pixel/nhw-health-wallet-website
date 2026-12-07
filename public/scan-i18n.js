/* scan-i18n.js: makes the emergency quick-scan page follow the site language (ar/en) chosen in the side menu. */
(function () {
  'use strict';
  var P = [
    ['المسح السريع للطوارئ | المحفظة الصحية القومية', 'Emergency Quick Scan | National Health Wallet'],
    ['للأطباء والمسعفين المعتمدين فقط', 'For certified doctors and paramedics only'],
    ['يعمل المسح السريع مع المشتركين الذين فعّلوه بموافقتهم الصريحة. كل عملية مسح تُسجَّل في سجل وصول المريض باسم الطبيب. هذا نموذج أولي لمشروع تخرج ببيانات تجريبية.', 'Quick scan only works for patients who enabled it with their explicit consent. Every scan is recorded in the patient\'s access log under the doctor\'s name. This is a graduation project prototype with demo data.'],
    ['1. تأكيد هوية الطبيب / المسعف', '1. Verify doctor / paramedic identity'],
    ['كود الطبيب الثابت', 'Doctor fixed code'],
    ['اكتب كود الطبيب هنا (٦ أرقام، أو كود الحساب التجريبي بالحروف والشرطة). كود المريض بيتكتب في الخطوة التالية في خانة المريض.', 'Enter the doctor code here (6 digits, or the demo account code with letters and a dash). The patient code is entered in the next step.'],
    ['متابعة', 'Continue'],
    ['2. اختر طريقة التعرف على المريض', '2. Choose how to identify the patient'],
    ['مسح الوجه', 'Face scan'],
    ['مسح الباركود أو السوار', 'Barcode / bracelet scan'],
    ['مسح الباركود / السوار', 'Barcode / bracelet scan'],
    ['بحث بالاسم', 'Search by name'],
    ['3. ابحث بالاسم', '3. Search by name'],
    ['اكتب حرفين أو أكثر من الاسم. تظهر بيانات الطوارئ فقط.', 'Type 2 or more letters of the name. Only emergency data is shown.'],
    ['اكتب حرفين أو أكثر من الاسم (عربي أو إنجليزي). تظهر بيانات الطوارئ فقط.', 'Type 2 or more letters of the name. Only emergency data is shown.'],
    ['اكتب هنا الكود', 'Type the code here'],
    ['مثال: محمد', 'Example: Mohamed'],
    ['رجوع', 'Back'],
    ['محفظة صحية', 'Health Wallet'],
    ['مثال: ', 'Example: '],
    ['طريقة الاستخدام', 'How to use'],
    ['3. امسح باركود المريض', '3. Scan the patient barcode'],
    ['وجّه الكاميرا نحو الباركود المطبوع على بطاقة المريض أو السوار.', 'Point the camera at the barcode printed on the patient card or bracelet.'],
    ['جاري تشغيل الكاميرا...', 'Starting the camera...'],
    ['إدخال رقم المريض يدوياً', 'Enter patient ID manually'],
    ['رقم المريض', 'Patient ID'],
    ['اكتب رقم المريض', 'Enter patient ID'],
    ['بحث وعرض البيانات الحيوية', 'Search and show vital data'],
    ['3. امسح وجه المصاب', '3. Scan the patient\'s face'],
    ['وجّه الكاميرا الأمامية نحو الوجه داخل الإطار.', 'Point the front camera at the face inside the frame.'],
    ['اضغط ابدأ المسح', 'Press Start scan'],
    ['ابدأ المسح', 'Start scan'],
    ['مسح جديد', 'New scan'],
    ['إيقاف', 'Stop'],
    ['الرئيسية', 'Home'],
    ['كود الطبيب غير صحيح.', 'Incorrect doctor code.'],
    ['الحساب لم يُعتمد بعد، المسح السريع للأطباء المعتمدين فقط.', 'Account not approved yet. Quick scan is for approved doctors only.'],
    ['الحساب لم يُعتمد بعد، المسح للأطباء المعتمدين فقط.', 'Account not approved yet. Scan is for approved doctors only.'],
    ['أدخل كود الطبيب وليس رقم القيد.', 'Enter the doctor code, not the syndicate number.'],
    ['مرحباً ', 'Welcome '],
    ['تم إيقاف المسح', 'Scan stopped'],
    ['تم إيقاف الكاميرا', 'Camera stopped'],
    ['هذا الجهاز لا يدعم الكاميرا', 'This device does not support the camera'],
    ['جاري تجهيز نموذج التعرف على الوجه...', 'Preparing the face recognition model...'],
    ['جاري البحث عن وجه...', 'Looking for a face...'],
    ['انتهى الوقت. حاول مرة أخرى مع إضاءة أفضل.', 'Time is up. Try again with better lighting.'],
    ['خطأ في التعرف: ', 'Recognition error: '],
    ['لا يوجد وجه واضح. قرّب الوجه من الإطار', 'No clear face. Move the face closer to the frame'],
    ['تم رصد وجه... ثبّت الوضع', 'Face detected... hold still'],
    ['جاري المطابقة...', 'Matching...'],
    ['تم العثور على تطابق. أكّد هويتك ببصمة/وجه الهاتف...', 'Match found. Confirm your identity with the phone fingerprint/face...'],
    ['فعّل بصمة أو قفل شاشة على الهاتف لاستخدام هذه الخطوة.', 'Enable a fingerprint or screen lock on the phone to use this step.'],
    ['لم يتم تأكيد هوية مستخدم الجهاز. لن يُعرض الملف.', 'Device user identity was not confirmed. The file will not be shown.'],
    ['تعذر المسح', 'Scan failed'],
    ['لا يوجد تطابق مع أي مشترك مفعّل للمسح السريع.', 'No match with any patient who enabled quick scan.'],
    ['لا يوجد تطابق', 'No match'],
    ['تم التعرف على المريض', 'Patient identified'],
    ['سُجّل هذا الاطلاع في سجل وصول المريض باسم الطبيب.', 'This access was recorded in the patient\'s access log under the doctor\'s name.'],
    ['سُجّل هذا الاطلاع في سجل وصول كل مريض باسم الطبيب.', 'This access was recorded in each patient\'s access log under the doctor\'s name.'],
    ['اكتب حرفين على الأقل.', 'Type at least 2 letters.'],
    ['تعذر البحث', 'Search failed'],
    ['لا توجد نتائج مطابقة.', 'No matching results.'],
    ['الكاميرا غير متاحة على هذا الجهاز. استخدم الإدخال اليدوي.', 'Camera not available on this device. Use manual entry.'],
    ['وجّه الكاميرا نحو الباركود', 'Point the camera at the barcode'],
    ['تعذر تشغيل الكاميرا. استخدم الإدخال اليدوي.', 'Could not start the camera. Use manual entry.'],
    ['جاري البحث عن المريض...', 'Searching for the patient...'],
    ['الباركود غير مسجل في المحفظة.', 'Barcode is not registered in the wallet.'],
    ['المريض غير موجود.', 'Patient not found.'],
    ['بصمة الوجه غير صالحة.', 'Invalid face print.'],
    ['كود الطبيب / المسعف غير صحيح.', 'Incorrect doctor / paramedic code.'],
    ['أدخل كود التحقق الحالي للمريض لتأكيد الهوية.', 'Enter the patient\'s current verification code to confirm identity.'],
    ['يجب موافقة المريض الصريحة لتفعيل المسح السريع.', 'The patient\'s explicit consent is required to enable quick scan.'],
    ['لم يتم السماح باستخدام الكاميرا. فعّل إذن الكاميرا للتطبيق من إعدادات الهاتف.', 'Camera permission was not granted. Enable it for the app in the phone settings.'],
    ['لم يتم العثور على كاميرا أمامية في هذا الجهاز.', 'No front camera found on this device.'],
    ['الكاميرا مستخدمة من تطبيق آخر. أغلقه وحاول مرة أخرى.', 'The camera is used by another app. Close it and try again.'],
    ['تعذر تشغيل الكاميرا أو تحميل نموذج التعرف على الوجه.', 'Could not start the camera or load the face recognition model.'],
    ['فصيلة الدم', 'Blood type'],
    ['بيانات طوارئ فقط', 'Emergency data only'],
    ['الحساسية', 'Allergies'],
    ['الأمراض المزمنة', 'Chronic diseases'],
    ['كارت الدم', 'Blood card'],
    ['العنوان', 'Address'],
    ['جهة اتصال الطوارئ', 'Emergency contact'],
    ['غير مسجلة', 'Not registered'],
    ['لا يوجد', 'None'],
    ['اتصال بجهة الطوارئ', 'Call emergency contact'],
    ['اتصال بالمريض', 'Call patient'],
    ['متبرع', 'Donor'],
    ['آخر تبرع', 'Last donation'],
    [' سنة', ' yrs'],
    ['المحفظة الصحية القومية', 'National Health Wallet']
  ];
  P.sort(function (a, b) { return b[0].length - a[0].length; });
  var originals = new Map();
  function lang() { return (window.getAppLanguage ? window.getAppLanguage() : localStorage.getItem('nhw_lang')) === 'en' ? 'en' : 'ar'; }
  function toEn(s) {
    var t = s;
    P.forEach(function (p) { if (t.indexOf(p[0]) >= 0) t = t.split(p[0]).join(p[1]); });
    return t;
  }
  var busy = false;
  function node(n) {
    var v = n.nodeValue, has = originals.has(n);
    if (lang() === 'ar') { if (has) { var o = originals.get(n); originals.delete(n); if (v !== o) n.nodeValue = o; } return; }
    if (!/[ء-ي]/.test(v)) return;
    var e = toEn(v); if (e === v) return;
    originals.set(n, v);
    n.nodeValue = e;
  }
  function attrs(el) {
    if (!el.getAttribute) return;
    var ph = el.getAttribute('placeholder');
    if (ph) {
      if (!el.__phAr && /[ء-ي]/.test(ph)) el.__phAr = ph;
      if (el.__phAr) el.setAttribute('placeholder', lang() === 'en' ? toEn(el.__phAr) : el.__phAr);
    }
  }
  function walk(root) {
    busy = true;
    try {
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
      var list = []; while ((n = w.nextNode())) list.push(n);
      list.forEach(node);
      if (root.querySelectorAll) root.querySelectorAll('[placeholder]').forEach(attrs);
      if (root === document.body) { if (!document.__tAr && /[ء-ي]/.test(document.title)) document.__tAr = document.title; if (document.__tAr) document.title = lang() === 'en' ? toEn(document.__tAr) : document.__tAr; }
    } finally { busy = false; }
  }
  function all() {
    originals.forEach(function (o, n) { if (!n.isConnected) originals.delete(n); });
    document.documentElement.lang = lang(); document.documentElement.dir = lang() === 'en' ? 'ltr' : 'rtl';
    walk(document.body);
  }
  function init() {
    all();
    new MutationObserver(function (ms) {
      if (busy) return;
      var roots = [];
      ms.forEach(function (m) { if (m.type === 'characterData') { busy = true; node(m.target); busy = false; } else m.addedNodes.forEach(function (a) { roots.push(a); }); });
      roots.forEach(function (a) { if (a.nodeType === 3) { busy = true; node(a); busy = false; } else if (a.nodeType === 1) walk(a); });
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
    var prev = window.setAppLanguage;
    if (typeof prev === 'function') window.setAppLanguage = function () { var r = prev.apply(this, arguments); all(); return r; };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
