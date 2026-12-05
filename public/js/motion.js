/* motion.js: حركات GSAP خفيفة + إعدادات مظهر الموقع (داخل القائمة الجانبية) */
(function () {
  var KEY = 'nhw-motion';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function enabled() {
    var s = localStorage.getItem(KEY);
    if (s === 'off') return false;
    if (s === 'on') return true;
    if (mq.matches) return false;
    var weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    return !weak;
  }
  function applyMotionClass() { root.classList.toggle('no-motion', !enabled()); }

  applyMotionClass();

  /* ---------- حركات GSAP ---------- */
  /* حركات خفيفة فقط: ظهور (opacity + translateY) لمرة واحدة. لا حركات مستمرة ولا بارالاكس ولا تأثيرات مرتبطة بالسكرول */
  var ctx = null, ioRef = null;
  function build() {
    if (ioRef) { ioRef.disconnect(); ioRef = null; }
    if (ctx) { ctx.revert(); ctx = null; }
    if (!enabled() || !window.gsap) return;
    gsap.config({ force3D: false });
    ctx = gsap.context(function () {
      if (document.querySelector('.hero-copy')) {
        gsap.from('.hero-copy > *, .hero-visual', { y: 18, opacity: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out', clearProps: 'all' });
      }
      var els = gsap.utils.toArray('.section-heading, .service-card, .doctor-showcase-card');
      if (!window.IntersectionObserver) return;
      els.forEach(function (el) { gsap.set(el, { opacity: 0, y: 20 }); });
      ioRef = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          ioRef.unobserve(e.target);
          gsap.to(e.target, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'all' });
        });
      }, { rootMargin: '0px 0px -8% 0px' });
      els.forEach(function (el) { ioRef.observe(el); });
    });
  }

  /* حركة فتح المساعد الذكي */
  function wrapChat() {
    if (typeof window.toggleLocalChat !== 'function' || window.toggleLocalChat.__wrapped) return;
    var orig = window.toggleLocalChat;
    var wrapped = function (force) {
      var panel = document.getElementById('local-chat-panel');
      var wasOpen = panel && panel.classList.contains('open');
      var r = orig.apply(this, arguments);
      var isOpen = panel && panel.classList.contains('open');
      if (isOpen && !wasOpen && enabled() && window.gsap) {
        gsap.killTweensOf(panel);
        gsap.fromTo(panel, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: 'power2.out', clearProps: 'transform,opacity' });
      }
      return r;
    };
    wrapped.__wrapped = true;
    window.toggleLocalChat = wrapped;
  }

  /* ---------- زر الحركة داخل القائمة الجانبية ---------- */
  function addSettings() {
    var body = document.querySelector('#side-drawer .drawer-body');
    if (!body || document.getElementById('motion-settings')) return false;
    var sec = document.createElement('div');
    sec.id = 'motion-settings';
    sec.innerHTML =
      '<span class="drawer-section-label">الحركة</span>' +
      '<label class="toggle-item" style="margin-bottom:0;"><span><span class="toggle-title">الحركات والأنيميشن</span><span class="toggle-desc">تشغيل أو إيقاف حركات الموقع (أخف على الأجهزة الضعيفة)</span></span>' +
      '<span class="toggle-switch"><input id="motion-toggle" type="checkbox"><span class="toggle-slider"></span></span></label>';
    body.insertBefore(sec, body.lastElementChild);
    var tgl = sec.querySelector('#motion-toggle');
    tgl.checked = enabled();
    tgl.addEventListener('change', function () {
      localStorage.setItem(KEY, tgl.checked ? 'on' : 'off'); applyMotionClass(); build();
    });
    return true;
  }

  function init() {
    build(); wrapChat();
    if (!addSettings()) {
      var n = 0, t = setInterval(function () { if (addSettings() || ++n > 40) clearInterval(t); wrapChat(); }, 150);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
