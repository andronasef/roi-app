import { currentLanguage, localDigits, pick } from '../../lib/i18n/language';
import type { LeyaanaPeriodKey } from './snapshot';

/**
 * Home-screen widget labels in the app language.
 *
 * A function (not a module-level constant) so it resolves at snapshot build
 * time: tests switch the language between builds. iOS widget layouts cannot
 * import this (isolated runtime), so snapshot.ts copies every label into the
 * snapshot props; Android widgets read the same snapshot fields.
 *
 * Imports `lib/i18n/language` directly (no react-native) so unit tests can load it.
 */
export function widgetStrings() {
  return pick({
    ar: {
      leyaanaTitle: 'ليا أنا',
      memorizeTitle: 'حفظ الآيات',
      intercessionTitle: 'تشفع',
      gratitudeTitle: 'دفتر الشكر',
      periodLabels: {
        name: 'اسم الله النهاردة',
        blessing: 'بركة النهاردة',
        daily: 'آية اليوم',
        weekly: 'آية الأسبوع',
        monthly: 'آية الشهر',
      } as Record<LeyaanaPeriodKey, string>,
      leyaanaEmpty: 'افتح ليا أنا عشان تقرأ آيتك',
      leyaanaTapHintShort: 'دوس على الآية للتبديل',
      leyaanaTapHint: 'دوس للتبديل بين الآية واسم الله والبركة',
      memorizeDue: (n: number) => `${localDigits(n)} للمراجعة`,
      memorizeNoneDue: 'مفيش مراجعة النهاردة ✓',
      memorizeEmpty: 'ضيف أول آية في حفظ الآيات',
      memorizeTapHint: 'دوس على الآية للتبديل',
      intercessionRemaining: (n: number) => `${localDigits(n)} النهاردة`,
      intercessionDone: 'تم ✓',
      intercessionEmpty: 'أضف صلاة في تشفع عشان تظهر هنا',
      gratitudeWritten: 'اتكتب النهاردة ✓',
      gratitudeToday: 'النهاردة',
      gratitudeEmpty: 'اكتب سطر شكر النهاردة في روعي',
      readingPlanTitle: 'خطة القراية',
      readingPlanToday: (n: number) => `${localDigits(n)} إصحاح النهارده`,
      readingPlanTodayDone: 'خلصت النهارده ✓',
      readingPlanRest: 'مفيش قراية النهارده',
      readingPlanStarts: (date: string) => `بتبدأ ${date}`,
      readingPlanOver: 'الأيام المحددة خلصت',
      readingPlanDone: 'خلصت 🎉',
      readingPlanDoneLine: 'خلصت المحاولة دي كلها. مجد للرب!',
      readingPlanLeft: (line: string) => `فاضل: ${line}`,
      readingPlanEmpty: 'ابدأ خطة قراية في روعي',
    },
    en: {
      leyaanaTitle: 'For Me',
      memorizeTitle: 'Memorize',
      intercessionTitle: 'Intercession',
      gratitudeTitle: 'Gratitude Journal',
      periodLabels: {
        name: "Today's name of God",
        blessing: "Today's blessing",
        daily: 'Verse of the day',
        weekly: 'Verse of the week',
        monthly: 'Verse of the month',
      },
      leyaanaEmpty: 'Open For Me to read your verse',
      leyaanaTapHintShort: 'Tap the verse to switch',
      leyaanaTapHint: 'Tap to switch between verse, name of God and blessing',
      memorizeDue: (n: number) => `${localDigits(n)} to review`,
      memorizeNoneDue: 'No reviews today ✓',
      memorizeEmpty: 'Add your first verse in Memorize',
      memorizeTapHint: 'Tap the verse to switch',
      intercessionRemaining: (n: number) => `${localDigits(n)} today`,
      intercessionDone: 'Done ✓',
      intercessionEmpty: 'Add a prayer in Intercession to see it here',
      gratitudeWritten: 'Written today ✓',
      gratitudeToday: 'Today',
      gratitudeEmpty: "Write today's thank-you line in Ro'i",
      readingPlanTitle: 'Reading Plan',
      readingPlanToday: (n: number) => `${localDigits(n)} ${n === 1 ? 'chapter' : 'chapters'} today`,
      readingPlanTodayDone: 'Done today ✓',
      readingPlanRest: 'No reading today',
      readingPlanStarts: (date: string) => `Starts ${date}`,
      readingPlanOver: 'The planned days are over',
      readingPlanDone: 'Finished 🎉',
      readingPlanDoneLine: "You've finished this whole attempt. Glory to God!",
      readingPlanLeft: (line: string) => `Left: ${line}`,
      readingPlanEmpty: "Start a reading plan in Ro'i",
    },
  });
}

/** Locale for the iOS widget `environment('locale', …)` (the snapshot carries it). */
export function widgetLocale(): string {
  return currentLanguage();
}
