import { localDigits, pick } from '../../lib/i18n/language';

/** UI strings for «إيه الجديد» / What's New and the Changelog (see lib/i18n/language.ts). */
export const WHATS_NEW_STRINGS = pick({
  ar: {
    back: 'رجوع',
    title: 'إيه الجديد',
    where: (path: string) => `فين: ${path}`,
    slideOf: (n: number, total: number) => `الشريحة ${localDigits(n)} من ${localDigits(total)}`,
    next: 'التالي',
    done: 'تمام',
    changelogTitle: 'سجل التحديثات',
    version: (v: string) => `الإصدار ${localDigits(v)}`,
  },
  en: {
    back: 'Back',
    title: "What's New",
    where: (path) => `Where: ${path}`,
    slideOf: (n, total) => `Slide ${localDigits(n)} of ${localDigits(total)}`,
    next: 'Next',
    done: 'Done',
    changelogTitle: 'Changelog',
    version: (v) => `Version ${localDigits(v)}`,
  },
});

/** Text drawn inside the decorative slide pictures (mockups.tsx). */
export const MOCKUP_STRINGS = pick({
  ar: {
    verseRef: 'مزمور ٢٣: ١',
    verseText: 'الرب راعيّ فلا يعوزني شيء. في مراعٍ خضر يربضني.',
    playNormal: 'تشغيل عادي',
    repeatOne: 'تكرار الآية',
    repeatAll: 'تكرار الكل',
    hide25: 'إخفاء ٢٥٪',
    hide50: 'إخفاء ٥٠٪',
    hideAll: 'إخفاء الكل',
    // null = a hidden word, drawn as a bar.
    hideWords: ['الرب', null, 'فلا', null, 'شيء', null] as readonly (string | null)[],
    whatsappStory: 'ستوري واتساب',
    socialMedia: 'السوشيال ميديا',
    messageFriends: 'رسالة لأصحابك',
    light: 'فاتح',
    dark: 'غامق',
    system: 'حسب الجهاز',
    readingPlanTitle: 'الكتاب كله في سنة',
    readingPlanDay: 'اليوم ١٢ من ٣٦٥',
    readingPlanBook: 'تكوين ٣٤–٣٦',
    readingPlanProgress: '٣٩ من ١١٨٩ إصحاح',
  },
  en: {
    verseRef: 'Psalm 23:1',
    verseText: 'The Lord is my shepherd; I shall not want. He makes me lie down in green pastures.',
    playNormal: 'Play once',
    repeatOne: 'Repeat verse',
    repeatAll: 'Repeat all',
    hide25: 'Hide 25%',
    hide50: 'Hide 50%',
    hideAll: 'Hide all',
    hideWords: ['The', null, 'is', null, 'shepherd', null],
    whatsappStory: 'WhatsApp status',
    socialMedia: 'Social media',
    messageFriends: 'Message your friends',
    light: 'Light',
    dark: 'Dark',
    system: 'Match device',
    readingPlanTitle: 'The whole Bible in a year',
    readingPlanDay: 'Day 12 of 365',
    readingPlanBook: 'Genesis 34–36',
    readingPlanProgress: '39 of 1189 chapters',
  },
});
