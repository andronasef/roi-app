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

/** Right-to-left languages (layout direction follows the app language). */
export function isRtlLanguage(lang: AppLanguage): boolean {
  return lang === 'ar';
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
