import {
  type AppLanguage,
  DEFAULT_LANGUAGE,
  digitsFor,
  formatDateFor,
  isAppLanguage,
  isRtlLanguage,
  LANGUAGE_META,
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
 *
 * Per-language behaviour (direction, digits, dates, Bible version) comes from
 * `LANGUAGE_META` in `@roi/shared`; never write `lang === 'ar' ? … : …`.
 */
let current: AppLanguage = DEFAULT_LANGUAGE;

export function currentLanguage(): AppLanguage {
  return current;
}

/**
 * Language for an install that never saved one: the first supported language
 * in the phone's language list, else Arabic. Installs that already finished
 * onboarding (they ran before this existed) stay Arabic.
 */
export function firstLaunchLanguage(
  onboarded: boolean,
  deviceLanguageCodes: readonly (string | null | undefined)[],
): AppLanguage {
  if (onboarded) return DEFAULT_LANGUAGE;
  return deviceLanguageCodes.find(isAppLanguage) ?? DEFAULT_LANGUAGE;
}

/** Only for boot.ts and tests. Screens must use `changeAppLanguage`. */
export function setCurrentLanguage(lang: AppLanguage): void {
  current = lang;
}

/** True when the UI is Arabic (only for Arabic-specific text rules, never for layout). */
export function isArabicUi(): boolean {
  return current === 'ar';
}

export function isRtlUi(): boolean {
  return isRtlLanguage(current);
}

/** True when the UI language is written in Latin script (uses the Latin font set). */
export function isLatinUi(): boolean {
  return LANGUAGE_META[current].script === 'latin';
}

/**
 * One dictionary per supported language: Arabic is the source, and every other
 * language in SUPPORTED_LANGUAGES must have the same keys and types. Adding a
 * language code there makes every dictionary that lacks it a compile error, so
 * TypeScript is the checklist.
 */
export type Translations<T> = { ar: T } & {
  [L in Exclude<AppLanguage, 'ar'>]: NoInfer<T>;
};

/**
 * Pick this language's strings from a per-language dictionary.
 *
 *   const S = pick({ ar: { title: 'حفظ الآيات', due: (n: number) => `${n} للمراجعة` },
 *                    en: { title: 'Memorize', due: (n) => `${n} to review` } });
 *
 * Values may be functions for interpolation or gendered text.
 * Resolved when called, so call it at module level (fixed per run) or inside a
 * component; both are fine.
 */
export function pick<T>(dict: Translations<T>): T {
  return (dict as Record<AppLanguage, T>)[current] ?? dict.ar;
}

/** Digits for display in the app language (Arabic-Indic in Arabic). */
export function localDigits(value: string | number): string {
  return digitsFor(current, value);
}

/** Decimal number for display («٣٩٫٦» / "39.6"), one decimal place at most. */
export function localDecimal(x: number): string {
  const s = String(Math.round(x * 10) / 10);
  return localDigits(s).replace('.', LANGUAGE_META[current].decimalSeparator);
}

/** BCP-47 tag for Intl / toLocaleString (dates, numbers). */
export function localeTag(): string {
  return LANGUAGE_META[current].localeTag;
}

/** Choose between male/female wording (English usually passes the same text twice). */
export function byGender(
  gender: 'male' | 'female' | null | undefined,
  male: string,
  female: string,
): string {
  return gender === 'female' ? female : male;
}

/**
 * `<day> <month> <year>` in the app language: «١٢ ديسمبر ٢٠٢٦» / "12 December 2026".
 * Use instead of `formatArabicDate` in UI code. (No Intl: Hermes' month names
 * differ per platform, and Arabic must keep the Egyptian month names.)
 */
export function formatLocalDate(date: Date): string {
  return formatDateFor(current, date);
}

/** Month name in the app language (0 = January). */
export function localMonthName(monthIndex: number): string {
  return LANGUAGE_META[current].months[monthIndex] ?? '';
}
