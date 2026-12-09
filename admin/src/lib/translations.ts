import {
  LANGUAGE_META,
  TRANSLATION_LANGUAGES,
  type AppLanguage,
  type ContentKind,
} from '@roi/shared';

/** A language stored as a translation (every supported language except Arabic). */
export type TranslationLang = (typeof TRANSLATION_LANGUAGES)[number];

export const TRANSLATION_FIELDS = ['title', 'text', 'textFemale', 'ref', 'verseRef'] as const;
export type TranslationField = (typeof TRANSLATION_FIELDS)[number];

/** One language's translation as the admin API returns it (`translations { lang … }`). */
export interface ContentTranslationEntry {
  lang: string;
  title?: string | null;
  text?: string | null;
  textFemale?: string | null;
  ref?: string | null;
  verseRef?: string | null;
}

export type TranslationFields = Partial<Record<TranslationField, string | null>>;

/** GraphQL selection for an item's translations. */
export const TRANSLATIONS_SELECTION = 'translations { lang title text textFemale ref verseRef }';

/** Translatable fields per kind (mirrors the backend; verses have ref + male/female text). */
export const TRANSLATABLE_FIELDS: Record<ContentKind, readonly TranslationField[]> = {
  verse: ['ref', 'text', 'textFemale'],
  name_of_god: ['title', 'text'],
  blessing: ['title', 'text', 'verseRef'],
};

export function findTranslation(
  translations: readonly ContentTranslationEntry[] | undefined,
  lang: string,
): ContentTranslationEntry | undefined {
  return translations?.find((tr) => tr.lang === lang);
}

const filled = (v: string | null | undefined): v is string => typeof v === 'string' && v.trim().length > 0;

/** Fields with Arabic content but no translation in `lang` (same rule as the backend's missing list). */
export function missingTranslationFields(
  kind: ContentKind,
  arabic: TranslationFields,
  translation: ContentTranslationEntry | undefined,
): TranslationField[] {
  const femaleOptional = translation && !LANGUAGE_META[translation.lang as AppLanguage]?.femaleTextRequired;
  return TRANSLATABLE_FIELDS[kind].filter(
    (f) => !(f === 'textFemale' && femaleOptional) && filled(arabic[f]) && !filled(translation?.[f]),
  );
}

/** 'missing' = no translated text at all, 'partial' = some fields missing, 'complete' otherwise. */
export function translationStatus(
  kind: ContentKind,
  arabic: TranslationFields,
  translation: ContentTranslationEntry | undefined,
): 'missing' | 'partial' | 'complete' {
  const missing = missingTranslationFields(kind, arabic, translation);
  if (missing.includes('text')) return 'missing';
  return missing.length > 0 ? 'partial' : 'complete';
}

export const textDirection = (lang: AppLanguage): 'rtl' | 'ltr' => LANGUAGE_META[lang].dir;
