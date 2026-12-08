import {
  type AppLanguage,
  DEFAULT_LANGUAGE,
  formatArabicDate,
  isRtlLanguage,
  toArabicDigits,
} from '@roi/shared';

/**
 * The app's UI language for this JS run.
 *
 * It is fixed for the life of the JS bundle: `lib/i18n/boot.ts` (the first
 * import in `index.ts`) sets it from storage before any screen module loads,
 * and changing the language restarts the app (`changeAppLanguage`), because
 * the layout direction (RTL/LTR) can only change on a restart anyway. That is
 * why strings can be plain module-level values: no hooks, no re-render on
 * language change.
 *
 * Pure module (no react-native / MMKV import) so unit tests can import any
 * strings file; in tests the language stays Arabic unless a test calls
 * `setCurrentLanguage`.
 */
let current: AppLanguage = DEFAULT_LANGUAGE;

export function currentLanguage(): AppLanguage {
  return current;
}

/** Only for boot.ts and tests. Screens must use `changeAppLanguage`. */
export function setCurrentLanguage(lang: AppLanguage): void {
  current = lang;
}

export function isArabicUi(): boolean {
  return current === 'ar';
}

export function isRtlUi(): boolean {
  return isRtlLanguage(current);
}

/**
 * Pick this language's strings from a per-language dictionary.
 *
 *   const S = pick({ ar: { title: 'حفظ الآيات', due: (n: number) => `${n} للمراجعة` },
 *                    en: { title: 'Memorize', due: (n) => `${n} to review` } });
 *
 * `en` must have exactly the keys/types of `ar` (TypeScript checks it).
 * Values may be functions for interpolation or gendered text.
 * Resolved when called, so call it at module level (fixed per run) or inside a
 * component; both are fine.
 */
export function pick<T>(dict: { ar: T; en: NoInfer<T> }): T {
  return dict[current] ?? dict.ar;
}

/** Digits for display: Arabic-Indic in Arabic, Western in other languages. */
export function localDigits(value: string | number): string {
  return current === 'ar' ? toArabicDigits(value) : String(value);
}

/** BCP-47 tag for Intl / toLocaleString (dates, numbers). */
export function localeTag(): string {
  return current === 'ar' ? 'ar-EG' : 'en-US';
}

/** Choose between male/female wording (English usually passes the same text twice). */
export function byGender(
  gender: 'male' | 'female' | null | undefined,
  male: string,
  female: string,
): string {
  return gender === 'female' ? female : male;
}

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/**
 * `<day> <month> <year>` in the app language: «١٢ ديسمبر ٢٠٢٦» / "12 December 2026".
 * Use instead of `formatArabicDate` in UI code. (No Intl: Hermes' month names
 * differ per platform, and Arabic must keep the Egyptian month names.)
 */
export function formatLocalDate(date: Date): string {
  if (current === 'ar') return formatArabicDate(date);
  return `${date.getDate()} ${EN_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Month name in the app language (0 = January). */
export function localMonthName(monthIndex: number): string {
  if (current === 'ar') return formatArabicDate(new Date(2000, monthIndex, 1)).split(' ')[1] ?? '';
  return EN_MONTHS[monthIndex] ?? '';
}
