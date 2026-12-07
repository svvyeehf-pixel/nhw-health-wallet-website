/* scan-i18n.js: makes the emergency quick-scan page follow the site language (ar/en) chosen in the side menu. */
/* nav-i18n.js: translates the quick-scan entry points and face card when the site language is English. */
(function () {
  'use strict';
  var P = [
    ["المسح السريع للطوارئ (بالوجه)", "Emergency Quick Scan (Face)"],
    ["المسح السريع للطوارئ بالوجه", "Emergency Face Quick Scan"],
    ["المسح السريع للطوارئ", "Emergency Quick Scan"],
    ["المسح السريع بالوجه", "Face Quick Scan"],
    ["منطقة المطورين", "Developers Area"],
    ["طبيب معتمد يتعرف عليك بمسح وجهك في الطوارئ ويرى بياناتك الحيوية. يُحفظ رقم التعريف فقط (لا صورة)، وكل اطلاع يُسجَّل، ويمكنك الإلغاء في أي وقت.", "An approved doctor can recognize you by scanning your face in an emergency and see your vital data. Only a numeric ID is saved (no photo), every access is logged, and you can cancel any time."],
    ["غير مفعّل", "Not enabled"],
    ["مفعّل", "Enabled"],
    ["إلغاء التفعيل وحذف بصمة الوجه", "Disable and delete face print"],
    ["أوافق صراحةً على استخدام بصمة وجهي للاطلاع على بياناتي الطبية الحيوية في حالات الطوارئ فقط.", "I explicitly agree to use my face print to view my vital medical data in emergencies only."],
    ["تفعيل بالكاميرا الأمامية", "Enable with front camera"],
    ["جاري تجهيز نموذج التعرف على الوجه...", "Preparing the face recognition model..."],
    ["جاري تشغيل الكاميرا...", "Starting the camera..."],
    ["لا يوجد وجه واضح. قرّب وجهك من الكاميرا", "No clear face. Move closer to the camera."],
    ["لم يتم التقاط وجه واضح. حاول بإضاءة أفضل.", "No clear face captured. Try better lighting."],
    ["تعذر التفعيل", "Could not enable"],
    ["تعذر الإلغاء", "Could not cancel"],
    ["تم تفعيل المسح السريع بالوجه.", "Face quick scan enabled."],
    ["تم إلغاء المسح السريع وحذف بصمة الوجه.", "Quick scan cancelled and face print deleted."]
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
