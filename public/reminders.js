/* reminders.js: local medication reminders (on-device only, works offline, nothing sent to the server). */
(function () {
  'use strict';
  var KEY = 'nhw_med_reminders';
  var LN = function () { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; };
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(l) { localStorage.setItem(KEY, JSON.stringify(l)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nid(rid, i) { return (parseInt(rid.slice(-6), 36) % 1000000) * 100 + i; }
  var MAXN = 40;
  function occurrences(r) {
    var now = Date.now(), out = [];
    if (r.kind === 'once') { var t = r.at; if (t > now) out.push(t); }
    else if (r.kind === 'every') {
      var step = r.hours * 3600000, t2 = r.start;
      while (t2 <= now) t2 += step;
      for (var i = 0; i < MAXN; i++) out.push(t2 + i * step);
    } else if (r.kind === 'daily') {
      for (var d = 0; d < 14 && out.length < MAXN; d++) r.times.forEach(function (hm) {
        var p = hm.split(':'), x = new Date(); x.setDate(x.getDate() + d); x.setHours(+p[0], +p[1], 0, 0);
        if (x.getTime() > now) out.push(x.getTime());
      });
      out.sort(function (a, b) { return a - b; }); out = out.slice(0, MAXN);
    }
    return out;
  }
  async function perm() {
    var p = LN(); if (!p) return false;
    var s = await p.checkPermissions();
    if (s.display !== 'granted') s = await p.requestPermissions();
    return s.display === 'granted';
  }
  async function cancelAll(r) {
    var p = LN(); if (!p) return;
    var ids = []; for (var i = 0; i < 100; i++) ids.push({ id: nid(r.id, i) });
    try { await p.cancel({ notifications: ids }); } catch (e) {}
  }
  async function schedule(r) {
    var p = LN(); if (!p) return;
    await cancelAll(r);
    var occ = occurrences(r).slice(0, MAXN);
    if (!occ.length) return;
    try { await p.createChannel({ id: 'meds', name: 'تذكير الدواء', importance: 5, vibration: true }); } catch (e) {}
    await p.schedule({ notifications: occ.map(function (t, i) {
      return { id: nid(r.id, i), title: 'حان موعد الدواء 💊', body: 'خُذ دواءك: ' + r.name + (r.dose ? ' (' + r.dose + ')' : ''), channelId: 'meds', schedule: { at: new Date(t), allowWhileIdle: true } };
    }) });
  }
  async function rescheduleAll() { var l = load(); for (var i = 0; i < l.length; i++) { try { await schedule(l[i]); } catch (e) {} } }
  function fmt(t) { return new Date(t).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }); }
  function desc(r) {
    if (r.kind === 'once') return 'مرة واحدة: ' + fmt(r.at);
    if (r.kind === 'every') return 'كل ' + r.hours + ' ساعة، بدءاً من ' + fmt(r.start);
    return 'يومياً: ' + r.times.join(' ، ');
  }
  function ui() {
    var fab = document.createElement('button');
    fab.id = 'medr-fab'; fab.className = 'btn btn-primary'; fab.innerHTML = '<svg class="medr-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;vertical-align:-3px;margin-inline-end:.35em"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><line x1="9.2" y1="9.2" x2="14.8" y2="14.8"/></svg><span>تذكير الدواء</span>';
    fab.style.cssText = 'position:fixed;bottom:84px;inset-inline-start:14px;z-index:90;border-radius:var(--radius-pill);box-shadow:var(--shadow-sm)';
    document.body.appendChild(fab);
    var ov = document.createElement('div');
    ov.className = 'modal-backdrop'; ov.style.zIndex = '10000';
    ov.innerHTML = '<div class="modal-card" role="dialog" aria-modal="true">' +
      '<div class="modal-header"><div><h3 class="card-title" style="margin:0"><svg class="medr-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;vertical-align:-3px;margin-inline-end:.35em"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><line x1="9.2" y1="9.2" x2="14.8" y2="14.8"/></svg>تذكير الدواء</h3>' +
      '<p style="font-size:0.82rem;color:var(--text-muted);margin:0.3rem 0 0">التذكيرات تُحفظ على هاتفك فقط وتعمل بدون إنترنت. لا يتم إرسال اسم الدواء لأي خادم.</p></div>' +
      '<button id="medr-x" class="close-btn" type="button" aria-label="إغلاق">✕</button></div>' +
      '<div id="medr-list"></div>' +
      '<div class="form-grid" style="margin-top:1rem">' +
      '<div class="form-group"><label>اسم الدواء</label><input id="medr-name" class="form-control" placeholder="مثال: إنسولين"></div>' +
      '<div class="form-group"><label>الجرعة (اختياري)</label><input id="medr-dose" class="form-control" placeholder="مثال: 10 وحدات"></div>' +
      '<div class="form-group full"><label>نوع التذكير</label><select id="medr-kind" class="form-control"><option value="once">بعد مدة (مرة واحدة)</option><option value="every">كل عدد ساعات</option><option value="daily">يومياً في مواعيد محددة</option></select></div>' +
      '<div class="form-group full" id="medr-f-once"><label>بعد كم ساعة؟</label><input id="medr-h1" class="form-control" type="number" min="0.1" step="0.5" value="3"></div>' +
      '<div class="form-group full" id="medr-f-every" style="display:none"><label>كل كم ساعة؟ (يبدأ العد من الآن)</label><input id="medr-h2" class="form-control" type="number" min="1" step="1" value="8"></div>' +
      '<div class="form-group full" id="medr-f-daily" style="display:none"><label>المواعيد</label><div id="medr-times" style="display:flex;gap:0.5rem;flex-wrap:wrap"><input type="time" class="form-control" value="08:00" style="width:auto"></div><button id="medr-addt" type="button" class="btn btn-soft btn-sm" style="align-self:flex-start">+ موعد آخر</button></div>' +
      '</div>' +
      '<button id="medr-save" type="button" class="btn btn-primary" style="width:100%;margin-top:1.1rem">حفظ التذكير</button>' +
      '<div id="medr-msg" style="font-size:0.85rem;margin-top:0.6rem;font-weight:700"></div></div>';
    document.body.appendChild(ov);
    var $ = function (id) { return ov.querySelector('#' + id); };
    function render() {
      var l = load();
      $('medr-list').innerHTML = l.length ? l.map(function (r) {
        return '<div class="card" style="padding:0.8rem 1rem;margin:0.5rem 0;display:flex;justify-content:space-between;align-items:center;gap:0.75rem"><div><b>' + esc(r.name) + '</b>' + (r.dose ? ' <span class="badge badge-success">' + esc(r.dose) + '</span>' : '') + '<div style="font-size:0.82rem;color:var(--text-muted);margin-top:0.2rem">' + esc(desc(r)) + '</div></div><button data-del="' + r.id + '" class="btn btn-danger btn-sm" type="button">حذف</button></div>';
      }).join('') : '<p style="color:var(--text-muted);font-size:0.88rem;margin:0.5rem 0">لا توجد تذكيرات بعد.</p>';
    }
    fab.onclick = function () { render(); ov.classList.add('open'); };
    $('medr-x').onclick = function () { ov.classList.remove('open'); };
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.remove('open'); });
    $('medr-kind').onchange = function () { ['once', 'every', 'daily'].forEach(function (k) { $('medr-f-' + k).style.display = k === this.value ? '' : 'none'; }, this); };
    $('medr-addt').onclick = function () { var i = document.createElement('input'); i.type = 'time'; i.value = '20:00'; i.className = 'form-control'; i.style.width = 'auto'; $('medr-times').appendChild(i); };
    ov.addEventListener('click', async function (e) {
      var id = e.target && e.target.getAttribute && e.target.getAttribute('data-del');
      if (!id) return;
      var l = load(), r = l.filter(function (x) { return x.id === id; })[0];
      if (r) await cancelAll(r);
      save(l.filter(function (x) { return x.id !== id; })); render();
    });
    $('medr-save').onclick = async function () {
      var msg = $('medr-msg'); msg.style.color = 'var(--danger-text)'; msg.textContent = '';
      var name = $('medr-name').value.trim(); if (!name) { msg.textContent = 'اكتب اسم الدواء'; return; }
      var r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, dose: $('medr-dose').value.trim(), kind: $('medr-kind').value };
      if (r.kind === 'once') { var h = parseFloat($('medr-h1').value); if (!(h > 0)) { msg.textContent = 'أدخل عدد ساعات صحيح'; return; } r.at = Date.now() + h * 3600000; }
      else if (r.kind === 'every') { var h2 = parseFloat($('medr-h2').value); if (!(h2 >= 1)) { msg.textContent = 'أدخل عدد ساعات صحيح'; return; } r.hours = h2; r.start = Date.now(); }
      else { r.times = [].map.call($('medr-times').querySelectorAll('input'), function (i) { return i.value; }).filter(Boolean); if (!r.times.length) { msg.textContent = 'اختر موعداً'; return; } }
      if (!LN()) { msg.textContent = 'التذكيرات تعمل داخل تطبيق الأندرويد فقط.'; return; }
      if (!(await perm())) { msg.textContent = 'اسمح للتطبيق بالإشعارات من إعدادات الهاتف.'; return; }
      try { await schedule(r); } catch (e) { msg.textContent = 'تعذّر الجدولة: ' + (e && e.message || e); return; }
      var l = load(); l.push(r); save(l); render();
      $('medr-name').value = ''; $('medr-dose').value = '';
      msg.style.color = 'var(--success-text)'; msg.textContent = 'تم. سيصلك إشعار في الموعد.';
    };
  }
  function init() { ui(); if (LN()) rescheduleAll(); }
  window.nhwReminders = { load: load, schedule: schedule };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
