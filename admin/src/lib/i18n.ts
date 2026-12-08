import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  type AppLanguage,
  digitsFor,
  formatDateFor,
  isAppLanguage,
  LANGUAGE_META,
  nextLanguage,
} from '@roi/shared';

/**
 * Dashboard UI language = any app language. `ADMIN_DICTIONARY` is a
 * Record<AdminLang, AdminCopy>, so a new code in SUPPORTED_LANGUAGES is a compile
 * error here until its dictionary exists; direction, digits and dates come from
 * LANGUAGE_META.
 */
export type AdminLang = AppLanguage;

export const ADMIN_LANG_STORAGE_KEY = 'roi_admin_lang';

const AR_COPY = {
  appName: 'روعي — لوحة الإدارة',
  appSubtitle: 'إدارة المحتوى والمراجعة',
  nav: {
    verses: 'الآيات',
    names: 'أسماء الله',
    blessings: 'البركات',
    suggestions: 'الاقتراحات',
    auditLog: 'سجل التعديلات',
    contentVersion: 'إصدار المحتوى',
    signOut: 'تسجيل الخروج',
    apiKeys: 'مفاتيح API',
  },
  cta: {
    publishNew: 'نشر العنصر الجديد',
    saveChanges: 'حفظ التغييرات',
    addVerse: 'إضافة آية جديدة',
    addName: 'إضافة اسم جديد',
    addBlessing: 'إضافة بركة جديدة',
    acceptSuggestion: 'اعتماد ونشر الاقتراح',
    signInGoogle: 'تسجيل الدخول بحساب جوجل',
    backToCatalog: 'الرجوع إلى القائمة',
    keepItem: 'إبقاء العنصر',
    retryRequest: 'إعادة المحاولة',
    restoreItem: 'استعادة العنصر',
    editItem: 'تعديل العنصر',
    softDeleteItem: 'حذف العنصر مؤقتاً',
    rejectSuggestion: 'رفض الاقتراح',
    openInEditor: 'فتح في المحرر',
    reviewSuggestion: 'مراجعة',
    clearNeutral: 'تفريغ للاختبار المحايد',
    close: 'إغلاق',
  },
  empty: {
    catalogHeading: 'لا توجد عناصر في هذا القسم بعد',
    catalogBody: 'أضف أول عنصر ليصل للمستخدمين في التحديث القادم.',
    searchHeading: 'لا توجد نتائج مطابقة لبحثك',
    searchBody: 'جرّب كلمة أخرى بدون تشكيل أو امسح مربع البحث لعرض كل العناصر.',
    pendingSuggestionsHeading: 'لا توجد اقتراحات بانتظار المراجعة',
    pendingSuggestionsBody:
      'كل اقتراحات المستخدمين تمت مراجعتها. تفقد تبويب المقبولة أو المرفوضة عند الحاجة.',
    auditLogHeading: 'لا توجد تعديلات مسجلة بعد',
    auditLogBody:
      'ستظهر هنا كل عمليات الإضافة والتعديل والحذف والاستعادة والمراجعة تلقائياً.',
  },
  errors: {
    allowlist403:
      'هذا البريد غير مصرح له بالدخول إلى لوحة إدارة روعي. سجّل الدخول بحساب مشرف معتمد أو اطلب إضافتك إلى ADMIN_EMAILS.',
    braceRuleAdm06:
      'الرمز الوحيد المسموح به داخل الأقواس هو {الاسم} — احذف أي أقواس أخرى ثم أعد الحفظ.',
    sessionExpired401:
      'انتهت صلاحية الجلسة — مسودتك محفوظة هنا. سجّل الدخول بحساب جوجل للاستمرار بدون فقدان التعديلات.',
    contentConflict:
      'تم تعديل هذا العنصر أو حذفه بواسطة مشرف آخر. إن حفظت مرة أخرى فسيحل تعديلك محل تعديله — لمراجعة آخر نسخة أولاً، انسخ مسودتك ثم أعد فتح الصفحة.',
    concurrentModeration409:
      'تمت مراجعة هذا الاقتراح بالفعل بواسطة مشرف آخر. حدّث القائمة لعرض الحالة الحالية.',
    networkFailure:
      'تعذر الاتصال بالخادم حالياً — تأكد من الشبكة واضغط إعادة المحاولة دون إغلاق الصفحة.',
    emptyText: 'النص لا يمكن أن يكون فارغاً',
    noLinksOrHtml: 'الروابط والصور وأكواد HTML غير مسموح بها في النص',
    tooLong: 'النص أطول من المسموح (٢٠٠ حرف كحد أقصى)',
    requiredField: 'هذا الحقل مطلوب',
    googleNotConfigured: 'معرّف عميل جوجل غير مهيأ على الخادم.',
  },
  warnings: {
    oneSidedNameD06:
      'تنبيه غير مانع: شريحة {الاسم} موجودة في صيغة واحدة فقط. يمكنك الحفظ كما هو إذا كان هذا مقصوداً.',
  },
  confirmations: {
    softDelete: {
      title: 'حذف العنصر مؤقتاً',
      body: 'سيتم إخفاء هذا العنصر من التطبيق في التحديث القادم مع إمكانية استعادته لاحقاً من قائمة المحذوفات.',
      confirm: 'تأكيد الحذف المؤقت',
      cancel: 'إبقاء العنصر',
    },
    rejectSuggestion: {
      title: 'رفض الاقتراح',
      body: 'سيُزال الاقتراح من قائمة الانتظار فوراً ويُسجّل في سجل التعديلات.',
      noteLabel: 'ملاحظة داخلية (اختياري)',
      notePlaceholder: 'سبب الرفض أو ملاحظة للمشرفين...',
      confirm: 'تأكيد رفض الاقتراح',
      cancel: 'إبقاء قيد المراجعة',
    },
    unsavedChanges: {
      title: 'تغييرات غير محفوظة',
      body: 'لديك تعديلات لم تُحفظ بعد. هل تريد المغادرة وفقدان التغييرات؟',
      confirm: 'مغادرة الصفحة',
      cancel: 'متابعة التحرير',
    },
  },
  catalog: {
    searchPlaceholder: 'ابحث بدون تشكيل...',
    searchLabel: 'بحث',
    itemCount: 'عدد العناصر',
    activeTab: 'النشطة',
    deletedTab: 'المحذوفات',
    hasNameChip: 'يحتوي {الاسم}',
    dualGender: 'صيغتان',
    updatedAt: 'آخر تحديث',
    version: 'الإصدار',
    actions: 'إجراءات',
  },
  editor: {
    refLabel: 'المرجع',
    refPlaceholder: 'مثال: مزمور ٢٣: ١',
    titleLabel: 'العنوان',
    titlePlaceholder: 'أدخل العنوان...',
    verseRefLabel: 'الآية الداعمة (اختياري)',
    verseRefPlaceholder: 'مثال: يوحنا ٣: ١٦',
    sameForBothLabel: 'نفس النص للذكر والأنثى',
    maleTextLabel: 'صيغة الذكر',
    femaleTextLabel: 'صيغة الأنثى',
    singleTextLabel: 'النص',
    toolbar: {
      bold: 'عريض',
      italic: 'مائل',
      h2: 'عنوان رئيسي (H2)',
      h3: 'عنوان فرعي (H3)',
      bulletList: 'قائمة نقطية',
      blockquote: 'اقتباس',
      insertNameChip: 'إدراج {الاسم}',
      chipDisplayLabel: 'الاسم',
    },
    preview: {
      heading: 'معاينة الجوال المباشرة',
      testNameLabel: 'اسم التجربة',
      testNamePlaceholder: 'اكتب اسماً للتجربة...',
      defaultMaleName: 'مينا',
      defaultFemaleName: 'سارة',
      genderLabel: 'النوع',
      maleOption: 'ذكر',
      femaleOption: 'أنثى',
      neutralHint: 'وضع المعاينة المحايدة (بدون اسم)',
    },
  },
  moderation: {
    tabs: {
      pending: 'قيد المراجعة',
      accepted: 'المقبولة',
      rejected: 'المرفوضة',
    },
    submitterContext: 'بيانات المرسل',
    submitterEmail: 'البريد الإلكتروني',
    submittedAt: 'تاريخ الإرسال',
    historyCounts: 'السجل التاريخي للمرسل',
    acceptedCount: 'مقبولة',
    rejectedCount: 'مرفوضة',
    pendingCount: 'قيد المراجعة',
    moderationNote: 'ملاحظة المراجعة',
    refreshQueue: 'تحديث القائمة',
    emptyOther: 'لا توجد اقتراحات في هذا التبويب',
    suggestion: 'الاقتراح',
  },
  audit: {
    actionFilter: 'نوع الإجراء',
    entityFilter: 'نوع الكيان',
    allOption: 'الكل',
    timestamp: 'الوقت',
    actor: 'المشرف',
    action: 'الإجراء',
    entityType: 'الكيان',
    entityId: 'المعرف',
    contentVersion: 'الإصدار',
    summary: 'التفاصيل',
    expandSummary: 'عرض التفاصيل',
    collapseSummary: 'إخفاء التفاصيل',
  },
  toast: {
    saved: 'تم حفظ التغييرات بنجاح',
    published: 'تم نشر العنصر بنجاح',
    softDeleted: 'تم حذف العنصر مؤقتاً',
    restored: 'تمت استعادة العنصر بنجاح',
    suggestionAccepted: 'تم اعتماد الاقتراح ونشره',
    suggestionRejected: 'تم رفض الاقتراح',
  },
  translations: {
    /** Language names as adjectives, used inside the templates below (`%s`). */
    languageNames: { en: 'الإنجليزية' },
    heading: 'الترجمة %s',
    hint: 'اترك أي حقل فارغاً ليظهر النص العربي مكانه في التطبيق. احتفظ بـ {الاسم} كما هو.',
    saveFirst: 'احفظ العنصر بالعربية أولاً، ثم أضف ترجماته.',
    refLabel: 'المرجع (%s)',
    titleLabel: 'العنوان (%s)',
    verseRefLabel: 'الآية الداعمة (%s، اختياري)',
    textLabel: 'النص (%s)',
    femaleTextLabel: 'صيغة الأنثى (%s، اختياري)',
    save: 'حفظ الترجمة %s',
    clear: 'حذف الترجمة %s',
    missingBadge: 'الترجمة %s ناقصة',
    partialBadge: 'الترجمة %s غير مكتملة',
    missingFilter: 'بدون ترجمة %s فقط',
    clearConfirm: {
      title: 'حذف الترجمة',
      body: 'سيظهر النص العربي لهذا العنصر لمستخدمي هذه اللغة في التحديث القادم.',
      confirm: 'تأكيد حذف الترجمة',
      cancel: 'إبقاء الترجمة',
    },
  },
  apiKeys: {
    title: 'مفاتيح API',
    intro:
      'استخدم مفتاح API لتعديل المحتوى من سكربت (مثل رفع الترجمات). المفتاح يقدر يقرأ ويعدّل كل المحتوى والترجمات ويراجع الاقتراحات، لكنه لا يقدر يدير المفاتيح.',
    docsHint: 'طريقة الاستخدام موثّقة في backend/docs/API.md.',
    nameLabel: 'اسم المفتاح',
    namePlaceholder: 'مثال: سكربت الترجمة',
    create: 'إنشاء مفتاح',
    createdTitle: 'تم إنشاء المفتاح',
    onceWarning: 'انسخ المفتاح الآن — لن تراه مرة أخرى. لو ضاع منك، ألغِه وأنشئ مفتاحاً جديداً.',
    copy: 'نسخ المفتاح',
    copied: 'تم نسخ المفتاح',
    done: 'تم، نسخته',
    name: 'الاسم',
    prefix: 'بداية المفتاح',
    createdBy: 'أنشأه',
    createdAt: 'تاريخ الإنشاء',
    lastUsed: 'آخر استخدام',
    status: 'الحالة',
    never: 'لم يُستخدم',
    active: 'فعّال',
    revoked: 'ملغى',
    revoke: 'إلغاء المفتاح',
    revokeConfirm: {
      title: 'إلغاء المفتاح',
      body: 'سيتوقف أي سكربت يستخدم هذا المفتاح فوراً. لا يمكن التراجع عن الإلغاء.',
      confirm: 'تأكيد الإلغاء',
      cancel: 'إبقاء المفتاح',
    },
    emptyHeading: 'لا توجد مفاتيح بعد',
    emptyBody: 'أنشئ مفتاحاً لتعديل المحتوى من سكربت.',
    toastCreated: 'تم إنشاء المفتاح',
    toastRevoked: 'تم إلغاء المفتاح',
  },
} as const;

type DeepWiden<T> = T extends string
  ? string
  : { [K in keyof T]: DeepWiden<T[K]> };

export type AdminCopy = DeepWiden<typeof AR_COPY>;

const EN_COPY: AdminCopy = {
  appName: "Ro'i Admin",
  appSubtitle: 'Content & Moderation',
  nav: {
    verses: 'Verses',
    names: 'Names of God',
    blessings: 'Blessings',
    suggestions: 'Suggestions',
    auditLog: 'Audit Log',
    contentVersion: 'Content Version',
    signOut: 'Sign Out',
    apiKeys: 'API Keys',
  },
  cta: {
    publishNew: 'Publish Content Item',
    saveChanges: 'Save Changes',
    addVerse: 'Add New Verse',
    addName: 'Add New Name',
    addBlessing: 'Add New Blessing',
    acceptSuggestion: 'Accept & Publish Suggestion',
    signInGoogle: 'Sign in with Google',
    backToCatalog: 'Back to Catalog',
    keepItem: 'Keep Item',
    retryRequest: 'Retry Request',
    restoreItem: 'Restore Item',
    editItem: 'Edit Item',
    softDeleteItem: 'Soft Delete Item',
    rejectSuggestion: 'Reject Suggestion',
    openInEditor: 'Open in Editor',
    reviewSuggestion: 'Review',
    clearNeutral: 'Clear for neutral',
    close: 'Close',
  },
  empty: {
    catalogHeading: 'No items in this catalog yet',
    catalogBody: 'Create the first item so it reaches mobile users on their next sync.',
    searchHeading: 'No items match your search',
    searchBody: 'Try another keyword or clear the search filter to view all catalog items.',
    pendingSuggestionsHeading: 'No pending suggestions to review',
    pendingSuggestionsBody:
      'All user submissions have been moderated. Switch to Accepted or Rejected to review history.',
    auditLogHeading: 'No audit entries recorded yet',
    auditLogBody:
      'Every content creation, edit, soft-delete, restore, and moderation decision will appear here.',
  },
  errors: {
    allowlist403:
      "This Google account is not on the Ro'i admin allowlist. Sign in with an authorized account or ask the owner to add it to ADMIN_EMAILS.",
    braceRuleAdm06:
      'Only the {الاسم} name chip is permitted inside curly braces — remove other {…} braces and try again.',
    sessionExpired401:
      'Your admin session expired — your unsaved edits are preserved. Sign in with Google below to continue saving.',
    contentConflict:
      'This item was edited or deleted by another admin. Saving again will overwrite their change with your draft — to review the latest version first, copy your draft and reopen the page.',
    concurrentModeration409:
      'This suggestion was already moderated by another admin. Refresh the queue to see its latest status.',
    networkFailure:
      'Could not reach the backend server — check your connection and select Retry Request without leaving this page.',
    emptyText: 'Text cannot be empty',
    noLinksOrHtml: 'Links, images and HTML are not allowed in the text',
    tooLong: 'Too long (200 characters at most)',
    requiredField: 'This field is required',
    googleNotConfigured: 'Google OAuth Client ID is not configured on the server.',
  },
  warnings: {
    oneSidedNameD06:
      'Non-blocking warning: The {الاسم} chip appears in only one gender variant. You may still save if intentional.',
  },
  confirmations: {
    softDelete: {
      title: 'Soft Delete Item',
      body: 'This item will be removed from mobile apps on the next delta sync and can be restored anytime from the Deleted filter.',
      confirm: 'Confirm Soft Delete',
      cancel: 'Keep Item',
    },
    rejectSuggestion: {
      title: 'Reject Suggestion',
      body: 'This suggestion will immediately leave the Pending queue and be recorded in the audit log.',
      noteLabel: 'Internal Note (Optional)',
      notePlaceholder: 'Reason for rejection or moderator note...',
      confirm: 'Confirm Reject Suggestion',
      cancel: 'Keep Pending',
    },
    unsavedChanges: {
      title: 'Unsaved Changes',
      body: 'You have unsaved edits. Leave this page and discard changes?',
      confirm: 'Leave Page',
      cancel: 'Keep Editing',
    },
  },
  catalog: {
    searchPlaceholder: 'Search without diacritics...',
    searchLabel: 'Search',
    itemCount: 'Items',
    activeTab: 'Active',
    deletedTab: 'Deleted',
    hasNameChip: 'Uses {الاسم}',
    dualGender: 'Dual Gender',
    updatedAt: 'Updated',
    version: 'Version',
    actions: 'Actions',
  },
  editor: {
    refLabel: 'Reference',
    refPlaceholder: 'e.g., مزمور ٢٣: ١',
    titleLabel: 'Title',
    titlePlaceholder: 'Enter Arabic title...',
    verseRefLabel: 'Supporting Verse (Optional)',
    verseRefPlaceholder: 'e.g., يوحنا ٣: ١٦',
    sameForBothLabel: 'Same text for male & female',
    maleTextLabel: 'Male Variant',
    femaleTextLabel: 'Female Variant',
    singleTextLabel: 'Content Text',
    toolbar: {
      bold: 'Bold',
      italic: 'Italic',
      h2: 'Heading 2',
      h3: 'Heading 3',
      bulletList: 'Bullet List',
      blockquote: 'Blockquote',
      insertNameChip: 'Insert Name Chip',
      chipDisplayLabel: 'الاسم',
    },
    preview: {
      heading: 'Live Mobile Preview',
      testNameLabel: 'Test Name',
      testNamePlaceholder: 'Type a test name...',
      defaultMaleName: 'مينا',
      defaultFemaleName: 'سارة',
      genderLabel: 'Gender',
      maleOption: 'Male',
      femaleOption: 'Female',
      neutralHint: 'Neutral preview mode (no name)',
    },
  },
  moderation: {
    tabs: {
      pending: 'Pending',
      accepted: 'Accepted',
      rejected: 'Rejected',
    },
    submitterContext: 'Submitter Context',
    submitterEmail: 'Email',
    submittedAt: 'Submitted At',
    historyCounts: 'Submitter History',
    acceptedCount: 'Accepted',
    rejectedCount: 'Rejected',
    pendingCount: 'Pending',
    moderationNote: 'Moderation Note',
    refreshQueue: 'Refresh Queue',
    emptyOther: 'No suggestions in this tab',
    suggestion: 'Suggestion',
  },
  audit: {
    actionFilter: 'Action',
    entityFilter: 'Entity Type',
    allOption: 'All',
    timestamp: 'Timestamp',
    actor: 'Admin',
    action: 'Action',
    entityType: 'Entity',
    entityId: 'Entity ID',
    contentVersion: 'Version',
    summary: 'Summary',
    expandSummary: 'Show Details',
    collapseSummary: 'Hide Details',
  },
  toast: {
    saved: 'Changes saved',
    published: 'Content item published',
    softDeleted: 'Item soft-deleted',
    restored: 'Item restored',
    suggestionAccepted: 'Suggestion accepted & published',
    suggestionRejected: 'Suggestion rejected',
  },
  translations: {
    languageNames: { en: 'English' },
    heading: '%s translation',
    hint: 'Leave a field empty to show the Arabic text in its place in the app. Keep {الاسم} as is.',
    saveFirst: 'Save the Arabic item first, then add its translations.',
    refLabel: 'Reference (%s)',
    titleLabel: 'Title (%s)',
    verseRefLabel: 'Supporting verse (%s, optional)',
    textLabel: 'Text (%s)',
    femaleTextLabel: 'Female form (%s, optional)',
    save: 'Save %s translation',
    clear: 'Clear %s translation',
    missingBadge: 'Missing %s',
    partialBadge: '%s incomplete',
    missingFilter: 'Missing %s only',
    clearConfirm: {
      title: 'Clear translation',
      body: 'Users of this language will see the Arabic text for this item after their next sync.',
      confirm: 'Confirm Clear Translation',
      cancel: 'Keep Translation',
    },
  },
  apiKeys: {
    title: 'API Keys',
    intro:
      'Use an API key to edit content from a script (for example, to upload translations). A key can read and edit all content and translations and moderate suggestions, but cannot manage keys.',
    docsHint: 'Usage is documented in backend/docs/API.md.',
    nameLabel: 'Key name',
    namePlaceholder: 'e.g. translation script',
    create: 'Create Key',
    createdTitle: 'API key created',
    onceWarning: "Copy this key now — you won't see it again. If you lose it, revoke it and create a new one.",
    copy: 'Copy Key',
    copied: 'Key copied',
    done: "Done, I've copied it",
    name: 'Name',
    prefix: 'Prefix',
    createdBy: 'Created by',
    createdAt: 'Created',
    lastUsed: 'Last used',
    status: 'Status',
    never: 'Never',
    active: 'Active',
    revoked: 'Revoked',
    revoke: 'Revoke Key',
    revokeConfirm: {
      title: 'Revoke API key',
      body: 'Any script using this key stops working immediately. This cannot be undone.',
      confirm: 'Confirm Revoke',
      cancel: 'Keep Key',
    },
    emptyHeading: 'No API keys yet',
    emptyBody: 'Create a key to edit content from a script.',
    toastCreated: 'API key created',
    toastRevoked: 'API key revoked',
  },
};

export const ADMIN_DICTIONARY: Record<AdminLang, AdminCopy> = {
  ar: AR_COPY,
  en: EN_COPY,
};

/** Fill the `%s` placeholder of a dictionary template. */
export function fmt(template: string, value: string): string {
  return template.replace('%s', value);
}

/**
 * Validation messages that arrive in Arabic (shared zod schemas, backend errors) → the current
 * UI language. Unknown messages are returned unchanged.
 */
export function localizeValidationMessage(message: string, t: AdminCopy): string {
  const known: [string, string][] = [
    [AR_COPY.errors.emptyText, t.errors.emptyText],
    ['الرمز الوحيد المسموح به داخل الأقواس هو {الاسم}', t.errors.braceRuleAdm06],
    [AR_COPY.errors.noLinksOrHtml, t.errors.noLinksOrHtml],
  ];
  let out = message;
  for (const [arabic, localized] of known) {
    if (out.includes(arabic) && arabic !== localized) {
      out = out.replace(arabic, localized);
    }
  }
  return out;
}

/** Format numeric counts and version numbers with the language's digits (LANGUAGE_META). */
export function formatNumber(value: number, lang: AdminLang): string {
  if (!Number.isFinite(value)) {
    return '';
  }
  return digitsFor(lang, value);
}

/** Format an epoch-ms timestamp: `<day> <month> <year> · hh:mm` in right-to-left languages, short ISO-style otherwise. */
export function formatTimestamp(ms: number, lang: AdminLang): string {
  if (!Number.isFinite(ms)) {
    return '';
  }
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  if (LANGUAGE_META[lang].dir === 'rtl') {
    return `${formatDateFor(lang, date)} · ${digitsFor(lang, hh)}:${digitsFor(lang, mm)}`;
  }

  const yyyy = String(date.getFullYear());
  const mon = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mon}-${dd} ${hh}:${mm}`;
}

function readStoredLang(): AdminLang {
  if (typeof window === 'undefined') {
    return 'ar';
  }
  try {
    const stored = window.localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
    if (isAppLanguage(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
  return 'ar';
}

function writeStoredLang(lang: AdminLang): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(ADMIN_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
}

export interface I18nContextValue {
  lang: AdminLang;
  dir: 'rtl' | 'ltr';
  setLang: (next: AdminLang) => void;
  /** Switch to the next language (wraps); with more than two languages it cycles. */
  toggleLang: () => void;
  /** Native name of the language `toggleLang` switches to (the switch button's label). */
  nextLangName: string;
  t: AdminCopy;
  formatNumber: (value: number) => string;
  formatTimestamp: (ms: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  children: ReactNode;
  initialLang?: AdminLang;
}

export function I18nProvider({ children, initialLang }: I18nProviderProps) {
  const [lang, setLangState] = useState<AdminLang>(() => initialLang ?? readStoredLang());

  const dir = LANGUAGE_META[lang].dir;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
    }
  }, [lang, dir]);

  const setLang = useCallback((next: AdminLang) => {
    setLangState(next);
    writeStoredLang(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next = nextLanguage(prev);
      writeStoredLang(next);
      return next;
    });
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir,
      setLang,
      toggleLang,
      nextLangName: LANGUAGE_META[nextLanguage(lang)].nativeName,
      t: ADMIN_DICTIONARY[lang],
      formatNumber: (v: number) => formatNumber(v, lang),
      formatTimestamp: (ms: number) => formatTimestamp(ms, lang),
    }),
    [lang, dir, setLang, toggleLang],
  );

  return createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
