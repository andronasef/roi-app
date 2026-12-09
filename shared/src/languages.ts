import { z } from 'zod';

/**
 * Languages the app, the dashboard and the public content support.
 *
 * Arabic is the base language: every content row has Arabic text in its own
 * columns, and other languages live in the row's `translations` map. To add a
 * language later, add its code here (plus UI strings in the app and dashboard);
 * the backend builds snapshots for every code in this list.
 */
export const SUPPORTED_LANGUAGES = ['ar', 'en'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: AppLanguage = 'ar';
/** Languages stored as translations (every supported language except the Arabic base). */
export const TRANSLATION_LANGUAGES = SUPPORTED_LANGUAGES.filter(
  (l): l is Exclude<AppLanguage, 'ar'> => l !== 'ar',
);

export const appLanguageSchema = z.enum(SUPPORTED_LANGUAGES);

export function isAppLanguage(value: unknown): value is AppLanguage {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
  );
}

/**
 * Everything that differs per language besides translated text, in ONE place.
 * App, dashboard and backend read these instead of `lang === 'ar' ? … : …`, so a
 * new language is one entry here (TypeScript then lists every `pick` dictionary,
 * locale file and dashboard dictionary that still needs its text). See AGENTS.md
 * "Adding a language".
 */
export interface LanguageMeta {
  /** The language's name in itself, so anyone can find theirs in a picker. */
  nativeName: string;
  dir: 'rtl' | 'ltr';
  /** Writing system: picks the app's font set (Arabic fonts vs Latin fonts). */
  script: 'arabic' | 'latin';
  /** BCP-47 tag for Intl / toLocaleString and the iOS widget locale. */
  localeTag: string;
  /** Digit shapes used for display ('arabic-indic' = ٠١٢…). */
  digits: 'arabic-indic' | 'latin';
  /** Decimal separator for display («٣٩٫٦» vs "39.6"). */
  decimalSeparator: string;
  /** Month names, January first (Arabic keeps the Egyptian names). */
  months: readonly string[];
  /**
   * biblesupersearch.com module for verse search and chapter reading
   * (svd = Smith & Van Dyck Arabic, kjv = King James). Pick the version this
   * language's readers expect; see https://api.biblesupersearch.com/api/bibles.
   */
  bibleModule: string;
  /**
   * Whether every personalized verse needs its own female form (`textFemale`). Arabic
   * addresses "you" by gender, so yes. English rarely differs: a missing `textFemale`
   * is not reported as untranslated (the app then shows `text` to everyone); set it
   * only for the verses whose wording changes (he/she, man/woman).
   */
  femaleTextRequired: boolean;
}

export const LANGUAGE_META: Record<AppLanguage, LanguageMeta> = {
  ar: {
    nativeName: 'العربية',
    dir: 'rtl',
    script: 'arabic',
    localeTag: 'ar-EG',
    digits: 'arabic-indic',
    decimalSeparator: '٫',
    months: [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
    ],
    bibleModule: 'svd',
    femaleTextRequired: true,
  },
  en: {
    nativeName: 'English',
    dir: 'ltr',
    script: 'latin',
    localeTag: 'en-US',
    digits: 'latin',
    decimalSeparator: '.',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
    bibleModule: 'kjv',
    femaleTextRequired: false,
  },
};

/** Right-to-left languages (layout direction follows the app language). */
export function isRtlLanguage(lang: AppLanguage): boolean {
  return LANGUAGE_META[lang].dir === 'rtl';
}

/** Digits for display in `lang` (Arabic-Indic or Western). */
export function digitsFor(lang: AppLanguage, value: string | number): string {
  const s = String(value);
  return LANGUAGE_META[lang].digits === 'arabic-indic'
    ? s.replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))
    : s;
}

/** `<day> <month> <year>` in `lang` («١٢ ديسمبر ٢٠٢٦» / "12 December 2026"). */
export function formatDateFor(lang: AppLanguage, date: Date): string {
  const month = LANGUAGE_META[lang].months[date.getMonth()] ?? '';
  return `${digitsFor(lang, date.getDate())} ${month} ${digitsFor(lang, date.getFullYear())}`;
}

/** The next language in SUPPORTED_LANGUAGES order (wraps), for a one-button switcher. */
export function nextLanguage(lang: AppLanguage): AppLanguage {
  const i = SUPPORTED_LANGUAGES.indexOf(lang);
  return SUPPORTED_LANGUAGES[(i + 1) % SUPPORTED_LANGUAGES.length]!;
}

/**
 * One language's version of a content item. Every field is optional: a missing
 * field falls back to the Arabic base (see `localizeContentItem`).
 */
export interface ContentTranslation {
  title?: string | null;
  text?: string | null;
  textFemale?: string | null;
  ref?: string | null;
  verseRef?: string | null;
}

/** Stored map: language code → translation, e.g. `{ "en": { "text": "…" } }`. */
export type ContentTranslations = Partial<
  Record<Exclude<AppLanguage, 'ar'>, ContentTranslation>
>;

const translationFieldSchema = z.string().trim().max(5000).nullable().optional();

/** Read-path shape of one translation (structural only; write-path rules live in the backend). */
export const contentTranslationSchema = z.object({
  title: translationFieldSchema,
  text: translationFieldSchema,
  textFemale: translationFieldSchema,
  ref: translationFieldSchema,
  verseRef: translationFieldSchema,
});

export const contentTranslationsSchema = z
  .record(z.string(), contentTranslationSchema)
  .transform((map) => {
    const out: ContentTranslations = {};
    for (const lang of TRANSLATION_LANGUAGES) {
      if (map[lang]) out[lang] = map[lang];
    }
    return out;
  });

/** Parse a stored `translations_json` column, never throwing (bad JSON → no translations). */
export function parseContentTranslations(
  json: string | null | undefined,
): ContentTranslations {
  if (!json) return {};
  try {
    const parsed = contentTranslationsSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

const present = (v: string | null | undefined): v is string =>
  typeof v === 'string' && v.trim().length > 0;

/**
 * Return `item` in `lang`: translated fields replace the Arabic ones, missing
 * ones fall back to Arabic. `textFemale` never falls back on its own: if the
 * text is translated but its female variant is not, the variant is dropped
 * (null) so a sentence never mixes two languages.
 */
export function localizeContentItem<
  T extends {
    title?: string;
    text: string;
    textFemale?: string | null;
    ref?: string;
    verseRef?: string | null;
  },
>(item: T, translations: ContentTranslations, lang: AppLanguage): T {
  if (lang === 'ar') return item;
  const tr = translations[lang];
  if (!tr) return item;
  const out: T = { ...item };
  if (present(tr.text)) {
    out.text = tr.text;
    if ('textFemale' in item) {
      out.textFemale = present(tr.textFemale) ? tr.textFemale : null;
    }
  }
  if ('title' in item && present(tr.title)) out.title = tr.title;
  if ('ref' in item && present(tr.ref)) out.ref = tr.ref;
  if ('verseRef' in item && present(tr.verseRef)) out.verseRef = tr.verseRef;
  return out;
}
