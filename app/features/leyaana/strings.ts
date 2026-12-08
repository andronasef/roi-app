import type { ContentKind } from '@roi/shared';

import { pick } from '../../lib/i18n/language';

/**
 * ليا أنا strings in the app language (see lib/i18n/language.ts).
 * Shared tab/badge labels live in `L` (locales); these are feature-local.
 * The name token itself (`{الاسم}`) is content syntax and is never translated.
 */
export const S = pick({
  ar: {
    filterAll: 'الكل',
    kindLabels: {
      verse: 'آية',
      name_of_god: 'اسم من أسماء الله',
      blessing: 'بركة',
    } as Record<ContentKind, string>,
    addFavorite: 'أضف للمفضلة',
    removeFavorite: 'إزالة من المفضلة',
    copyVerse: 'انسخ الآية',
    copyName: 'انسخ الاسم',
    copyBlessing: 'انسخ البركة',
    addPersonalA11y: 'أضف عنصر شخصي',
    settingsA11y: 'إعدادات ليا أنا',
    backToLeyaana: 'ارجع لليا أنا',
    close: 'إغلاق',
    closeDialog: 'إغلاق النافذة',
    historyTitle: 'السجل',
    browseNamesTitle: 'كل أسماء الله',
    browseBlessingsTitle: 'كل البركات',
    searchNames: 'ابحث في أسماء الله...',
    searchBlessings: 'ابحث في البركات...',

    // CopyVerseDialog
    copyForMe: 'ليا أنا',
    copyForSomeone: 'هبعتها لحد',
    recipientGender: 'نوع الشخص',
    boy: 'ولد',
    girl: 'بنت',
    recipientName: 'اسم الشخص (اختياري)',

    // PersonalItemDialog
    editPersonalTitle: 'تعديل عنصر شخصي',
    addPersonalTitle: 'إضافة عنصر شخصي',
    insertNameA11y: 'أدخل اسمك في النص',
    nameTokenHint: 'اضغط عشان تدخل اسمك في مكان المؤشر، وهيظهر باسمك في الآية.',
    deletePersonalTitle: 'حذف العنصر الشخصي',
    deleteItem: 'احذف العنصر',
    keepItem: 'ارجع عن الحذف',
    suggestSuccess: 'تم إرسال اقتراحك للمراجعة — شكراً لمشاركتك',
    suggestDailyLimit: 'وصلت للحد اليومي للاقتراحات النهاردة — جرّب تاني بكرة',
    suggestNotAllowed:
      'النص ده مينفعش يتقترح للكل لأن فيه روابط أو رموز غير مسموحة — شيلها وجرّب تاني',
    suggestRateLimited: 'بعتّ اقتراحات كتير في وقت قصير — استنى دقيقة وجرّب تاني',
    explainerBody: {
      verse:
        'ضفت آية شخصية — تقدر تقترحها للكل، فتظهر لباقي المستخدمين بعد ما نراجعها.',
      name_of_god:
        'ضفت اسم شخصي من أسماء الله — تقدر تقترحه للكل، فيظهر لباقي المستخدمين بعد ما نراجعه.',
      blessing:
        'ضفت بركة شخصية — تقدر تقترحها للكل، فتظهر لباقي المستخدمين بعد ما نراجعها.',
    } as Record<ContentKind, string>,
    explainerPrivacy: 'هنبعت النص ده بس، ومن غير أي بيانات تانية عنك.',
    explainerContinue: 'فهمت، كمّل',
    notNow: 'مش دلوقتي',
    signInBody:
      'عشان نراجع الاقتراحات ونمنع السبام، محتاجين نسجّل بحساب جوجل الأول — ومن غير ما نرفع أي بيانات شخصية تانية.',
    signInAndSend: 'سجّل بجوجل وابعت الاقتراح',
    myPersonalItems: 'عناصري الشخصية',
    editPersonalA11y: 'عدّل العنصر الشخصي',
    deletePersonalA11y: 'احذف العنصر الشخصي',
  },
  en: {
    filterAll: 'All',
    kindLabels: {
      verse: 'Verse',
      name_of_god: 'Name of God',
      blessing: 'Blessing',
    },
    addFavorite: 'Add to favorites',
    removeFavorite: 'Remove from favorites',
    copyVerse: 'Copy verse',
    copyName: 'Copy name',
    copyBlessing: 'Copy blessing',
    addPersonalA11y: 'Add a personal item',
    settingsA11y: 'For Me settings',
    backToLeyaana: 'Back to For Me',
    close: 'Close',
    closeDialog: 'Close',
    historyTitle: 'History',
    browseNamesTitle: 'All names of God',
    browseBlessingsTitle: 'All blessings',
    searchNames: 'Search names of God...',
    searchBlessings: 'Search blessings...',

    copyForMe: 'For me',
    copyForSomeone: "I'll send it to someone",
    recipientGender: 'Who is it for',
    boy: 'Boy',
    girl: 'Girl',
    recipientName: "Person's name (optional)",

    editPersonalTitle: 'Edit personal item',
    addPersonalTitle: 'Add personal item',
    insertNameA11y: 'Insert your name into the text',
    nameTokenHint:
      'Tap to insert {الاسم} at the cursor; the verse will show your name in its place.',
    deletePersonalTitle: 'Delete personal item',
    deleteItem: 'Delete item',
    keepItem: "Don't delete",
    suggestSuccess: 'Your suggestion was sent for review. Thanks for sharing!',
    suggestDailyLimit: "You've reached today's suggestion limit. Try again tomorrow.",
    suggestNotAllowed:
      "This text can't be suggested to everyone because it has links or symbols that aren't allowed. Remove them and try again.",
    suggestRateLimited: "You've sent a lot of suggestions in a short time. Wait a minute and try again.",
    explainerBody: {
      verse:
        'You added a personal verse. You can suggest it to everyone, and it will show for other users after we review it.',
      name_of_god:
        'You added a personal name of God. You can suggest it to everyone, and it will show for other users after we review it.',
      blessing:
        'You added a personal blessing. You can suggest it to everyone, and it will show for other users after we review it.',
    },
    explainerPrivacy: 'We only send this text, with no other data about you.',
    explainerContinue: 'Got it, continue',
    notNow: 'Not now',
    signInBody:
      "To review suggestions and prevent spam, we need you to sign in with Google first. We don't upload any other personal data.",
    signInAndSend: 'Sign in with Google and send',
    myPersonalItems: 'My personal items',
    editPersonalA11y: 'Edit personal item',
    deletePersonalA11y: 'Delete personal item',
  },
});

/** Copy-button accessibility label for a content kind. */
export function copyLabelFor(kind: ContentKind): string {
  return kind === 'verse' ? S.copyVerse : kind === 'name_of_god' ? S.copyName : S.copyBlessing;
}
