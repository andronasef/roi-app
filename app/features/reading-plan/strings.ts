import { currentLanguage, formatLocalDate, localDigits, pick } from '../../lib/i18n/language';
import { BOOKS } from './books';

/**
 * خطة القراية strings in the app language (see lib/i18n/language.ts).
 *
 * `readingStrings()` resolves when called (the widget snapshot and tests switch
 * the language between builds); screens use the module-level `S`. Pure module
 * (no react-native) so unit tests and the Android widget task can import it.
 *
 * Tone: no guilt. "Behind" is plain information («من الأيام اللي فاتت»), never
 * «متأخر», and a stopped attempt is «اتوقفت», not «فشلت».
 */
export function readingStrings() {
  return pick({
    ar: {
      title: 'خطة القراية',
      subtitle: 'قراية الكتاب المقدس يوم بيوم',
      lede: 'حط لنفسك خطة، وكل يوم هتلاقي قرايتك جاهزة.',
      settingsA11y: 'إعدادات خطة القراية',
      tabToday: 'النهارده',
      tabPlans: 'المحاولات',
      newPlan: 'محاولة جديدة',
      editPlan: 'تعديل المحاولة',
      restartPlan: 'ابدأها من جديد',
      formIntro: 'اختار هتقرا إيه، وفي قد إيه.',
      whatToRead: 'هتقرا إيه؟',
      scopeAll: 'الكتاب كله',
      scopeOt: 'العهد القديم',
      scopeNt: 'العهد الجديد',
      scopeNone: 'امسح الاختيار',
      howManyDays: 'في كام يوم؟',
      dayPresetWeek: 'أسبوع',
      dayPresetMonth: 'شهر',
      dayPreset3Months: '٣ شهور',
      dayPresetYear: 'سنة',
      daysInputA11y: 'عدد الأيام',
      startWhen: 'هتبدأ إمتى؟',
      startDateA11y: 'تاريخ البداية',
      pickStartTitle: 'تاريخ البداية',
      startButton: 'ابدأ',
      saveButton: 'احفظ',
      cancel: 'إلغاء',
      errNoBooks: 'اختار سفر واحد على الأقل.',
      errDays: 'المدة لازم تبقى بين يوم و٣٦٥٠ يوم.',
      bookSelectedA11y: (book: string, on: boolean) => `${book}${on ? '، متختار' : ''}`,
      chapters: (n: number) => `${localDigits(n)} إصحاح`,
      days: (d: number) =>
        d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? `${localDigits(d)} أيام` : `${localDigits(d)} يوم`,
      /** Duration inside a plan title: presets read as words. */
      duration: (d: number) =>
        d === 7
          ? 'أسبوع'
          : d === 30
            ? 'شهر'
            : d === 90
              ? '٣ شهور'
              : d === 365
                ? 'سنة'
                : d === 1
                  ? 'يوم'
                  : d === 2
                    ? 'يومين'
                    : d <= 10
                      ? `${localDigits(d)} أيام`
                      : `${localDigits(d)} يوم`,
      scopeWhole: 'الكتاب المقدس كله',
      scopeBooks: (n: number) => `${localDigits(n)} سفر`,
      listJoin: ' و',
      listSep: '، ',
      planTitle: (scope: string, duration: string) => `${scope} في ${duration}`,
      summary: (ch: string, perDay: string | null, last: string | null) =>
        [ch, perDay ? `حوالي ${perDay} إصحاح في اليوم` : null, last ? `آخر يوم ${last}` : null]
          .filter(Boolean)
          .join(' · '),
      dayOf: (i: number, n: number) => `اليوم ${localDigits(i)} من ${localDigits(n)}`,
      startsOn: (date: string) => `بتبدأ ${date}`,
      periodOver: 'الأيام المحددة خلصت',
      dateRange: (a: string, b: string) => `${a} – ${b}`,
      progress: (read: number, total: number) =>
        `${localDigits(read)} من ${localDigits(total)} إصحاح`,
      statusDone: 'خلصت ✓',
      statusBehind: (n: number) => `فاضل ${localDigits(n)} إصحاح من الأيام اللي فاتت`,
      statusAhead: (n: number) => `سابق بـ ${localDigits(n)} إصحاح`,
      statusOnTrack: 'ماشي في معادك',
      todaySection: 'قراية النهارده',
      firstDaySection: 'أول يوم',
      missedSection: 'من الأيام اللي فاتت',
      tomorrowSection: 'بكره',
      noReadingToday: 'مفيش قراية مخصوصة النهارده.',
      noReadingTodayMissed: 'مفيش قراية مخصوصة النهارده. تقدر تكمّل اللي من الأيام اللي فاتت لو حابب.',
      todayDone: 'خلصت قراية النهارده ✓',
      planDone: 'خلصت المحاولة دي كلها. مجد للرب! 🎉',
      markAll: 'علّم الكل',
      unmarkAll: 'شيل العلامات',
      singleChapter: (c: number) => `إصحاح ${localDigits(c)}`,
      chapterRange: (a: number, b: number) => `${localDigits(a)}–${localDigits(b)}`,
      chapterA11y: (book: string, c: number, read: boolean) =>
        `${book} ${localDigits(c)}${read ? '، اتقرا' : ''}`,
      readChapterA11y: (label: string) => `اقرا ${label}`,
      tags: { active: 'شغالة', done: 'خلصت', failed: 'اتوقفت', soon: 'لسه هتبدأ' },
      allAttempts: 'كل المحاولات',
      planOptions: 'خيارات المحاولة',
      switchPlanA11y: (title: string) => `اعرض ${title}`,
      menuSchedule: 'الخطة كلها يوم بيوم',
      menuEdit: 'عدّل المواعيد أو الأسفار',
      menuStop: 'وقّف المحاولة دي',
      menuResume: 'رجّعها شغالة',
      menuAgain: 'ابدأها من جديد',
      menuDelete: 'امسحها',
      stoppedNote: 'المحاولة دي واقفة. تقدر ترجّعها من نفس القائمة وقت ما تحب.',
      deleteTitle: 'تمسح المحاولة دي؟',
      deleteBody: 'المحاولة وكل علامات القراية اللي فيها هيتمسحوا.',
      deleteConfirm: 'امسحها',
      keepPlan: 'ارجع عن الحذف',
      noActiveHeading: 'مفيش محاولة شغالة',
      noActiveBody: 'كل المحاولات اللي فاتت خلصت أو اتوقفت. ابدأ واحدة جديدة وقت ما تحب.',
      scheduleTitle: 'الخطة كلها',
      scheduleHint: 'اضغط على أي إصحاح تعلّم عليه',
      dayLabel: (i: number) => `اليوم ${localDigits(i)}`,
      todayTag: 'النهارده',
      restDay: 'راحة',
      readerLoading: 'بنجيب الإصحاح...',
      readerError: 'تعذر تحميل الإصحاح دلوقتي — تأكد من الاتصال وحاول تاني',
      readerRetry: 'حاول تاني',
      readerMark: 'علّم إنه اتقرا',
      readerMarked: 'اتقرا ✓',
      readerSource: 'ترجمة فان دايك · من الإنترنت',
      readerNext: (label: string) => `اللي بعده: ${label}`,
      // Home tile
      homeToday: (line: string) => `النهارده: ${line}`,
      homeTodayDone: 'خلصت قراية النهارده ✓',
      homeNoReading: 'مفيش قراية مخصوصة النهارده',
      homeStarts: (date: string) => `بتبدأ ${date}`,
      homeOver: (n: number) => `فاضل ${localDigits(n)} إصحاح`,
      homeDone: 'خلصت المحاولة 🎉',
      // Settings
      settingsTitle: 'إعدادات خطة القراية',
      reminder: 'تذكير القراية اليومي',
      reminderTime: 'ميعاد القراية',
    },
    en: {
      title: 'Reading Plan',
      subtitle: 'Read the Bible, day by day',
      lede: 'Set yourself a plan, and every day your reading is ready.',
      settingsA11y: 'Reading Plan settings',
      tabToday: 'Today',
      tabPlans: 'Attempts',
      newPlan: 'New attempt',
      editPlan: 'Edit attempt',
      restartPlan: 'Start it again',
      formIntro: 'Choose what to read, and over how many days.',
      whatToRead: 'What will you read?',
      scopeAll: 'Whole Bible',
      scopeOt: 'Old Testament',
      scopeNt: 'New Testament',
      scopeNone: 'Clear',
      howManyDays: 'In how many days?',
      dayPresetWeek: 'A week',
      dayPresetMonth: 'A month',
      dayPreset3Months: '3 months',
      dayPresetYear: 'A year',
      daysInputA11y: 'Number of days',
      startWhen: 'When will you start?',
      startDateA11y: 'Start date',
      pickStartTitle: 'Start date',
      startButton: 'Start',
      saveButton: 'Save',
      cancel: 'Cancel',
      errNoBooks: 'Pick at least one book.',
      errDays: 'The length must be between 1 and 3650 days.',
      bookSelectedA11y: (book, on) => `${book}${on ? ', selected' : ''}`,
      chapters: (n) => `${n} ${n === 1 ? 'chapter' : 'chapters'}`,
      days: (d) => `${d} ${d === 1 ? 'day' : 'days'}`,
      duration: (d) =>
        d === 7
          ? 'a week'
          : d === 30
            ? 'a month'
            : d === 90
              ? '3 months'
              : d === 365
                ? 'a year'
                : `${d} ${d === 1 ? 'day' : 'days'}`,
      scopeWhole: 'The whole Bible',
      scopeBooks: (n) => `${n} books`,
      listJoin: ' & ',
      listSep: ', ',
      planTitle: (scope, duration) => `${scope} in ${duration}`,
      summary: (ch, perDay, last) =>
        [ch, perDay ? `about ${perDay} a day` : null, last ? `last day ${last}` : null]
          .filter(Boolean)
          .join(' · '),
      dayOf: (i, n) => `Day ${i} of ${n}`,
      startsOn: (date) => `Starts ${date}`,
      periodOver: 'The planned days are over',
      dateRange: (a, b) => `${a} – ${b}`,
      progress: (read, total) => `${read} of ${total} chapters`,
      statusDone: 'Done ✓',
      statusBehind: (n) => `${n} ${n === 1 ? 'chapter' : 'chapters'} from earlier days`,
      statusAhead: (n) => `${n} ${n === 1 ? 'chapter' : 'chapters'} ahead`,
      statusOnTrack: 'On track',
      todaySection: "Today's reading",
      firstDaySection: 'First day',
      missedSection: 'From earlier days',
      tomorrowSection: 'Tomorrow',
      noReadingToday: 'No reading set for today.',
      noReadingTodayMissed: 'No reading set for today. You can read from earlier days if you like.',
      todayDone: "Today's reading is done ✓",
      planDone: "You've finished this whole attempt. Glory to God! 🎉",
      markAll: 'Mark all',
      unmarkAll: 'Clear marks',
      singleChapter: (c) => `Chapter ${c}`,
      chapterRange: (a, b) => `${a}–${b}`,
      chapterA11y: (book, c, read) => `${book} ${c}${read ? ', read' : ''}`,
      readChapterA11y: (label) => `Read ${label}`,
      tags: { active: 'Active', done: 'Done', failed: 'Stopped', soon: 'Not started' },
      allAttempts: 'All attempts',
      planOptions: 'Attempt options',
      switchPlanA11y: (title) => `Show ${title}`,
      menuSchedule: 'The full plan, day by day',
      menuEdit: 'Edit dates or books',
      menuStop: 'Stop this attempt',
      menuResume: 'Make it active again',
      menuAgain: 'Start it again',
      menuDelete: 'Delete it',
      stoppedNote: 'This attempt is stopped. You can make it active again from the same menu any time.',
      deleteTitle: 'Delete this attempt?',
      deleteBody: 'The attempt and all its reading marks will be deleted.',
      deleteConfirm: 'Delete it',
      keepPlan: "Don't delete",
      noActiveHeading: 'No active attempt',
      noActiveBody: 'Your earlier attempts are done or stopped. Start a new one whenever you like.',
      scheduleTitle: 'The full plan',
      scheduleHint: 'Tap any chapter to mark it',
      dayLabel: (i) => `Day ${i}`,
      todayTag: 'Today',
      restDay: 'Rest',
      readerLoading: 'Getting the chapter...',
      readerError: "Couldn't load the chapter right now — check your connection and try again",
      readerRetry: 'Try again',
      readerMark: 'Mark as read',
      readerMarked: 'Read ✓',
      readerSource: 'King James Version · from the internet',
      readerNext: (label) => `Next: ${label}`,
      homeToday: (line) => `Today: ${line}`,
      homeTodayDone: "Today's reading is done ✓",
      homeNoReading: 'No reading set for today',
      homeStarts: (date) => `Starts ${date}`,
      homeOver: (n) => `${n} ${n === 1 ? 'chapter' : 'chapters'} left`,
      homeDone: 'Attempt finished 🎉',
      settingsTitle: 'Reading Plan settings',
      reminder: 'Daily reading reminder',
      reminderTime: 'Reading time',
    },
  });
}

export type ReadingStrings = ReturnType<typeof readingStrings>;

/** Screen strings for this JS run (the language is fixed per run; see language.ts). */
export const S = readingStrings();

/** Book name in the app language (Van Dyck Arabic / KJV English). */
export function bookName(b: number): string {
  const book = BOOKS[b];
  if (!book) return '';
  return currentLanguage() === 'ar' ? book.ar : book.en;
}

/** «١٢ ديسمبر ٢٠٢٦» / "12 December 2026" for a 'YYYY-MM-DD' key. */
export function formatKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return formatLocalDate(new Date(y!, (m ?? 1) - 1, d ?? 1));
}

/** Decimal number for display («٣٩٫٦» / "39.6"). */
export function localDecimal(x: number): string {
  const s = String(Math.round(x * 10) / 10);
  return currentLanguage() === 'ar' ? localDigits(s).replace('.', '٫') : s;
}
