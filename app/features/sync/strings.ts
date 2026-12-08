import { formatLocalDate, localDigits, pick } from '../../lib/i18n/language';

/** Sync / backup UI strings (see lib/i18n/language.ts). Pure: unit tests import it. */
export const S = pick({
  ar: {
    sourceDrive: 'من جوجل درايف',
    sourceZip: 'من ملف .zip',
    countVerses: (n: number) => `${localDigits(n)} آية في الحفظ`,
    countPrayers: (n: number) => `${localDigits(n)} صلاة`,
    countGratitudeLines: (n: number) => `${localDigits(n)} سطر شكر`,
    countRecordings: (n: number) => `${localDigits(n)} تسجيل صوتي`,
    countReadingPlans: (n: number) => `${localDigits(n)} خطة قراية`,
    previewTitle: 'معاينة النسخة الاحتياطية',
    previewSubtitle: (source: string, exportedAt: Date) =>
      `${source} · تاريخ النسخة: ${formatLocalDate(exportedAt)}`,
    mergeNote: 'بياناتك الحالية على الموبايل هتفضل موجودة وهيتم دمجها بأمان.',
    restoreAndMerge: 'استعادة ودمج البيانات',
    cancel: 'إلغاء',
    invalidZip:
      'الملف ده مش نسخة احتياطية صالحة لروعي — تأكد إنك اخترت ملف .zip متصدر من التطبيق.',
    suggestionMissingFields: 'العنوان والنص مطلوبين عشان الاقتراح يتبعت',
  },
  en: {
    sourceDrive: 'From Google Drive',
    sourceZip: 'From a .zip file',
    countVerses: (n) => `${n} ${n === 1 ? 'verse' : 'verses'} in Memorize`,
    countPrayers: (n) => `${n} ${n === 1 ? 'prayer' : 'prayers'}`,
    countGratitudeLines: (n) => `${n} gratitude ${n === 1 ? 'line' : 'lines'}`,
    countRecordings: (n) => `${n} voice ${n === 1 ? 'recording' : 'recordings'}`,
    countReadingPlans: (n) => `${n} reading ${n === 1 ? 'plan' : 'plans'}`,
    previewTitle: 'Backup preview',
    previewSubtitle: (source, exportedAt) =>
      `${source} · Backup date: ${formatLocalDate(exportedAt)}`,
    mergeNote: 'The data already on your phone stays, and will be merged safely.',
    restoreAndMerge: 'Restore and merge data',
    cancel: 'Cancel',
    invalidZip:
      "This file isn't a valid Ro'i backup — make sure you picked a .zip file exported from the app.",
    suggestionMissingFields: 'A title and text are needed to send the suggestion',
  },
});
