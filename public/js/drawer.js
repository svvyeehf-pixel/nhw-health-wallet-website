
// [TAG: JS-DARK-MODE] التحكم في الوضع الليلي المريح للعين
const MOON_SVG = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const SUN_SVG  = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

function applyThemeMode(theme, notify = false) {
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.querySelectorAll('.brand-logo img').forEach(img => {
    img.src = isDark ? 'assets/logo-dark.svg' : 'assets/logo-light.svg';
  });
  if (notify) localStorage.setItem('nhw_theme_choice', isDark ? 'dark' : 'light');
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    btn.title = isDark ? (getAppLanguage() === 'en' ? 'Switch to Light Mode' : 'تفعيل الوضع النهاري') : (getAppLanguage() === 'en' ? 'Switch to Dark Mode' : 'تفعيل الوضع الليلي');
  });
  if (notify && typeof showToast === 'function') {
    showToast(isDark ? (getAppLanguage() === 'en' ? 'Dark Mode enabled' : 'تم تفعيل الوضع الليلي') : (getAppLanguage() === 'en' ? 'Light Mode enabled' : 'تم تفعيل الوضع النهاري'));
  }
}

function toggleDarkMode() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyThemeMode(cur === 'dark' ? 'light' : 'dark', true);
}

/**
 * ============================================================================
 * ملف: js/drawer.js
 * الوظيفة: القائمة الجانبية (☰) — الرئيسية + الأطباء المعتمدون + عداد حجم الخط (- 18px +)
 * + الترجمة الكاملة (عربي / English) + وضع كبار السن + دخول الإدارة بكود
 * ============================================================================
 */

// [TAG: JS-I18N-TRANSLATIONS]
const UI_STRINGS = {
  ar: {
    dir: 'rtl',
    nav_home: 'الرئيسية',
    nav_doctors: 'الأطباء المعتمدون',
    btn_login_otp: 'دخول بـ OTP',
    btn_reg_doc: 'تسجيل طبيب',
    hero_h1: 'رعايتكم الصحية المشفرة هي أولويتنا',
    hero_desc: 'ملفك الطبي الموحد والآمن في مكان واحد؛ وصول سريع لطبيبك، متابعة سهلة لأدويتك، وحماية كاملة لخصوصيتك.',
    hero_cta_patient: 'إنشاء محفظة صحية كمريض',
    hero_cta_doctor: 'متابعة الحالة كدكتور',
    sec_services_title: 'خدماتنا الأساسية',
    sec_services_sub: 'تجربة بسيطة وواضحة للمريض والطبيب مع خصوصية مشفرة بالكامل',
    srv1_title: 'ملف مستقل ومشفر لكل مريض',
    srv1_desc: 'تظهر لوحة المريض فور تسجيل الدخول بكود OTP، مع حفظ ملف مستقل خاص بكل مريض.',
    srv1_btn: 'دخول المريض بـ OTP',
    srv2_title: 'توثيق المعاينة بـ Dual-OTP',
    srv2_desc: 'يدخل الطبيب بكوده الثابت + كود المريض المتغير، مع فحص فوري لتداخلات الأدوية.',
    srv2_btn: 'متابعة الحالة كدكتور',
    srv3_title: 'متابعة السكر وتنبيهات SMS',
    srv3_desc: 'حاسبة سكر ومساعد محلي يرسلان رسائل SMS للهواتف القديمة والذكية عند الحاجة.',
    srv3_btn: 'افتح المساعد المحلي',
    sec_docs_title: 'أطباؤنا المعتمدون وخدمة «تحقق من طبيبك»',
    sec_docs_sub: 'اضغط على أي طبيب لعرض بيانات اعتماده الكاملة، أو ابحث برقم القيد النقابي',
    verify_title: 'استعلام فوري برقم القيد النقابي أو اسم الطبيب',
    verify_badge: 'قاعدة بيانات معتمدة',
    verify_btn: 'تحقق الآن',
    verify_placeholder: 'مثال: هشام أو منى أو EG-MED-00000...',
    footer_text: 'منظومة المحفظة الصحية القومية المشفرة للمريض — National Secure Patient Health Wallet System',
    drawer_title: 'قائمة التحكم والوصول السريع',
    drawer_nav_label: 'التنقل الأساسي',
    drawer_emergency: 'بطاقة الطوارئ الذكية',
    drawer_chatbot: 'المساعد الصحي المحلي',
    drawer_font_label: 'حجم الخط',
    font_sm: 'صغير',
    font_md: 'عادي',
    font_lg: 'كبير',
    drawer_lang_label: 'اللغة والترجمة (Language)',
    drawer_seniors_label: 'وضع كبار السن (Seniors Mode)',
    seniors_title: 'تفعيل وضع كبار السن',
    seniors_desc: 'تكبير الخط واللوجو والأزرار وتوضيح الحدود',
    drawer_admin_label: 'الإدارة والرقابة (محمي بكود)',
    drawer_admin_btn: 'دخول بانل الإدارة والوزارة',
    m_pat_title: 'بوابة دخول وتسجيل المريض',
    m_pat_sub: 'تسجيل سريع ومبسط بخطوات خفيفة',
    m_pat_tab_login: 'دخول بـ OTP',
    m_pat_tab_reg: 'حساب مريض جديد',
    m_pat_cred_label: 'كود OTP أو الرقم القومي',
    m_pat_cred_ph: '••••••',
    m_pat_login_btn: 'دخول إلى لوحة المريض',
    m_pat_name_label: 'الاسم',
    m_pat_name_ph: 'اكتب اسمك الكامل',
    m_pat_nid_label: 'الرقم القومي (اختياري)',
    m_pat_nid_ph: '14 رقماً (اختياري)',
    m_pat_phone_label: 'رقم الهاتف (لرسائل SMS)',
    m_pat_blood_label: 'فصيلة الدم',
    m_pat_gov_label: 'المحافظة',
    m_pat_rel_label: 'هل معك مرافق؟',
    m_pat_chronic_label: 'حساسية أو مرض مزمن (اختياري)',
    m_pat_ref_doc_label: 'دكتورك الخاص أو دكتور المستشفى (اختياري)',
    m_pat_ref_doc_ph: 'مثال: د. كريم النجار — مستشفى دمياط العام',
    m_pat_age_label: 'العمر',
    m_pat_rx_label: 'صورة الروشتة (اختياري)',
    m_upload_rx_cta: 'إرفاق صورة الروشتة',
    m_upload_degree_cta: 'إرفاق شهادة الطب',
    m_upload_license_cta: 'إرفاق كارنيه مزاولة المهنة',
    m_upload_hint: 'JPG أو PNG • معاينة فورية',
    m_pat_reg_btn: 'إنشاء المحفظة وتوليد QR / OTP',
    m_doc_title: 'بوابة الطبيب — دخول أو تسجيل جديد',
    m_doc_tab_login: 'طبيب قديم (دخول)',
    m_doc_tab_reg: 'طبيب جديد (تسجيل)',
    m_doc_login_syn_label: 'رقم كارنيه نقابة الأطباء',
    m_doc_login_nid_label: 'أو الرقم القومي للطبيب',
    m_doc_login_btn: 'دخول إلى بوابة الطبيب',
    m_doc_sub: 'يُصدر للطبيب كود OTP ثابت خاص به بعد التحقق من القيد النقابي',
    m_doc_name_label: 'اسم الطبيب',
    m_doc_name_ph: 'مثال: د. محمد عادل',
    m_doc_spec_label: 'التخصص الطبي',
    m_doc_spec_ph: 'باطنة / سكري / قلب',
    m_doc_syn_label: 'رقم القيد النقابي (إلزامي)',
    m_doc_fac_label: 'المستشفى / العيادة',
    m_doc_fac_ph: 'اسم المنشأة الطبية',
    m_doc_phone_label: 'رقم التليفون',
    m_doc_age_label: 'العمر',
    m_doc_addr_label: 'مكان السكن',
    m_doc_addr_ph: 'المدينة / العنوان',
    m_doc_degree_label: 'صورة شهادة الطب',
    m_doc_license_label: 'صورة كارنيه مزاولة المهنة',
        btn_logout: 'خروج',
    subnav_sections: 'الأقسام',
    pat_btn_qr: 'بطاقة QR الخاصة بي',
    pat_btn_emerg: 'بطاقة الطوارئ',
    pat_tab_dash: '1. لوحة المتابعة',
    pat_tab_rec: '2. السجل الطبي',
    pat_tab_meds: '3. أدويتي والتنبيهات',
    pat_tab_fam: '4. المرافق العائلي',
    pat_tab_audit: '5. سجل الوصول',
    pat_active_file: 'الملف النشط:',
    pat_test_sms: 'اختبار تذكير الأنسولين (SMS)',
    pat_show_qr: 'عرض / توليد QR للطبيب',
    doc_btn_reg_plus: '+ تسجيل طبيب',
    doc_tab_consult: '1. شاشة الكشف والروشتة (Dual-OTP)',
    doc_tab_loc: '2. المحافظة وجهة العمل',
    doc_tab_arch: '3. أرشيف الروشتات الصادرة',
    doc_tab_cred: '4. كود الطبيب والاعتماد',
    doc_change_loc: 'تغيير الموقع',
    moh_export_pat: 'تصدير المرضى (Excel)',
    moh_export_doc: 'تصدير الأطباء (Excel)',
    moh_tab_exams: '1. سجل المعاينات الحي (Dual-OTP)',
    moh_tab_epi: '2. الترصد الوبائي اللحظي',
    moh_tab_verify: '3. اعتماد الأطباء وأكوادهم',
    moh_tab_fac: '4. المنشآت والتدقيق الأمني',
    moh_banner_title: 'بانل الإدارة ووزارة الصحة — غرفة القيادة والحوكمة (Admin Panel)',
    moh_scope_label: 'نطاق الرصد:',
    moh_exams_title: 'سجل المعاينات الحي — توثيق دخول الأطباء لملفات المرضى',
    moh_exams_badge: 'توثيق Dual-OTP مباشر',
    moh_th_dt: 'التاريخ والوقت',
    moh_th_doc_otp: 'الطبيب (وكوده الثابت)',
    moh_th_pat_otp: 'المريض (وكود الجلسة)',
    moh_th_gov_fac: 'المحافظة والمنشأة',
    moh_th_details: 'تفاصيل المعاينة',
    moh_kpi_wallets: 'إجمالي المحافظ الصحية النشطة',
    moh_kpi_docs: 'الأطباء المعتمدون رقمياً',
    moh_kpi_rx: 'الروشتات الإلكترونية الصادرة',
    moh_epi_title: 'جدول الإنذار المبكر — رصد لحظي مجهول الهوية (ICD-10)',
    moh_epi_badge: 'خصوصية كاملة للمرضى',
    moh_th_icd: 'التصنيف المرضي (ICD-10)',
    moh_th_gov: 'المحافظة',
    moh_th_cases: 'الحالات المرصودة',
    moh_th_trend: 'الاتجاه',
    moh_th_alert: 'مستوى الإنذار',
    moh_verify_title: 'إدارة واعتماد الأطباء وأكواد OTP الخاصة بهم',
    moh_th_doc_spec: 'الطبيب والتخصص',
    moh_th_otp: 'كود الطبيب (OTP)',
    moh_th_docs: 'المستندات الإلزامية',
    moh_th_status: 'الحالة',
    moh_th_decision: 'القرار',
    moh_fac_title: 'متابعة الربط المشفر اللحظي للمنشآت الصحية',
    moh_th_fac_name: 'اسم المنشأة',
    moh_th_fac_type: 'النوع',
    moh_th_enc: 'بروتوكول التشفير',
    moh_th_link: 'حالة الربط',
    m_doc_reg_btn: 'تسجيل وإصدار كود الطبيب'
  },
  en: {
    dir: 'ltr',
    nav_home: 'Home',
    nav_doctors: 'Certified Doctors',
    btn_login_otp: 'OTP Login',
    btn_reg_doc: 'Register Doctor',
    hero_h1: 'Your Encrypted Healthcare Comes First',
    hero_desc: 'Your unified, secure medical wallet in one place — fast doctor access, effortless medication care, and complete privacy.',
    hero_cta_patient: 'Create Patient Health Wallet',
    hero_cta_doctor: 'Continue as Doctor',
    sec_services_title: 'Core Platform Services',
    sec_services_sub: 'A calm, simple experience for patients and doctors with end-to-end privacy',
    srv1_title: 'Dedicated File for Every Patient',
    srv1_desc: 'Your patient dashboard unlocks immediately upon OTP login, backed by an individual patient record file.',
    srv1_btn: 'Patient OTP Login',
    srv2_title: 'Dual-OTP Consultation Gate',
    srv2_desc: 'Doctors authenticate with their fixed OTP plus the patient OTP, with live drug interaction checks.',
    srv2_btn: 'Continue as Doctor',
    srv3_title: 'Glucose Tracker & SMS Alerts',
    srv3_desc: 'Local health assistant and glucose calculator dispatching instant SMS alerts for all phone types.',
    srv3_btn: 'Open Health Assistant',
    sec_docs_title: 'Certified Doctors & Verification',
    sec_docs_sub: 'Click any doctor card to view full credentials, or verify by Syndicate ID',
    verify_title: 'Verify Physician by Syndicate ID or Name',
    verify_badge: 'Verified Registry',
    verify_btn: 'Verify Now',
    verify_placeholder: 'Example: EG-MED-00000 or Karim...',
    footer_text: 'National Secure Patient Health Wallet System — All Rights Reserved',
    drawer_title: 'Quick Controls & Accessibility',
    drawer_nav_label: 'Navigation',
    drawer_emergency: 'Smart Emergency Card',
    drawer_chatbot: 'Local Health Assistant',
    drawer_font_label: 'Font & Logo Scale Counter',
    font_sm: 'Small',
    font_md: 'Normal',
    font_lg: 'Large',
    drawer_lang_label: 'Language & Translation',
    drawer_seniors_label: 'Seniors Accessibility Mode',
    seniors_title: 'Enable Seniors Mode',
    seniors_desc: 'Larger text, logo, buttons, and clearer borders',
    drawer_admin_label: 'Ministry Administration (PIN Protected)',
    drawer_admin_btn: 'Admin & Ministry Panel',
    m_pat_title: 'Patient Login & Registration',
    m_pat_sub: 'Quick, lightweight sign-in or encrypted wallet setup',
    m_pat_tab_login: 'OTP Login',
    m_pat_tab_reg: 'New Patient',
    m_pat_cred_label: 'Patient OTP Code or National ID',
    m_pat_cred_ph: '••••••',
    m_pat_login_btn: 'Enter Patient Dashboard',
    m_pat_name_label: 'Full Name',
    m_pat_name_ph: 'Enter your full name',
    m_pat_nid_label: 'National ID (Optional)',
    m_pat_nid_ph: '14 digits (optional)',
    m_pat_phone_label: 'Mobile Number (for SMS)',
    m_pat_blood_label: 'Blood Type',
    m_pat_gov_label: 'Governorate',
    m_pat_rel_label: 'Account Type',
    m_pat_chronic_label: 'Allergies or Chronic Conditions (Optional)',
    m_pat_ref_doc_label: 'Personal / Hospital Doctor (Optional)',
    m_pat_ref_doc_ph: 'e.g., Dr. Karim Al-Naggar — General Hospital',
    m_pat_age_label: 'Age',
    m_pat_rx_label: 'Prescription Photo (Optional)',
    m_upload_rx_cta: 'Attach Prescription Image',
    m_upload_degree_cta: 'Attach Medical Degree',
    m_upload_license_cta: 'Attach Practice License Card',
    m_upload_hint: 'JPG or PNG • Instant preview',
    m_pat_reg_btn: 'Create Wallet & Generate QR / OTP',
    m_doc_title: 'Doctor Portal — Sign In or Register',
    m_doc_tab_login: 'Existing Doctor (Login)',
    m_doc_tab_reg: 'New Doctor (Register)',
    m_doc_login_syn_label: 'Medical Syndicate Card ID',
    m_doc_login_nid_label: 'Or Doctor National ID',
    m_doc_login_btn: 'Enter Doctor Portal',
    m_doc_sub: 'Issues a unique fixed Doctor OTP after Syndicate ID validation',
    m_doc_name_label: 'Doctor Name',
    m_doc_name_ph: 'e.g., Dr. Mohamed Adel',
    m_doc_spec_label: 'Medical Specialty',
    m_doc_spec_ph: 'Internal Medicine / Cardiology',
    m_doc_syn_label: 'Medical Syndicate ID (Required)',
    m_doc_fac_label: 'Hospital / Clinic Name',
    m_doc_fac_ph: 'Facility name',
    m_doc_phone_label: 'Phone Number',
    m_doc_age_label: 'Age',
    m_doc_addr_label: 'Residence / Address',
    m_doc_addr_ph: 'City / Street address',
    m_doc_degree_label: 'Medical Degree Photo',
    m_doc_license_label: 'Practice License Card Photo',
        btn_logout: 'Exit',
    subnav_sections: 'Sections',
    pat_btn_qr: 'My QR Card',
    pat_btn_emerg: 'Emergency Card',
    pat_tab_dash: '1. Dashboard',
    pat_tab_rec: '2. Medical Records',
    pat_tab_meds: '3. Meds & Alerts',
    pat_tab_fam: '4. Family Companion',
    pat_tab_audit: '5. Access Audit Log',
    pat_active_file: 'Active Profile:',
    pat_test_sms: 'Test Insulin Reminder (SMS)',
    pat_show_qr: 'Show / Generate Doctor QR',
    doc_btn_reg_plus: '+ Register Doctor',
    doc_tab_consult: '1. Consultation & Rx (Dual-OTP)',
    doc_tab_loc: '2. Governorate & Facility',
    doc_tab_arch: '3. Issued Prescriptions',
    doc_tab_cred: '4. Doctor OTP & Credentials',
    doc_change_loc: 'Change Location',
    moh_export_pat: 'Export Patients (Excel)',
    moh_export_doc: 'Export Doctors (Excel)',
    moh_tab_exams: '1. Live Examinations (Dual-OTP)',
    moh_tab_epi: '2. Epidemiological Radar',
    moh_tab_verify: '3. Doctor Verification & OTPs',
    moh_tab_fac: '4. Facilities & Security Audit',
    moh_banner_title: 'Ministry of Health Admin Panel — Command & Governance',
    moh_scope_label: 'Monitoring Scope:',
    moh_exams_title: 'Live Examination Audit — Dual-OTP Doctor Access Log',
    moh_exams_badge: 'Live Dual-OTP Verification',
    moh_th_dt: 'Date & Time',
    moh_th_doc_otp: 'Doctor (Fixed OTP)',
    moh_th_pat_otp: 'Patient (Session OTP)',
    moh_th_gov_fac: 'Governorate & Facility',
    moh_th_details: 'Consultation Summary',
    moh_kpi_wallets: 'Total Active Health Wallets',
    moh_kpi_docs: 'Digitally Verified Doctors',
    moh_kpi_rx: 'Issued Electronic Prescriptions',
    moh_epi_title: 'Early Warning Table — Anonymized Real-Time Radar (ICD-10)',
    moh_epi_badge: 'Full Patient Privacy',
    moh_th_icd: 'Disease Code (ICD-10)',
    moh_th_gov: 'Governorate',
    moh_th_cases: 'Reported Cases',
    moh_th_trend: 'Trend',
    moh_th_alert: 'Alert Level',
    moh_verify_title: 'Doctor Accreditation & Fixed OTP Management',
    moh_th_doc_spec: 'Doctor & Specialty',
    moh_th_otp: 'Doctor OTP',
    moh_th_docs: 'Required Documents',
    moh_th_status: 'Status',
    moh_th_decision: 'Action',
    moh_fac_title: 'Encrypted Real-Time Healthcare Facilities Link Monitor',
    moh_th_fac_name: 'Facility Name',
    moh_th_fac_type: 'Type',
    moh_th_enc: 'Encryption Protocol',
    moh_th_link: 'Connection Status',
    m_doc_reg_btn: 'Register & Issue Doctor OTP'
  }
};

function getAppLanguage() { return localStorage.getItem('nhw_lang') || 'ar'; }

// [TAG: JS-SIDE-DRAWER-FONT-COUNTER]
function initSideDrawer() {
  if (document.getElementById('side-drawer')) return;
  const html = `
    <div id="drawer-backdrop" class="drawer-backdrop" onclick="toggleSideDrawer(false)"></div>
    <aside id="side-drawer" class="side-drawer" aria-label="Side Controls">
      <div class="drawer-header">
        <strong data-i18n="drawer_title" style="color:var(--navy-slate);font-size:0.98rem;">قائمة التحكم والوصول السريع</strong>
        <button class="close-btn" onclick="toggleSideDrawer(false)" aria-label="Close"><svg class="x-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="drawer-body">
        <div>
          <span class="drawer-section-label" data-i18n="drawer_nav_label">التنقل الأساسي</span>
          <a href="index.html" class="drawer-link"><span data-i18n="nav_home">الرئيسية</span><span>←</span></a>
          <a href="index.html#verify-section" class="drawer-link" onclick="toggleSideDrawer(false)"><span data-i18n="nav_doctors">الأطباء المعتمدون</span><span>←</span></a>
          <button class="drawer-link" onclick="toggleSideDrawer(false); openModal('emergency-modal')"><span data-i18n="drawer_emergency">بطاقة الطوارئ الذكية</span><span>←</span></button>
          <button class="drawer-link" onclick="toggleSideDrawer(false); if(typeof toggleLocalChat==='function') toggleLocalChat(true)"><span data-i18n="drawer_chatbot">المساعد الصحي المحلي</span><span>←</span></button>
        </div>

        <div>
          <span class="drawer-section-label" data-i18n="drawer_font_label">حجم الخط واللوجو</span>
          <div class="drawer-pill-group">
            <button class="drawer-pill" data-font="font-sm" data-i18n="font_sm" onclick="setFontSize('font-sm')">صغير</button>
            <button class="drawer-pill active" data-font="font-md" data-i18n="font_md" onclick="setFontSize('font-md')">عادي</button>
            <button class="drawer-pill" data-font="font-lg" data-i18n="font_lg" onclick="setFontSize('font-lg')">كبير</button>
          </div>
          <div class="font-counter-box">
            <div class="font-counter-row">
              <button type="button" class="font-step-btn" onclick="stepFontPx(-1)" aria-label="تصغير الخط">−</button>
              <span id="font-px-counter" class="font-counter-val">18px</span>
              <button type="button" class="font-step-btn" onclick="stepFontPx(1)" aria-label="تكبير الخط">+</button>
            </div>
            <input id="font-px-slider" type="range" min="14" max="26" step="1" value="18" class="font-range" oninput="applyCustomFontPx(this.value, false)">
          </div>
        </div>

        <div>
          <span class="drawer-section-label" data-i18n="drawer_lang_label">اللغة والترجمة (Language)</span>
          <div class="drawer-pill-group cols-2">
            <button class="drawer-pill active" data-lang="ar" onclick="setAppLanguage('ar')">العربية</button>
            <button class="drawer-pill" data-lang="en" onclick="setAppLanguage('en')">English</button>
          </div>
        </div>

        <div>
          <span class="drawer-section-label" data-i18n="drawer_seniors_label">وضع كبار السن (Seniors Mode)</span>
          <label class="toggle-item" style="margin-bottom:0;">
            <span>
              <span class="toggle-title" data-i18n="seniors_title">تفعيل وضع كبار السن</span>
              <span class="toggle-desc" data-i18n="seniors_desc">تكبير الخط واللوجو والأزرار وتوضيح الحدود</span>
            </span>
            <span class="toggle-switch"><input id="seniors-mode-toggle" type="checkbox" onchange="setSeniorsMode(this.checked)"><span class="toggle-slider"></span></span>
          </label>
        </div>

        <div>
          <span class="drawer-section-label" data-i18n="drawer_admin_label">الإدارة والرقابة (محمي بكود)</span>
          <button class="drawer-link" onclick="openAdminWithPin()"><span data-i18n="drawer_admin_btn">دخول بانل الإدارة والوزارة</span><span>🔒</span></button>
        </div>
      </div>
    </aside>
  `;
  document.body.insertAdjacentHTML('beforeend', html);

  const savedPx = localStorage.getItem('nhw_font_px');
  if (savedPx) applyCustomFontPx(Number(savedPx), false);
  else setFontSize(localStorage.getItem('nhw_font_size') || 'font-md', false, false);

  setSeniorsMode(localStorage.getItem('nhw_seniors') === '1', false);
  setAppLanguage(getAppLanguage(), false);
  (function(){var mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;var sys=function(){return mq&&mq.matches?'dark':'light'};applyThemeMode(localStorage.getItem('nhw_theme_choice')||sys(), false);if(mq){var f=function(){if(!localStorage.getItem('nhw_theme_choice'))applyThemeMode(sys(),false)};if(mq.addEventListener)mq.addEventListener('change',f);else if(mq.addListener)mq.addListener(f);}})();
}

function toggleSideDrawer(force = null) {
  const drawer = document.getElementById('side-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  if (!drawer) return;
  const open = force !== null ? force : !drawer.classList.contains('open');
  drawer.classList.toggle('open', open);
  backdrop.classList.toggle('open', open);
}

function syncFontCounterUI(px) {
  const valEl = document.getElementById('font-px-counter');
  const slider = document.getElementById('font-px-slider');
  if (valEl) valEl.textContent = `${px}px`;
  if (slider) { slider.value = px; slider.style.setProperty('--fill', ((px - 14) / 12 * 100) + '%'); }
}

function applyCustomFontPx(px, notify = true) {
  const clamped = Math.max(14, Math.min(26, Number(px) || 18));
  document.documentElement.classList.remove('font-sm', 'font-md', 'font-lg', 'seniors-mode');
  document.documentElement.style.fontSize = `${clamped}px`;
  localStorage.setItem('nhw_font_px', String(clamped));
  localStorage.setItem('nhw_seniors', '0');
  const cb = document.getElementById('seniors-mode-toggle');
  if (cb) cb.checked = false;
  syncFontCounterUI(clamped);

  const preset = clamped <= 16 ? 'font-sm' : clamped >= 21 ? 'font-lg' : 'font-md';
  document.querySelectorAll('.drawer-pill[data-font]').forEach(b => b.classList.toggle('active', b.dataset.font === preset));
  if (notify) showToast(getAppLanguage() === 'en' ? `Font size: ${clamped}px` : `حجم الخط: ${clamped}px`);
}

function stepFontPx(delta) {
  const current = Number(localStorage.getItem('nhw_font_px')) || 18;
  applyCustomFontPx(current + delta, false);
}

function setFontSize(sizeClass, notify = true, disableSeniorsIfManual = true) {
  const map = { 'font-sm': 16, 'font-md': 18, 'font-lg': 21 };
  const px = map[sizeClass] || 18;
  if (disableSeniorsIfManual) {
    document.documentElement.classList.remove('seniors-mode');
    localStorage.setItem('nhw_seniors', '0');
    const cb = document.getElementById('seniors-mode-toggle');
    if (cb) cb.checked = false;
  }
  document.documentElement.style.fontSize = `${px}px`;
  document.documentElement.classList.remove('font-sm', 'font-md', 'font-lg');
  document.documentElement.classList.add(sizeClass);
  localStorage.setItem('nhw_font_size', sizeClass);
  localStorage.setItem('nhw_font_px', String(px));
  syncFontCounterUI(px);
  document.querySelectorAll('.drawer-pill[data-font]').forEach(b => b.classList.toggle('active', b.dataset.font === sizeClass));
  if (notify) showToast(getAppLanguage() === 'en' ? `Font size: ${px}px` : `حجم الخط: ${px}px`);
}

function setSeniorsMode(enabled, notify = true) {
  document.documentElement.classList.toggle('seniors-mode', enabled);
  localStorage.setItem('nhw_seniors', enabled ? '1' : '0');
  const cb = document.getElementById('seniors-mode-toggle');
  if (cb) cb.checked = enabled;
  if (enabled) {
    document.documentElement.style.fontSize = '23px';
    syncFontCounterUI(23);
  } else {
    const savedPx = Number(localStorage.getItem('nhw_font_px')) || 18;
    document.documentElement.style.fontSize = `${savedPx}px`;
    syncFontCounterUI(savedPx);
  }
  if (notify) showToast(enabled
    ? (getAppLanguage() === 'en' ? 'Seniors Mode enabled (23px).' : 'تم تفعيل وضع كبار السن (23px).')
    : (getAppLanguage() === 'en' ? 'Seniors Mode disabled.' : 'تم إيقاف وضع كبار السن.'));
}

function setAppLanguage(lang, notify = true) {
  const pack = UI_STRINGS[lang] || UI_STRINGS.ar;
  document.documentElement.lang = lang;
  document.documentElement.dir = pack.dir;
  localStorage.setItem('nhw_lang', lang);

  document.querySelectorAll('.drawer-pill[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
  document.querySelectorAll('[data-i18n]').forEach(el => { const k = el.dataset.i18n; if (pack[k]) el.textContent = pack[k]; });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { const k = el.dataset.i18nPlaceholder; if (pack[k]) el.placeholder = pack[k]; });

  if (typeof window.syncChatbotLanguage === 'function') window.syncChatbotLanguage(lang);
  if (typeof window.renderLandingDoctors === 'function') window.renderLandingDoctors();
  if (typeof window.renderPage === 'function' && typeof APP_STATE !== 'undefined' && APP_STATE) window.renderPage();
  document.querySelectorAll('#side-drawer .drawer-link span:last-child').forEach(s => {
    if (s.textContent === '←' || s.textContent === '→') s.textContent = lang === 'en' ? '→' : '←';
  });
  if (notify) showToast(lang === 'en' ? 'Switched to English.' : 'تم التحويل إلى العربية.');
}

function openAdminWithPin() {
  toggleSideDrawer(false);
  const msg = getAppLanguage() === 'en' ? 'Enter Admin Panel PIN (Default: 1234):' : 'أدخل كود دخول بانل الإدارة ووزارة الصحة (الافتراضي: 1234):';
  const pin = prompt(msg);
  if (pin === null) return;
  if (pin.trim() === '1234') { sessionStorage.setItem('nhw_admin_auth', '1'); location.href = 'moh.html'; }
  else showToast(getAppLanguage() === 'en' ? 'Invalid Admin PIN.' : 'كود الإدارة غير صحيح.');
}

function downloadBlob(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
function exportActivePatientJson() {
  const p = typeof getActivePatient === 'function' ? getActivePatient() : null;
  if (!p) return showToast('لا يوجد ملف مريض نشط.');
  downloadBlob(`${p.id}_${p.full_name.replace(/\s+/g, '_')}.json`, JSON.stringify(p, null, 2), 'application/json;charset=utf-8');
}
function csvEscape(val) { return `"${String(val ?? '').replace(/"/g, '""')}"`; }
function exportPatientsToExcelCsv() {
  const patients = APP_STATE?.patients || [];
  const headers = ['معرف المريض', 'الاسم الرباعي', 'الرقم القومي', 'الهاتف', 'صلة القرابة', 'فصيلة الدم', 'المحافظة', 'الحساسية', 'الأمراض المزمنة', 'كود OTP'];
  const rows = patients.map(p => [p.id, p.full_name, p.national_id, p.phone || '', p.relation, p.blood_type, p.governorate, (p.allergies || []).join(' - '), (p.chronic_diseases || []).join(' - '), p.otp?.code || ''].map(csvEscape).join(','));
  downloadBlob('patients_health_wallet_excel.csv', '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n'), 'text/csv;charset=utf-8');
}
function exportDoctorsToExcelCsv() {
  const doctors = APP_STATE?.doctors || [];
  const headers = ['معرف الطبيب', 'اسم الطبيب', 'التخصص', 'رقم القيد النقابي', 'كود الطبيب OTP', 'المحافظة', 'المنشأة', 'الحالة'];
  const rows = doctors.map(d => [d.id, d.name, d.specialty, d.syndicate_id, d.doctor_otp || '', d.governorate, d.facility_name, d.status].map(csvEscape).join(','));
  downloadBlob('doctors_health_wallet_excel.csv', '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n'), 'text/csv;charset=utf-8');
}
