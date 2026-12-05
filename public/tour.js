/* tour.js: guided tour ("كيف أستخدم المحفظة؟") for the website and the app.
   The user first picks a view (patient or doctor); the tour explains the pages and
   data panels from that view only, then lands on the register/login page. */
(function () {
  'use strict';
  var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
  var T = {
    index: [
      { s: '.hero-copy', t: 'ما هي المحفظة الصحية؟', d: 'ملف طبي واحد مشفر للمريض: الأدوية والتحاليل والروشتات في مكان واحد بدل الأوراق المتفرقة.', who: 'للجميع' },
      { s: '.header-actions .btn-navy', t: 'دخول المريض', d: 'يدخل المريض بكود OTP الخاص به أو برقمه القومي ليرى لوحة المتابعة.', who: 'للمريض' },
      { s: '.header-actions .btn-outline', t: 'تسجيل الطبيب', d: 'يسجّل الطبيب باسمه وعمره وعنوانه وتخصصه ورقم القيد النقابي، ويرفع صورة كارنيه المزاولة وصورة شهادة التخرج وصورة وجهه. بعد الإرسال يظهر طلبك قيد المراجعة بانتظار رد الإدارة.', who: 'للطبيب' },
      { s: '.header-actions .btn-outline', t: 'الاعتماد والدخول', d: 'لا يدخل الطبيب إلا بعد موافقة الإدارة. إذا رُفض الطلب تظهر لك صفحة الرفض مع السبب. بعد الموافقة تدخل بكودك الثابت، ثم يُطلب مسح وجهك للتأكد.', who: 'للطبيب' },
      { s: '.hero-actions', t: 'إنشاء محفظة جديدة', d: 'اضغط إنشاء محفظة. اكتب اسمك وعمرك ورقمك القومي (اختياري) ومحافظتك، واختر أمراضك المزمنة أو اكتب مرضاً آخر، وأضف صورة روشتة إن أردت. يمكنك أيضاً إضافة صور وجهك لبصمة وجه سريعة للطوارئ، وهذا اختياري ويحتاج موافقتك.', who: 'للمريض' },
      { s: '.hero-actions', t: 'ماذا يحدث بعد التسجيل؟', d: 'بعد الضغط على إنشاء المحفظة تظهر لك رسالة بكود OTP، ثم تُفتح لوحة المريض مباشرة. فيها كود الجلسة الذي تعطيه للطبيب، وقياس السكر، وأدويتك، وسجل من اطلع على ملفك. احتفظ بالكود، وتقدر تجدده من اللوحة.', who: 'للمريض' },
      { s: '#hero-scan-btn', t: 'المسح السريع للطوارئ', d: 'يفتح الكاميرا للتعرف على المريض المشترك وعرض فصيلة دمه وحساسيته وأدويته بسرعة. للأطباء والمسعفين المعتمدين، وكل مسح يُسجَّل.', who: 'للطبيب والمسعف' },
      { s: '#local-chat-fab', t: 'المساعد الصحي', d: 'يجيب عن الأسئلة الأساسية ويفحص تعارض الأدوية ويتابع قياسات السكر.', who: 'للمريض' }
    ],
    patient: [
      { s: '.control-bar', t: 'الملف النشط', d: 'اسم المريض وحالته. ومن هنا تعرض كود الجلسة للطبيب.', who: 'للمريض' },
      { s: '#otp-code-display', t: 'كود الجلسة', d: 'أهم بيان للمريض: يعطيه للطبيب ليفتح ملفه. لا يفتح الملف بدونه، وتقدر تجدده أو تلغيه في أي وقت.', who: 'للمريض' },
      { s: '#glucose-form', t: 'قياس السكر', d: 'أهم قياس للمتابعة: سجّل قراءتك وسيحدد التطبيق إن كانت طبيعية أو مرتفعة أو منخفضة، ويرسل تنبيهاً عند الخطر.', who: 'للمريض' },
      { s: '#face-card', t: 'المسح السريع بالوجه', d: 'اختياري. بعد موافقتك الصريحة يستطيع طبيب معتمد في الطوارئ عرض بياناتك الحيوية بمسح وجهك. تقدر تلغيه في أي وقت.', who: 'للمريض' },
      { s: '#barcode-card', t: 'بطاقة الباركود / السوار', d: 'اطبع بطاقتك واحتفظ بها. بمسحها يتعرف عليك الطبيب المعتمد في الطوارئ، ويُسجَّل كل اطلاع.', who: 'للمريض' },
      { s: '[data-tab="tab-meds"]', t: 'أدويتي', d: 'أضف دواء وسيفحص النظام تعارضه مع أدويتك وأمراضك قبل الحفظ.', who: 'للمريض' }
    ],
    doctor: [
      { s: '#doc-fixed-otp-badge', t: 'كود الطبيب', d: 'أهم بيان للطبيب: كودك الثابت. يُستخدم مع كود المريض معاً لفتح الجلسة (تحقق مزدوج).', who: 'للطبيب' },
      { s: '#session-gate-form', t: 'فتح جلسة معاينة', d: 'اكتب كود الطبيب وكود المريض (التحقق المزدوج). تُسجَّل المعاينة في لوحة الإدارة.', who: 'للطبيب' },
      { s: '#portal-subnav', t: 'أقسام الطبيب', d: 'الكشف والروشتة، تغيير موقع العمل، أرشيف الروشتات، وبيانات الاعتماد.', who: 'للطبيب' },
      { s: '#issue-rx-form', t: 'كتابة الروشتة', d: 'التشخيص والأدوية، وسيحذّرك النظام من تعارض الأدوية والحساسية قبل التوقيع.', who: 'للطبيب' },
      { s: '#consultation-workspace', t: 'بيانات المعاينة', d: 'بعد فتح الجلسة تظهر هنا أهم بيانات المريض: فصيلة الدم والحساسية والأدوية الحالية والتشخيص.', who: 'للطبيب' }
    ],
    moh: [
      { s: '#moh-gov-filter', t: 'نطاق الرصد', d: 'اختر محافظة أو كل المحافظات لعرض الأرقام.', who: 'للإدارة' },
      { s: '#portal-subnav', t: 'أقسام الإدارة', d: 'سجل المعاينات الحي، الترصد الوبائي، واعتماد الأطباء الجدد.', who: 'لوزارة الصحة' },
      { s: '#admin-examinations-tbody', t: 'سجل المعاينات', d: 'كل طبيب دخل ملف أي مريض يظهر هنا بكوده والوقت.', who: 'للإدارة' }
    ],
    dev: [
      { s: '#dev-auth', t: 'دخول المطورين', d: 'منطقة فريق المشروع فقط. تدخل بكود الفريق.', who: 'للجميع' },
      { s: '#dev-panel', t: 'لوحة المطورين', d: 'حالة الخادم وعنوان الـ API وسجل عمليات المسح ومفتاح الذكاء الاصطناعي.', who: 'للجميع' }
    ],
    scan: [
      { s: '#scan-auth', t: 'تأكيد هوية الطبيب', d: 'المسح مسموح للطبيب أو المسعف المعتمد فقط. اكتب كودك للمتابعة.', who: 'للطبيب والمسعف' },
      { s: '#scan-mode', t: 'طريقتان للتعرف', d: 'مسح الوجه للمشتركين المفعّلين بموافقتهم، أو مسح الباركود المطبوع على بطاقة المريض أو سواره.', who: 'للطبيب والمسعف' },
      { s: '.scan-privacy', t: 'الخصوصية', d: 'يعمل فقط مع من وافق صراحةً على المسح السريع، وكل عملية مسح تُسجَّل في سجل المريض.', who: 'للجميع' }
    ]
  };
  var ROLE_MATCH = { patient: /للمريض|للجميع|للجمهور/, doctor: /للطبيب|للمسعف|للجميع|للجمهور/ };

  var steps = [], i = 0, ov, ring, card, speak = false;
  var $ = function (q) { return document.querySelector(q); };
  var synth = window.speechSynthesis;

  function build() {
    if (ov) return;
    ov = document.createElement('div'); ov.id = 'tour-ov';
    ov.innerHTML =
      '<div id="tour-choose" role="dialog" aria-live="polite"><h3>كيف أستخدم المحفظة؟</h3><p>اختر وجهة النظر وسأشرح لك الموقع والتطبيق خطوة بخطوة من زاويتها:</p>' +
      '<div class="tour-roles"><button type="button" id="tour-role-patient">أنا مريض</button><button type="button" id="tour-role-doctor">أنا طبيب / مسعف</button></div>' +
      '<button type="button" id="tour-cancel" class="tour-cancel">إلغاء</button></div>' +
      '<div id="tour-ring"></div><div id="tour-card" role="dialog" aria-live="polite"><div class="tour-who" id="tour-who"></div><h3 id="tour-title"></h3><p id="tour-text"></p><div class="tour-foot"><span id="tour-count"></span><div class="tour-btns"><button type="button" id="tour-voice" aria-label="قراءة صوتية" title="قراءة صوتية">🔈</button><button type="button" id="tour-skip">تخطي</button><button type="button" id="tour-prev">السابق</button><button type="button" id="tour-next">التالي</button></div></div></div>';
    document.body.appendChild(ov);
    ring = $('#tour-ring'); card = $('#tour-card');
    $('#tour-role-patient').onclick = function () { begin('patient'); };
    $('#tour-role-doctor').onclick = function () { begin('doctor'); };
    $('#tour-cancel').onclick = function () { end(false); };
    $('#tour-next').onclick = function () { go(i + 1); };
    $('#tour-prev').onclick = function () { go(i - 1); };
    $('#tour-skip').onclick = function () { end(false); };
    var v = $('#tour-voice'); if (!synth) v.style.display = 'none';
    v.onclick = function () { speak = !speak; v.textContent = speak ? '🔊' : '🔈'; if (speak) say(steps[i]); else if (synth) synth.cancel(); };
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
  }
  var voice = null;
  function pickVoice() {
    if (voice || !synth) return voice;
    var vs = synth.getVoices ? synth.getVoices() : [];
    var ar = vs.filter(function (v) { return /^ar/i.test(v.lang); });
    var rank = function (v) { var n = (v.name || '') + ' ' + v.lang; return (/ar[-_]EG/i.test(v.lang) ? 3 : 0) + (/Natural|Online|Google|Neural|Hoda|Salma|Shakir|Naayf|Hamed|Laila/i.test(n) ? 4 : 0) + (v.localService ? 0 : 1); };
    ar.sort(function (a, b) { return rank(b) - rank(a); });
    voice = ar[0] || null; return voice;
  }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', function () { voice = null; pickVoice(); });
  function say(st) {
    if (!speak || !synth || !st) return;
    synth.cancel();
    var u = new SpeechSynthesisUtterance(st.t + '. ' + st.d);
    var v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'ar-EG';
    u.volume = 1; u.rate = 0.93; u.pitch = 1.02; synth.speak(u);
  }
  function visible(el) { var r = el.getBoundingClientRect(); return el && r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function start() {
    closeLayers(); build();
    $('#tour-choose').style.display = 'block'; card.style.display = 'none'; ring.style.display = 'none';
    ov.classList.add('on'); document.documentElement.classList.add('tour-on');
  }
  function begin(role) {
    var all = (T[page] || T.index).filter(function (s) { var el = $(s.s); return el && visible(el); });
    steps = all.filter(function (s) { return ROLE_MATCH[role].test(s.who); });
    if (!steps.length) steps = all;
    if (!steps.length) return end(false);
    $('#tour-choose').style.display = 'none'; card.style.display = ''; ring.style.display = '';
    i = -1; go(0);
  }
  function closeLayers() { if (window.__nhwBack) { var n = 0; while (n++ < 4 && window.__nhwBack()) {} } }
  function go(n) {
    if (n < 0) n = 0;
    if (n >= steps.length) return end(true);
    i = n; var st = steps[i], el = $(st.s);
    $('#tour-who').textContent = st.who; $('#tour-title').textContent = st.t; $('#tour-text').textContent = st.d;
    $('#tour-count').textContent = (i + 1) + ' / ' + steps.length;
    $('#tour-prev').style.visibility = i === 0 ? 'hidden' : 'visible';
    $('#tour-next').textContent = i === steps.length - 1 ? 'تم' : 'التالي';
    el.scrollIntoView({ block: 'center', behavior: 'auto' });
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    setTimeout(place, 60); say(st);
  }
  function place() {
    if (!ov || !ov.classList.contains('on') || !steps[i] || card.style.display === 'none') return;
    var el = $(steps[i].s); if (!el) return;
    var r = el.getBoundingClientRect(), pad = 6, vw = window.innerWidth, vh = window.innerHeight;
    var top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad), w = Math.min(vw - 8, r.width + pad * 2), h = Math.min(vh - 8, r.height + pad * 2);
    ring.style.cssText = 'top:' + top + 'px;left:' + left + 'px;width:' + w + 'px;height:' + h + 'px';
    var ch = card.offsetHeight, below = vh - (top + h), cy;
    cy = below >= ch + 16 ? top + h + 12 : (top >= ch + 16 ? top - ch - 12 : Math.max(8, vh - ch - 12));
    card.style.top = cy + 'px';
  }
  function end(finished) {
    if (synth) synth.cancel();
    if (ov) ov.classList.remove('on');
    document.documentElement.classList.remove('tour-on');
    try { localStorage.setItem('nhw_tour_seen', '1'); } catch (e) {}
    if (finished) {
      if (page !== 'index') { location.href = 'index.html'; }
      else { var c = $('.hero-actions'); if (c) setTimeout(function () { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 150); }
    }
  }

  function mountButton() {
    if (document.getElementById('tour-btn')) return;
    var b = document.createElement('button'); b.id = 'tour-btn'; b.type = 'button'; b.setAttribute('aria-label', 'كيف أستخدم المحفظة؟');
    b.innerHTML = '<span class="tour-q"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block"><path d="M8.5 9a3.5 3.5 0 1 1 5.2 3c-1 .6-1.7 1.3-1.7 2.5"/><line x1="12" y1="19" x2="12" y2="19.01"/></svg></span><span class="tour-lbl">طريقة الاستخدام</span>';
    b.onclick = start; document.body.appendChild(b);
    try { if (!localStorage.getItem('nhw_tour_seen') && page === 'index') b.classList.add('pulse'); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountButton); else mountButton();
  window.nhwStartTour = start;
})();
