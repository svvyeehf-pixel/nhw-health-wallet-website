function isMohEn() { return typeof getAppLanguage === 'function' && getAppLanguage() === 'en'; }

/**
 * moh.js — منطق بانل الإدارة ووزارة الصحة (Admin Panel)
 * يعرض: سجل المعاينات الحي (دكتور ↔ مريض بـ Dual-OTP)، الترصد الوبائي، اعتماد الأطباء، والمنشآت
 */

let selectedGov = 'الكل';

function filterByGov(list) {
  list = Array.isArray(list) ? list : [];
  return selectedGov === 'الكل' ? list : list.filter(item => item.governorate === selectedGov);
}

function renderExaminationsLog() {
  const logs = filterByGov(APP_STATE.examination_logs || []);
  const tbody = document.getElementById('admin-examinations-tbody');
  if (!tbody) return;
  tbody.innerHTML = logs.length ? logs.map(ex => `
    <tr>
      <td>${escapeHtml(ex.datetime)}</td>
      <td><strong>${escapeHtml(ex.doctor_name)}</strong><div><span class="badge badge-success bidi-ltr">OTP: ${escapeHtml(ex.doctor_otp)}</span></div></td>
      <td><strong>${escapeHtml(ex.patient_name)}</strong><div><span class="badge bidi-ltr">OTP: ${escapeHtml(ex.patient_otp)}</span></div></td>
      <td>${escapeHtml(ex.governorate)} — ${escapeHtml(ex.facility)}</td>
      <td>${escapeHtml(ex.summary)}</td>
    </tr>
  `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">لا توجد معاينات مسجلة ضمن هذا النطاق.</td></tr>';
}

function renderEpidemiologicalTab() {
  const patients = filterByGov(APP_STATE.patients);
  const certifiedDocs = filterByGov(APP_STATE.doctors.filter(d => d.status === 'معتمد'));
  const issuedRx = filterByGov(APP_STATE.issued_prescriptions);

  document.getElementById('kpi-wallets').textContent = patients.length;
  document.getElementById('kpi-doctors').textContent = certifiedDocs.length;
  document.getElementById('kpi-prescriptions').textContent = issuedRx.length;

  const alerts = filterByGov(APP_STATE.epidemiological_alerts);
  const tbody = document.getElementById('epi-tbody');
  tbody.innerHTML = alerts.length ? alerts.map(a => `
    <tr>
      <td><strong>${escapeHtml(a.icd10)}</strong></td>
      <td>${escapeHtml(a.governorate)}</td>
      <td><strong>${escapeHtml(a.cases_today)}</strong></td>
      <td>${escapeHtml(a.trend)}</td>
      <td><span class="badge ${a.alert_level === 'تنبيه مبكر' ? 'badge-warning' : 'badge-success'}"><span class="status-dot"></span>${escapeHtml(a.alert_level)}</span></td>
    </tr>
  `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">لا توجد بلاغات وبائية مسجلة لهذه المحافظة اليوم.</td></tr>';
}

// [TAG: JS-ADMIN-VERIFICATION-HUB]
function renderVerificationHub() {
  const docs = filterByGov(APP_STATE.doctors);
  const tbody = document.getElementById('moh-doctors-tbody');
  tbody.innerHTML = docs.map(d => `
    <tr>
      <td><strong>${escapeHtml(d.name)}</strong><div style="font-size:0.83rem;color:var(--text-secondary);">${escapeHtml(d.specialty)}${d.age ? ` • ${escapeHtml(d.age)} سنة` : ""}${d.phone ? ` • ${escapeHtml(d.phone)}` : ""}</div></td>
      <td><span class="badge bidi-ltr">${escapeHtml(d.doctor_otp || '—')}</span></td>
      <td>${escapeHtml(d.governorate)} — ${escapeHtml(d.facility_name)}</td>
      <td style="font-size:0.83rem;">
        ${d.address ? `السكن: ${escapeHtml(d.address)}<br>` : ''}رقم قومي: ${escapeHtml(d.documents.national_id)}<br>
        ${d.documents.degree_image ? `<button type="button" class="doc-img-chip" style="margin:0.2rem 0;" onclick="openImagePreviewModal('${d.documents.degree_image}', 'شهادة الطب — ${escapeHtml(d.name)}')">${isMohEn() ? 'View Degree' : 'عرض شهادة الطب'}</button> ` : ''}
        ${d.documents.license_card_image ? `<button type="button" class="doc-img-chip" style="margin:0.2rem 0;" onclick="openImagePreviewModal('${d.documents.license_card_image}', 'كارنيه مزاولة المهنة — ${escapeHtml(d.name)}')">${isMohEn() ? 'View License' : 'عرض الكارنيه'}</button><br>` : ''}
        ${escapeHtml(d.documents.graduation_cert)} | ${escapeHtml(d.documents.syndicate_card)}
      </td>
      <td><span class="badge ${d.status === 'معتمد' ? 'badge-success' : d.status === 'مرفوض' ? 'badge-danger' : 'badge-warning'}"><span class="status-dot"></span>${escapeHtml(isMohEn() ? (d.status === 'معتمد' ? 'Verified' : 'Pending Review') : d.status)}</span></td>
      <td style="white-space:nowrap;">
        <button class="btn btn-primary btn-sm" onclick="decideDoctor('${escapeHtml(d.id)}', 'approve')">${isMohEn() ? 'Approve' : 'اعتماد'}</button>
        <button class="btn btn-danger btn-sm" onclick="decideDoctor('${escapeHtml(d.id)}', 'reject')">رفض</button>
      </td>
    </tr>
  `).join('');
}

function renderFacilitiesTab() {
  const facilities = filterByGov(APP_STATE.facilities);
  const tbody = document.getElementById('moh-facilities-tbody');
  tbody.innerHTML = facilities.length ? facilities.map(f => `
    <tr>
      <td><strong>${escapeHtml(f.name)}</strong></td>
      <td>${escapeHtml(f.type)}</td>
      <td>${escapeHtml(f.governorate)}</td>
      <td><span class="badge">${escapeHtml(f.encryption)}</span></td>
      <td><span class="badge ${f.status === 'متصل لحظياً' ? 'badge-success' : 'badge-warning'}"><span class="status-dot"></span>${escapeHtml(f.status)}</span></td>
    </tr>
  `).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">لا توجد منشآت مسجلة ضمن هذا النطاق.</td></tr>';
}

async function decideDoctor(doctorId, decision) {
  const res = await apiRequest('doctor_decision', { doctor_id: doctorId, decision });
  if (res.ok) {
    APP_STATE = res.data;
    renderPage();
    showToast(decision === 'approve' ? 'تم اعتماد الطبيب ومنحه صلاحية التوقيع الرقمي.' : 'تم رفض الطلب وإيقاف الحساب.');
  }
}

window.renderPage = function () {
  renderExaminationsLog();
  renderEpidemiologicalTab();
  renderVerificationHub();
  renderFacilitiesTab();
};

document.addEventListener('DOMContentLoaded', () => {
  const govSelect = document.getElementById('moh-gov-filter');
  populateGovernorates(govSelect, true);
  govSelect?.addEventListener('change', (e) => {
    selectedGov = e.target.value;
    renderPage();
  });

  bootApp(() => renderPage());
});
