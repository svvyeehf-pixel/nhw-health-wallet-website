/**
 * patient.js — منطق بوابة المريض والمرافق العائلي (5 تبويبات)
 * يشمل: QR/OTP، حاسبة السكر وSMS، فحص التفاعلات الدوائية وتعارضات الأمراض، والشات بوت المحلي
 */

let currentRecordFilter = 'الكل';

function renderPatientSwitcher() {
  const active = getActivePatient();
  if (!active) return;
  const nameEl = document.getElementById('active-patient-name');
  const disEl  = document.getElementById('active-patient-disease');
  const isEn   = typeof getAppLanguage === 'function' && getAppLanguage() === 'en';
  if (nameEl) nameEl.textContent = active.full_name;
  if (disEl) {
    const chronic = (active.chronic_diseases || []).filter(Boolean);
    disEl.textContent = chronic.length
      ? chronic.join(' • ')
      : (isEn ? 'General Health Record' : 'سجل صحي عام');
  }
}

function renderDashboard(p) {
  const otpStatus = document.getElementById('otp-status-badge');
  const otpCodeEl = document.getElementById('otp-code-display');
  const qrContainer = document.getElementById('qr-svg-container');

  if (p.otp.active) {
    otpStatus.className = 'badge badge-success nowrap';
    otpStatus.innerHTML = '<span class="status-dot"></span>جلسة نشطة (يتغير الكود كل 15 دقيقة)';
    otpCodeEl.textContent = p.otp.code;
    qrContainer.innerHTML = renderInternalQrSvg(`NHW:${p.id}:${p.otp.code}`, 132);
  } else {
    otpStatus.className = 'badge badge-danger nowrap';
    otpStatus.innerHTML = '<span class="status-dot"></span>الجلسة منتهية';
    otpCodeEl.textContent = '------';
    qrContainer.innerHTML = '<div style="width:112px;height:112px;border:1px solid var(--green-border);border-radius:8px;display:grid;place-items:center;font-size:0.78rem;color:var(--text-muted);text-align:center;padding:0.5rem;">تم إيقاف الصلاحية</div>';
  }

  const dosesList = document.getElementById('today-doses-list');
  if (!p.medications.length) {
    dosesList.innerHTML = '<p style="color:var(--text-muted);font-size:0.9rem;">لا توجد أدوية مفعّلة حالياً.</p>';
  } else {
    dosesList.innerHTML = p.medications.map(m => `
      <div class="switch-row">
        <div>
          <strong style="font-size:0.93rem;">${escapeHtml(m.name)}</strong>
          <div style="font-size:0.84rem;color:var(--text-secondary);">${escapeHtml(m.dosage)} — الساعة ${escapeHtml(m.time)}</div>
        </div>
        ${m.taken_today
          ? '<span class="badge badge-success"><span class="status-dot"></span>تم التأكيد</span>'
          : `<button class="btn btn-primary btn-sm" onclick="confirmDose('${escapeHtml(m.id)}')">${icon('check')} تأكيد الجرعة</button>`}
      </div>
    `).join('');
  }

  document.getElementById('vital-summary').innerHTML = `
    <div class="info-list">
      <p><strong>الاسم:</strong> ${escapeHtml(p.full_name)}${p.age ? ` — <strong>العمر:</strong> ${escapeHtml(p.age)} سنة` : ''}</p>
      <p><strong>الرقم القومي:</strong> ${escapeHtml(p.national_id)}</p>
      <p><strong>هاتف رسائل SMS:</strong> ${escapeHtml(p.phone || 'غير مسجل')}</p>
      <p><strong>فصيلة الدم:</strong> <span class="badge">${escapeHtml(p.blood_type)}</span> | <strong>المحافظة:</strong> ${escapeHtml(p.governorate)}</p>
      <p><strong>تنبيه الحساسية:</strong> <span class="badge ${p.allergies.length ? 'badge-danger' : 'badge-success'}">${p.allergies.length ? escapeHtml(p.allergies.join('، ')) : 'لا توجد'}</span></p>
      <p><strong>الأمراض المزمنة:</strong> ${p.chronic_diseases.length ? escapeHtml(p.chronic_diseases.join('، ')) : 'لا توجد'}</p>
      ${p.referring_doctor ? `<p><strong>الدكتور الخاص / المستشفى:</strong> ${escapeHtml(p.referring_doctor)}</p>` : ''}
      ${p.prescription_image ? `<p style="display:flex;align-items:center;gap:0.6rem;margin-top:0.35rem;"><strong>الروشتة المرفقة:</strong> <img src="${p.prescription_image}" class="upload-preview-thumb" alt="روشتة المريض" onclick="openImagePreviewModal(this.src, 'روشتة المريض المرفقة')"></p>` : ''}
    </div>
  `;

  // مزامنة رقم الهاتف دائماً عند التبديل بين أفراد الأسرة
  const phoneInput = document.getElementById('glucose-phone-input');
  if (phoneInput) phoneInput.value = p.phone || '';

  const glucoseList = document.getElementById('glucose-history-tbody');
  const readings = p.glucose_readings || [];
  if (glucoseList) {
    glucoseList.innerHTML = readings.length ? readings.map(r => `
      <tr>
        <td>${escapeHtml(r.datetime)}</td>
        <td><strong>${escapeHtml(r.value)} mg/dL</strong></td>
        <td>${escapeHtml(r.context)}</td>
        <td><span class="badge ${r.status === 'طبيعي' ? 'badge-success' : 'badge-danger'}"><span class="status-dot"></span>${escapeHtml(r.status)}</span></td>
        <td>${r.sms_sent ? '<span class="badge badge-warning">تم إرسال SMS تلقائياً</span>' : '<span class="badge">لا يلزم تنبيه</span>'}</td>
      </tr>
    `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">لا توجد قياسات سكر مسجلة بعد.</td></tr>';
  }
}

function renderUnifiedRecords(p) {
  const tbody = document.getElementById('records-tbody');
  const filtered = currentRecordFilter === 'الكل'
    ? p.records
    : p.records.filter(r => r.type === currentRecordFilter);

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">لا توجد سجلات ضمن هذا التصنيف.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(r => `
    <tr>
      <td>${escapeHtml(r.date)}</td>
      <td><span class="badge">${escapeHtml(r.type)}</span></td>
      <td><strong>${escapeHtml(r.title)}</strong><div style="font-size:0.84rem;color:var(--text-secondary);margin-top:0.2rem;">${escapeHtml(r.details)}</div></td>
      <td>${escapeHtml(r.governorate)}</td>
      <td>${escapeHtml(r.facility)}</td>
      <td>${escapeHtml(r.doctor)}</td>
    </tr>
  `).join('');
}

function renderMedsAndSettings(p) {
  // 1. فحص التفاعلات الدوائية النشطة لأدوية المريض الحالية
  const auditBox = document.getElementById('patient-drug-safety-audit');
  if (auditBox && typeof auditPatientMedicationProfile === 'function') {
    const findings = auditPatientMedicationProfile(p);
    if (!findings.length) {
      auditBox.innerHTML = `<div class="card" style="padding:0.75rem 1rem;background:var(--success-bg);border-color:#BFE2CE;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;"><span style="font-size:0.87rem;font-weight:700;color:var(--success-text);"><span class="status-dot" style="margin-inline-end:6px;"></span>فحص السلامة الدوائية: أدويتك الحالية متوافقة وآمنة.</span><button type="button" class="close-btn" style="width:24px;height:24px;font-size:0.85rem;" onclick="this.parentElement.remove()"><svg class="x-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
    } else {
      auditBox.innerHTML = findings.map(f => `
        <div class="critical-alert" style="margin-bottom:0.65rem;">
          ${icon('alert')}
          <div><strong>${escapeHtml(f.title)}</strong> (${escapeHtml(f.med)}) — ${escapeHtml(f.reason)}</div>
        </div>
      `).join('');
    }
  }

  // 2. جدول الأدوية المفعّلة
  const tbody = document.getElementById('meds-tbody');
  tbody.innerHTML = p.medications.length ? p.medications.map(m => `
    <tr>
      <td><strong>${escapeHtml(m.name)}</strong></td>
      <td>${escapeHtml(m.dosage)}</td>
      <td>${escapeHtml(m.time)}</td>
      <td>${escapeHtml(m.duration)}</td>
      <td><span class="badge ${m.source === 'روشتة طبيب' ? 'badge-success' : ''}">${escapeHtml(m.source)}</span></td>
      <td style="white-space:nowrap;">
        ${m.taken_today ? '<span class="badge badge-success">أُخذت</span>' : `<button class="btn btn-soft btn-sm" onclick="confirmDose('${escapeHtml(m.id)}')">تأكيد</button>`}
        <button class="btn btn-danger btn-sm" onclick="deleteMed('${escapeHtml(m.id)}')">حذف</button>
      </td>
    </tr>
  `).join('') : '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">لا توجد أدوية مسجلة بعد.</td></tr>';

  // 3. إعدادات التنبيهات
  const s = p.alert_settings;
  document.getElementById('set-lead-minutes').value = s.lead_minutes;
  document.getElementById('set-sms').checked = !!s.sms_whatsapp;
  document.getElementById('set-companion').checked = !!s.notify_companion;
  document.getElementById('set-visit').checked = !!s.upcoming_visit;
  document.getElementById('set-access').checked = !!s.file_access_alert;

  // 4. سجل رسائل SMS
  const smsTbody = document.getElementById('sms-logs-tbody');
  const logs = (APP_STATE.sms_logs || []).filter(l => l.patient_id === p.id);
  if (smsTbody) {
    smsTbody.innerHTML = logs.length ? logs.map(l => `
      <tr>
        <td>${escapeHtml(l.datetime)}</td>
        <td style="direction:ltr;text-align:right;"><strong>${escapeHtml(l.phone)}</strong></td>
        <td><span class="badge badge-warning">${escapeHtml(l.type)}</span></td>
        <td>${escapeHtml(l.message)}</td>
        <td><span class="badge badge-success">${escapeHtml(l.delivery_status)}</span></td>
      </tr>
    `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">لم يتم إرسال رسائل SMS لهذا المريض بعد.</td></tr>';
  }
}

function renderFamilyCards() {
  const active = getActivePatient();
  document.getElementById('family-cards-grid').innerHTML = APP_STATE.patients.map(member => `
    <div class="card">
      <div class="card-title">
        <span>${escapeHtml(member.full_name)}</span>
        <span class="badge">${escapeHtml(member.relation)}</span>
      </div>
      <div class="info-list" style="margin-bottom:0.9rem;">
        <p>المحافظة: <strong>${escapeHtml(member.governorate)}</strong> | فصيلة الدم: <strong>${escapeHtml(member.blood_type)}</strong></p>
        <p>الأدوية النشطة: <strong>${member.medications.length}</strong> | السجلات الطبية: <strong>${member.records.length}</strong></p>
      </div>
      <button class="btn ${member.id === active.id ? 'btn-soft' : 'btn-primary'} btn-sm" onclick="switchToFamily('${escapeHtml(member.id)}')">
        ${member.id === active.id ? 'المحفظة النشطة حالياً' : 'فتح وإدارة المحفظة'}
      </button>
    </div>
  `).join('');
}

function renderAuditLog(p) {
  const tbody = document.getElementById('audit-tbody');
  tbody.innerHTML = p.audit_logs.length ? p.audit_logs.map(log => `
    <tr>
      <td>${escapeHtml(log.datetime)}</td>
      <td><strong>${escapeHtml(log.doctor)}</strong></td>
      <td>${escapeHtml(log.governorate)} — ${escapeHtml(log.facility)}</td>
      <td><span class="badge">${escapeHtml(log.auth_method)}</span></td>
      <td>${escapeHtml(log.action)}</td>
    </tr>
  `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">لا توجد عمليات وصول مسجلة.</td></tr>';
}

window.renderPage = function () {
  const p = getActivePatient();
  if (!p) return;
  renderPatientSwitcher();
  renderDashboard(p);
  renderUnifiedRecords(p);
  renderMedsAndSettings(p);
  renderFamilyCards();
  renderAuditLog(p);
};

window.onPatientChanged = window.renderPage;

async function refreshOtp(keepModal = false) {
  const p = getActivePatient();
  const res = await apiRequest('refresh_otp', { patient_id: p.id });
  if (res.ok) {
    APP_STATE = res.data;
    renderPage();
    if (keepModal && typeof openQrSessionModal === 'function') openQrSessionModal();
    showToast('تم تحديث كود QR / OTP للشيفت الحالي.');
  }
}

async function revokeOtp() {
  const p = getActivePatient();
  const res = await apiRequest('revoke_otp', { patient_id: p.id });
  if (res.ok) { APP_STATE = res.data; renderPage(); showToast('تم إنهاء الجلسة وسحب صلاحية الطبيب فوراً.'); }
}

async function confirmDose(medId) {
  const p = getActivePatient();
  const res = await apiRequest('confirm_dose', { patient_id: p.id, med_id: medId });
  if (res.ok) { APP_STATE = res.data; renderPage(); showToast('تم تسجيل الالتزام بالجرعة بنجاح.'); }
}

async function deleteMed(medId) {
  const p = getActivePatient();
  const res = await apiRequest('delete_med', { patient_id: p.id, med_id: medId });
  if (res.ok) { APP_STATE = res.data; renderPage(); showToast('تم حذف الدواء من جدول التنبيهات.'); }
}

async function triggerInsulinReminder() {
  const p = getActivePatient();
  const res = await apiRequest('trigger_insulin_reminder', { patient_id: p.id });
  if (res.ok && res.sms) {
    APP_STATE = res.data;
    renderPage();
    showPhoneSmsBanner('تذكير SMS بموعد الأنسولين', res.sms.message, false);
    appendChatMessage('bot', `تذكير تلقائي: ${escapeHtml(res.sms.message)}`);
    showToast('تم إرسال تذكير موعد الأنسولين عبر رسالة SMS وتسجيله.');
  }
}

function setRecordFilter(type, btn) {
  currentRecordFilter = type;
  document.querySelectorAll('.filter-pill').forEach(b => b.className = 'btn btn-soft btn-sm filter-pill');
  btn.className = 'btn btn-primary btn-sm filter-pill';
  renderUnifiedRecords(getActivePatient());
}

function switchToFamily(id) {
  setActivePatientId(id);
  document.querySelector('.tab-btn[data-tab="tab-dashboard"]')?.click();
  showToast('تم التبديل إلى محفظة المريض المختار.');
}

document.addEventListener('DOMContentLoaded', () => {
  bootApp(() => {
    renderPage();
    initLocalChatbot();

    document.getElementById('active-patient-select')?.addEventListener('change', (e) => {
      setActivePatientId(e.target.value);
    });

    // فحص فوري لتفاعلات الأدوية عند كتابة دواء يدوي في بوابة المريض
    document.getElementById('manual-med-name')?.addEventListener('input', (e) => {
      const warnBox = document.getElementById('manual-med-warning');
      if (!warnBox || typeof evaluateDrugSafety !== 'function') return;
      const warnings = evaluateDrugSafety(e.target.value, getActivePatient());
      if (!warnings.length) {
        warnBox.style.display = 'none';
        warnBox.innerHTML = '';
        return;
      }
      warnBox.style.display = 'flex';
      warnBox.innerHTML = warnings.map(w => `<div>${icon('alert')} <strong>${escapeHtml(w.title)}:</strong> ${escapeHtml(w.reason)}</div>`).join('');
    });

    document.getElementById('glucose-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p = getActivePatient();
      const value = Number(document.getElementById('glucose-value-input').value);
      const context = document.getElementById('glucose-context-select').value;
      const phone = document.getElementById('glucose-phone-input').value.trim();

      const res = await apiRequest('log_glucose', { patient_id: p.id, value, context, phone });
      if (!res.ok) return showToast(res.message || 'يرجى إدخال قيمة صحيحة');
      APP_STATE = res.data;
      document.getElementById('glucose-value-input').value = '';
      renderPage();

      if (res.sms_sent && res.sms) {
        showPhoneSmsBanner(`إشعار SMS فوري — ${res.status_label}`, res.sms.message, true);
        appendChatMessage('bot', `تنبيه تلقائي من جهاز متابعة السكر: ${escapeHtml(res.sms.message)}`, true);
        toggleLocalChat(true);
      } else {
        showToast(`تم تسجيل قياس السكر (${value} mg/dL) — الحالة: ${res.status_label}.`);
      }
    });

    document.getElementById('add-med-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p = getActivePatient();
      const data = Object.fromEntries(new FormData(e.target).entries());
      const warnings = typeof evaluateDrugSafety === 'function' ? evaluateDrugSafety(data.name, p) : [];
      const severe = warnings.find(w => w.severity === 'high');
      if (severe && !confirm(`تحذير دوائي خطير: ${severe.title}\n\n${severe.reason}\n\nهل أنت متأكد من إضافة هذا الدواء بعد استشارة الطبيب؟`)) {
        return;
      }
      data.patient_id = p.id;
      const res = await apiRequest('add_med', data);
      if (res.ok) {
        APP_STATE = res.data;
        e.target.reset();
        const warnBox = document.getElementById('manual-med-warning');
        if (warnBox) { warnBox.style.display = 'none'; warnBox.innerHTML = ''; }
        renderPage();
        showToast('تمت إضافة الدواء لجدول التنبيهات بنجاح.');
      }
    });

    document.getElementById('alert-settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const settings = {
        lead_minutes: Number(document.getElementById('set-lead-minutes').value),
        sms_whatsapp: document.getElementById('set-sms').checked,
        notify_companion: document.getElementById('set-companion').checked,
        upcoming_visit: document.getElementById('set-visit').checked,
        file_access_alert: document.getElementById('set-access').checked
      };
      const res = await apiRequest('update_alert_settings', { patient_id: getActivePatient().id, settings });
      if (res.ok) { APP_STATE = res.data; showToast('تم حفظ إعدادات التنبيهات بنجاح.'); }
    });
  });
});

// Keep the session code on screen in step with the 15-minute rotation (updates only the code card).
setInterval(async () => {
  try {
    if (document.hidden || typeof apiRequest !== 'function') return;
    const res = await apiRequest('state');
    if (!res || !res.ok) return;
    APP_STATE = res.data;
    const p = getActivePatient();
    if (!p || !p.otp || !p.otp.active) return;
    const el = document.getElementById('otp-code-display');
    if (el && el.textContent !== p.otp.code) {
      el.textContent = p.otp.code;
      const qr = document.getElementById('qr-svg-container');
      if (qr) qr.innerHTML = renderInternalQrSvg(`NHW:${p.id}:${p.otp.code}`, 132);
    }
  } catch (e) {}
}, 30000);
