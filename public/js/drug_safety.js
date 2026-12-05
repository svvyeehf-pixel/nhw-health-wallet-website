// [TAG: JS-DRUG-SAFETY-ENGINE]
/**
 * ============================================================================
 * ملف: js/drug_safety.js
 * الوظيفة: محرك فحص التفاعلات الدوائية وتعارضات الأمراض والحساسية (100% محلي وسريع)
 * يغطي 10 مجموعات تفاعلات دوائية كبرى + البديل الآمن + تعارضات الضغط والسكر والمعدة
 * ============================================================================
 */

// ### [القسم 1]: تصنيف المجموعات الدوائية والكلمات المفتاحية العربية والإنجليزية
const DRUG_CLASSES = {
  nsaid: {
    label: 'مسكن مضاد للالتهاب (NSAID)',
    keywords: ['كتافلام', 'فولتارين', 'بروفين', 'إيبوبروفين', 'ايبوبروفين', 'كيتولاك', 'ديكلوفيناك', 'أولفن', 'اولفن', 'نابروكسين', 'سيلبريكس', 'cataflam', 'voltaren', 'brufen', 'ibuprofen', 'ketolac', 'diclofenac', 'naproxen']
  },
  aspirin: {
    label: 'الأسبرين / مضاد تصفح',
    keywords: ['أسبرين', 'اسبرين', 'أسبوسيد', 'اسبوسيد', 'جوسبرين', 'ريفو', 'aspirin', 'aspocid', 'jusprin']
  },
  steroid: {
    label: 'الكورتيزون (Corticosteroid)',
    keywords: ['كورتيزون', 'ديكساميثازون', 'بريدنيزولون', 'بريدنيزون', 'سوليوبريد', 'أبيدون', 'ابيدون', 'دلتازون', 'cortisone', 'dexamethasone', 'prednisolone', 'prednisone', 'solupred', 'apidone']
  },
  decongestant: {
    label: 'دواء برد قابض للأوعية (Pseudoephedrine / Phenylephrine)',
    keywords: ['كونجستال', 'كومتريكس', '123', 'وان تو ثري', 'بنادول كولد', 'سودوإيفيدرين', 'سودوافيدرين', 'فلوريست', 'congestal', 'comtrex', 'panadol cold', 'pseudoephedrine', 'flurest']
  },
  bp_med: {
    label: 'دواء ضغط دم (ACE / ARB / Beta-Blocker / Diuretic)',
    keywords: ['كونكور', 'بيسوبرولول', 'إندرال', 'اندرال', 'كابوتن', 'كوفرسيل', 'تاريفان', 'إكسفورج', 'لازكس', 'ناتريلكس', 'ليسينوبريل', 'لوسارتان', 'concor', 'bisoprolol', 'inderal', 'capoten', 'coversyl', 'exforge', 'lasix', 'lisinopril', 'losartan']
  },
  ace_arb: {
    label: 'مثبطات ACE أو مستقبلات ARB للضغط والقلب',
    keywords: ['كابوتن', 'كوفرسيل', 'تاريفان', 'ليسينوبريل', 'لوسارتان', 'إكسفورج', 'فالسارتان', 'capoten', 'coversyl', 'lisinopril', 'losartan', 'valsartan', 'exforge']
  },
  potassium_diuretic: {
    label: 'مدر بول حافظ للبوتاسيوم (Spironolactone)',
    keywords: ['سبيرونولاكتون', 'ألداكتون', 'الداكتون', 'spironolactone', 'aldactone']
  },
  beta_blocker: {
    label: 'حاصر بيتا للضغط والقلب',
    keywords: ['كونكور', 'بيسوبرولول', 'إندرال', 'اندرال', 'أتينو', 'اتينو', 'concor', 'bisoprolol', 'inderal', 'atenolol']
  },
  diabetes_med: {
    label: 'أنسولين أو دواء خافض للسكر',
    keywords: ['أنسولين', 'انسولين', 'لانتوس', 'نوفورابيد', 'أكترابيد', 'ميكستارد', 'جلوكوفاج', 'ميتفورمين', 'أماريل', 'اماريل', 'دياميكرون', 'insulin', 'lantus', 'novorapid', 'mixtard', 'glucophage', 'metformin', 'amaryl', 'diamicron']
  },
  anticoagulant: {
    label: 'دواء سيولة دم (Warfarin / DOAC)',
    keywords: ['ماريفان', 'وارفارين', 'بلافيكس', 'زاريلتو', 'إليكويس', 'كليكسان', 'marevan', 'warfarin', 'plavix', 'xarelto', 'eliquis', 'clexane']
  },
  fluoroquinolone: {
    label: 'مضاد حيوي فلوروكينولون',
    keywords: ['سيبروفلوكساسين', 'سيبروسين', 'سيبروفار', 'ليفوفلوكساسين', 'تافانيك', 'ciprofloxacin', 'cipro', 'levofloxacin', 'tavanic']
  },
  macrolide: {
    label: 'مضاد حيوي ماكروليد (Clarithromycin / Erythromycin)',
    keywords: ['كلاريثرومايسين', 'كلاسيد', 'إريثرومايسين', 'اريثرومايسين', 'clarithromycin', 'klacid', 'erythromycin']
  },
  warfarin_antibiotic: {
    label: 'مضاد حيوي يتفاعل مع السيولة',
    keywords: ['فلاجيل', 'ميترونيدازول', 'سبتريم', 'سيبروفلوكساسين', 'كلاريثرومايسين', 'flagyl', 'metronidazole', 'septrin', 'ciprofloxacin', 'clarithromycin']
  },
  statin: {
    label: 'دواء كوليسترول (Statin)',
    keywords: ['أتورفاستاتين', 'اتورفاستاتين', 'أتور', 'اتور', 'ليبيتور', 'سيمفاستاتين', 'زوكور', 'روسوفاستاتين', 'كريستور', 'atorvastatin', 'ator', 'lipitor', 'simvastatin', 'zocor', 'rosuvastatin', 'crestor']
  },
  thyroid_med: {
    label: 'دواء الغدة الدرقية (Levothyroxine / Eltroxin)',
    keywords: ['إلتروكسين', 'التروكسين', 'ثيروكسين', 'ليفوثيروكسين', 'يوثيروكس', 'eltroxin', 'euthyrox', 'levothyroxine', 'synthroid']
  },
  mineral_antacid: {
    label: 'مكملات الكالسيوم أو الحديد أو مضادات الحموضة',
    keywords: ['كالسيوم', 'حديد', 'فيروجلوبين', 'أوستيوكير', 'مضاد حموضة', 'فوار حموضة', 'جافيسكون', 'calcium', 'iron', 'antacid', 'gaviscon', 'osteocare']
  },
  thiazide_diuretic: {
    label: 'مدر بول ثيازيدي (Thiazide Diuretic)',
    keywords: ['ناتريلكس', 'موديوريتك', 'هيدروكلوروثيازيد', 'إنداباميد', 'natrilix', 'moduretic', 'hydrochlorothiazide', 'thiazide', 'indapamide']
  },
  nonselective_bb: {
    label: 'حاصر بيتا غير انتقائي (Propranolol / Inderal)',
    keywords: ['إندرال', 'اندرال', 'بروبرانولول', 'inderal', 'propranolol']
  },
  nitrate: {
    label: 'دواء توسيع شرايين القلب (Nitrate)',
    keywords: ['نيتروجليسرين', 'دينيترا', 'إيزوسوربيد', 'ايزوسوربيد', 'مونوماك', 'إيفوكور', 'nitroglycerin', 'dinitra', 'isosorbide', 'monomak']
  },
  pde5: {
    label: 'مثبط PDE5 (سيلدينافيل / تادالافيل)',
    keywords: ['سيلدينافيل', 'فياجرا', 'تادالافيل', 'سيالس', 'إريك', 'اريك', 'sildenafil', 'viagra', 'tadalafil', 'cialis', 'erec']
  },
  opioid: {
    label: 'مسكن أفيوني (Opioid)',
    keywords: ['ترامادول', 'كودايين', 'مورفين', 'أوكسيكودون', 'tramadol', 'codeine', 'morphine', 'oxycodone']
  },
  benzo: {
    label: 'مهدئ بنزوديازيبين (Benzodiazepine)',
    keywords: ['ألبرازولام', 'البرازولام', 'زاناكس', 'ديازيبام', 'فاليوم', 'كلونازيبام', 'أموتريل', 'alprazolam', 'xanax', 'diazepam', 'valium', 'clonazepam']
  },
  penicillin: {
    label: 'مجموعة البنسلين',
    keywords: ['بنسلين', 'أموكسيسيلين', 'اموكسيسيلين', 'أوجمنتين', 'اوجمنتين', 'هايبيوتك', 'كيورام', 'يوناسين', 'فلوموكس', 'penicillin', 'amoxicillin', 'augmentin', 'hibiotic', 'curam', 'unasyn', 'flumox']
  },
  sulfa: {
    label: 'مركبات السلفا',
    keywords: ['سلفا', 'سبتريم', 'سوتريم', 'sulfa', 'septrin', 'sutrim']
  }
};

// ### [القسم 2]: قواعد التداخل الدوائي (10 مجموعات رئيسية + السبب + البديل الآمن)
// [TAG: JS-DRUG-DRUG-RULES]
const DRUG_DRUG_RULES = [
  {
    a: 'thyroid_med', b: 'mineral_antacid',
    severity: 'تحذير مهم — تباعد الجرعات',
    title: 'تداخل امتصاص: دواء الغدة الدرقية + كالسيوم / حديد / مضاد حموضة',
    reason: 'الكالسيوم والحديد ومضادات الحموضة تعيق امتصاص ليفوثيروكسين (إلتروكسين) وتضعف فعالية علاج خمول الغدة.',
    alternative: 'يُفصل بين دواء الغدة ومكملات الكالسيوم أو الحديد بـ 4 ساعات على الأقل (يؤخذ دواء الغدة صباحاً على الريق).'
  },
  {
    a: 'nsaid', b: 'aspirin', severity: 'high',
    title: 'لا ينفع — خطر حرق وتقرح ونزيف المعدة',
    reason: 'دمج المسكنات (مثل كتافلام/بروفين/فولتارين) مع الأسبرين يضاعف تآكل بطانة المعدة ويسبب التهاباً حاداً أو قرحة ونزيفاً هضمياً.',
    alternative: 'استخدم الباراسيتامول (مثل بنادول) لتسكين الألم الخفيف بعد مراجعة الطبيب، ولا تجمع بين مسكنين من نفس الفئة.'
  },
  {
    a: 'nsaid', b: 'steroid', severity: 'high',
    title: 'لا ينفع — خطر شديد لقرحة ونزيف المعدة',
    reason: 'دمج المسكنات (NSAIDs) مع الكورتيزون يسبب تهيجاً وحرقاناً شديداً بجدار المعدة ويرفع خطر النزيف الهضمي.',
    alternative: 'استبدال المسكن بـ الباراسيتامول أو إضافة واقي معدة تحت إشراف الطبيب عند الضرورة القصوى.'
  },
  {
    a: 'nsaid', b: 'nsaid', severity: 'high',
    title: 'لا ينفع — ازدواج مسكنات يضر المعدة والكلى',
    reason: 'الجمع بين نوعين من مسكنات الـ NSAIDs معاً يضاعف خطر حرق وقرحة المعدة وإجهاد الكلى دون فائدة إضافية.',
    alternative: 'الاكتفاء بنوع واحد فقط بأقل جرعة فعالة، أو التبديل إلى باراسيتامول.'
  },
  {
    a: 'nsaid', b: 'bp_med', severity: 'medium',
    title: 'لا يُنصح به — يضعف دواء الضغط ويجهد الكلى',
    reason: 'المسكنات المضادة للالتهاب تسبب احتباس السوائل وتضعف مفعول أدوية الضغط وقد ترفع خطر إصابة الكلى مع مدرات البول.',
    alternative: 'استخدام باراسيتامول لتسكين الألم الخفيف ومراجعة الطبيب لمتابعة قراءات الضغط.'
  },
  {
    a: 'decongestant', b: 'bp_med', severity: 'high',
    title: 'لا ينفع — يرفع ضغط الدم ويعاكس العلاج',
    reason: 'أدوية البرد المحتوية على سودوإيفيدرين (مثل كونجستال/123) تُضيّق الأوعية الدموية وترفع ضغط الدم بشكل حاد.',
    alternative: 'بخاخ محلول ملحي للأنف وسوائل دافئة، أو أدوية برد مخصصة لمرضى الضغط وخالية من مزيلات الاحتقان.'
  },
  {
    a: 'steroid', b: 'diabetes_med', severity: 'high',
    title: 'لا ينفع بدون تعديل طبي — يرفع سكر الدم بشدة',
    reason: 'الكورتيزون يرفع الجلوكوز في الدم بشكل حاد ويُضعف مفعول الأنسولين وأقراص السكر حتى مع الاستخدام القصير.',
    alternative: 'لا يُستخدم إلا بضرورة طبية وتحت إشراف الطبيب لضبط جرعة الأنسولين وقياس السكر بانتظام.'
  },
  {
    a: 'beta_blocker', b: 'diabetes_med', severity: 'medium',
    title: 'تحذير مهم — قد يُخفي أعراض هبوط السكر',
    reason: 'حاصرات بيتا (مثل كونكور) قد تُخفي علامات هبوط السكر الخطير مثل الرجفة وخفقان القلب عند أخذها مع الأنسولين.',
    alternative: 'مراجعة الطبيب لاختيار بديل ضغط مناسب أو تكثيف قياس السكر اليومي بانتظام.'
  },
  {
    a: 'fluoroquinolone', b: 'diabetes_med', severity: 'high',
    title: 'لا يُنصح به — خطر هبوط أو تذبذب حاد بالسكر',
    reason: 'مضادات الفلوروكينولون (مثل سيبروفلوكساسين/تافانيك) ترفع خطر هبوط السكر الشديد عند دمجها مع الأنسولين أو أدوية السكر.',
    alternative: 'استبدال المضاد الحيوي بفئة أخرى آمنة لمرضى السكري بناءً على وصف الطبيب.'
  },
  {
    a: 'anticoagulant', b: 'nsaid', severity: 'high',
    title: 'لا ينفع — خطر نزيف داخلي حاد',
    reason: 'دمج أدوية السيولة (ماريفان/زاريلتو/بلافيكس) مع المسكنات يرفع خطر النزيف المعوي والداخلي بدرجة خطيرة.',
    alternative: 'تجنب مسكنات NSAIDs واستشارة الطبيب لاستخدام بديل آمن (مثل باراسيتامول بجرعة محددة).'
  },
  {
    a: 'anticoagulant', b: 'warfarin_antibiotic', severity: 'high',
    title: 'لا ينفع بدون متابعة INR — خطر نزيف شديد',
    reason: 'مضادات مثل فلاجيل وسيبروفلوكساسين وسبتريم ترفع نسبة السيولة (INR) بدرجة خطيرة مع الوارفارين.',
    alternative: 'اختيار مضاد حيوي أقل تداخلاً مع السيولة تحت إشراف الطبيب وإجراء تحليل INR فوراً.'
  },
  {
    a: 'nitrate', b: 'pde5', severity: 'high',
    title: 'ممنوع تماماً — هبوط حاد ومميت في ضغط الدم',
    reason: 'الجمع بين أدوية توسيع الشرايين (النترات) والسيلدينافيل (فياجرا/سيالس) يسبب تمدداً مفرطاً للأوعية وهبوطاً خطيراً في الضغط.',
    alternative: 'ممنوع الجمع نهائياً وبأي جرعة؛ يجب مراجعة طبيب القلب لاختيار خطة علاجية آمنة.'
  },
  {
    a: 'statin', b: 'macrolide', severity: 'high',
    title: 'لا ينفع — خطر تلف العضلات وإصابة الكلى',
    reason: 'مضادات الماكروليد (كلاريثرومايسين/إريثرومايسين) ترفع تركيز أدوية الكوليسترول (الستاتين) في الدم مما قد يسبب انحلال العضلات.',
    alternative: 'استبدال المضاد الحيوي ببديل لا يثبط إنزيم الكبد CYP3A4 أو إيقاف الستاتين مؤقتاً بقرار الطبيب.'
  },
  {
    a: 'ace_arb', b: 'potassium_diuretic', severity: 'high',
    title: 'تحذير خطير — ارتفاع البوتاسيوم بالدم (Hyperkalemia)',
    reason: 'دمج أدوية الضغط ACE/ARB مع سبيرونولاكتون (ألداكتون) يرفع البوتاسيوم بدرجة قد تهدد انتظام ضربات القلب.',
    alternative: 'لا يُدمجان إلا بوصفة طبيب قلب مع تحليل بوتاسيوم ووظائف كلى دوري.'
  },
  {
    a: 'opioid', b: 'benzo', severity: 'high',
    title: 'لا ينفع (تحذير صندوق أسود) — خطر توقف التنفس',
    reason: 'دمج المسكنات الأفيونية (ترامادول/مورفين) مع المهدئات (زاناكس/فاليوم) يثبط الجهاز العصبي ويسبب نعاساً شديداً وبطء أو توقف التنفس.',
    alternative: 'تجنب دمجهما نهائياً إلا تحت إشراف طبي لصيق وبأقل جرعة وأقصر مدة ممكنة.'
  }
];

// ### [القسم 3]: دالة التعرف على الفئات الدوائية من النص العربي أو الإنجليزي
function detectDrugClasses(medName) {
  const lower = (medName || '').toLowerCase();
  const matched = [];
  for (const [key, info] of Object.entries(DRUG_CLASSES)) {
    if (info.keywords.some(k => lower.includes(k))) {
      matched.push(key);
    }
  }
  return matched;
}

// ### [القسم 4]: المحرك الرئيسي لفحص دواء جديد ضد (الحساسية + الأمراض المزمنة + أدوية المريض)
function evaluateDrugSafety(candidateMedName, patient, extraMeds = []) {
  const warnings = [];
  if (!candidateMedName || !patient) return warnings;

  const candidateLower = candidateMedName.toLowerCase();
  const candidateClasses = detectDrugClasses(candidateMedName);

  // أ) فحص تعارض الحساسية الدوائية
  for (const allergy of (patient.allergies || [])) {
    const aLower = allergy.toLowerCase();
    let hit = candidateLower.includes(aLower);
    if (!hit && aLower.includes('بنسلين') && candidateClasses.includes('penicillin')) hit = true;
    if (!hit && (aLower.includes('أسبرين') || aLower.includes('اسبرين')) && (candidateClasses.includes('aspirin') || candidateClasses.includes('nsaid'))) hit = true;
    if (!hit && aLower.includes('سلفا') && candidateClasses.includes('sulfa')) hit = true;

    if (hit) {
      warnings.push({
        type: 'allergy',
        severity: 'high',
        title: `تعارض حساسية دوائية (${allergy})`,
        reason: `المريض لديه حساسية مسجلة تجاه (${allergy}) والدواء «${candidateMedName}» ينتمي لنفس المجموعة.`,
        alternative: 'اختر بديلاً من مجموعة دوائية مختلفة تماماً بعد مراجعة الطبيب.'
      });
    }
  }

  // ب) فحص التعارض مع الأمراض المزمنة (الضغط، السكري، قرحة المعدة)
  const diseasesText = (patient.chronic_diseases || []).join(' ').toLowerCase();
  const hasHypertension = diseasesText.includes('ضغط');
  const hasDiabetes = diseasesText.includes('سكر');
  const hasUlcer = diseasesText.includes('معدة') || diseasesText.includes('قرحة');

  if (hasHypertension && candidateClasses.includes('decongestant')) {
    warnings.push({
      type: 'disease', severity: 'high',
      title: 'ممنوع لمرضى ضغط الدم المرتفع',
      reason: `الدواء «${candidateMedName}» يحتوي على قابضات أوعية (سودوإيفيدرين) ترفع ضغط الدم.`,
      alternative: 'بخاخ محلول ملحي للأنف أو دواء برد مخصص لمرضى الضغط.'
    });
  }
  if (hasHypertension && candidateClasses.includes('nsaid')) {
    warnings.push({
      type: 'disease', severity: 'medium',
      title: 'تحذير لمرضى الضغط (مسكنات NSAIDs)',
      reason: `المسكنات المضادة للالتهاب مثل «${candidateMedName}» ترفع ضغط الدم وتقلل فعالية العلاج.`,
      alternative: 'الباراسيتامول كبديل مسكن أخف بعد استشارة الطبيب.'
    });
  }
  if (hasDiabetes && candidateClasses.includes('steroid')) {
    warnings.push({
      type: 'disease', severity: 'high',
      title: 'تحذير خطير لمرضى السكري (الكورتيزون)',
      reason: `الكورتيزون («${candidateMedName}») يرفع سكر الدم بشدة ويعاكس الأنسولين.`,
      alternative: 'لا يُؤخذ إلا بإشراف طبي لتعديل جرعة الأنسولين ومتابعة السكر.'
    });
  }
  if (hasUlcer && (candidateClasses.includes('nsaid') || candidateClasses.includes('aspirin') || candidateClasses.includes('steroid'))) {
    warnings.push({
      type: 'disease', severity: 'high',
      title: 'ممنوع لمرضى قرحة والتهاب المعدة',
      reason: `الدواء «${candidateMedName}» يهيج جدار المعدة بشدة وقد يسبب نزيفاً.`,
      alternative: 'استشارة الطبيب لاختيار بديل آمن على المعدة مثل الباراسيتامول.'
    });
  }

  // ج) فحص التداخل الدوائي مع أدوية المريض الحالية وأدوية الروشتة الجارية
  const existingMeds = [
    ...(patient.medications || []).map(m => m.name),
    ...extraMeds.map(m => typeof m === 'string' ? m : m.name)
  ];

  const seenRules = new Set();
  for (const otherName of existingMeds) {
    if (!otherName || otherName.toLowerCase() === candidateLower) continue;
    const otherClasses = detectDrugClasses(otherName);
    for (const rule of DRUG_DRUG_RULES) {
      const matchForward = candidateClasses.includes(rule.a) && otherClasses.includes(rule.b);
      const matchReverse = candidateClasses.includes(rule.b) && otherClasses.includes(rule.a);
      const ruleKey = `${rule.title}:${otherName}`;
      if ((matchForward || matchReverse) && !seenRules.has(ruleKey)) {
        seenRules.add(ruleKey);
        warnings.push({
          type: 'interaction',
          severity: rule.severity,
          title: `${rule.title} (مع: ${otherName})`,
          reason: rule.reason,
          alternative: rule.alternative
        });
      }
    }
  }

  return warnings;
}

// ### [القسم 5]: فحص شامل لملف أدوية المريض بالكامل
function auditPatientMedicationProfile(patient) {
  const allFindings = [];
  const meds = patient?.medications || [];
  const dedup = new Set();

  meds.forEach((med, idx) => {
    const others = meds.filter((_, j) => j !== idx);
    const fakePatient = { ...patient, medications: others };
    const found = evaluateDrugSafety(med.name, fakePatient);
    for (const w of found) {
      const key = `${w.type}|${w.title.split('(')[0].trim()}`;
      if (!dedup.has(key)) {
        dedup.add(key);
        allFindings.push({ med: med.name, ...w });
      }
    }
  });
  return allFindings;
}

// ### [القسم 6]: فحص مباشر لسؤال عن دوائين في الشات بوت (هل ينفع X مع Y؟)
function checkPairInteraction(text) {
  const classes = detectDrugClasses(text);
  const hits = [];
  for (const rule of DRUG_DRUG_RULES) {
    if (rule.a === rule.b) continue;
    if (classes.includes(rule.a) && classes.includes(rule.b)) {
      hits.push(rule);
    }
  }
  return hits;
}
