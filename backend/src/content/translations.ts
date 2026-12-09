import { BadRequestException } from '@nestjs/common';
import {
  type AppLanguage,
  type ContentKind,
  type ContentTranslation,
  type ContentTranslations,
  DEFAULT_LANGUAGE,
  isAppLanguage,
  LANGUAGE_META,
  personalizedTextSchema,
  TRANSLATION_LANGUAGES,
} from '@roi/shared';
import { z } from 'zod';

/** A language stored in `translations_json` (every supported language except the Arabic base). */
export type TranslationLanguage = Exclude<AppLanguage, 'ar'>;

export const TRANSLATION_FIELDS = ['title', 'text', 'textFemale', 'ref', 'verseRef'] as const;
export type TranslationField = (typeof TRANSLATION_FIELDS)[number];

/** Which translatable fields each content kind actually has. */
export const TRANSLATABLE_FIELDS_BY_KIND: Record<ContentKind, readonly TranslationField[]> = {
  verse: ['ref', 'text', 'textFemale'],
  name_of_god: ['title', 'text'],
  blessing: ['title', 'text', 'verseRef'],
};

/**
 * Map a client-supplied language (`en`, `EN`, `en-US`, `en_GB`, …) to a supported
 * language; anything unknown or absent is Arabic so old clients keep today's behavior.
 */
export function resolveRequestLanguage(raw: unknown): AppLanguage {
  if (typeof raw !== 'string') {
    return DEFAULT_LANGUAGE;
  }
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return isAppLanguage(base) ? base : DEFAULT_LANGUAGE;
}

/** Validate a translation target language: must be supported and not the Arabic base. */
export function parseTranslationLanguage(raw: unknown): TranslationLanguage {
  if (raw === DEFAULT_LANGUAGE) {
    throw new BadRequestException(
      'TRANSLATION_LANGUAGE_IS_BASE: Arabic is edited through the item fields, not translations',
    );
  }
  if (
    typeof raw !== 'string' ||
    !(TRANSLATION_LANGUAGES as readonly string[]).includes(raw)
  ) {
    throw new BadRequestException(
      `UNSUPPORTED_LANGUAGE: expected one of ${TRANSLATION_LANGUAGES.join(', ')}`,
    );
  }
  return raw as TranslationLanguage;
}

/** Raw translation fields as they arrive from GraphQL (absent = keep, null/'' = clear when merging). */
export type TranslationFieldsInput = Partial<Record<TranslationField, string | null | undefined>>;

/** Same write rules as Arabic content: only `{الاسم}` inside braces, no links/images/HTML, 5000 chars. */
const textSchema = personalizedTextSchema.shape.text;
const textFemaleSchema = personalizedTextSchema.shape.textFemale;
/** Same rule as the Arabic title/ref/verseRef columns. */
const shortFieldSchema = z.string().trim().min(1).max(200);

function blankToNull(value: string | null | undefined): string | null | undefined {
  if (value === undefined || value === null) {
    return value;
  }
  return value.trim().length === 0 ? null : value;
}

function fail(location: string, field: string, message: string): never {
  throw new BadRequestException(`${location}${field}: ${message}`);
}

/**
 * Validate and normalize translation fields for `kind`. Whitespace-only values become `null`;
 * absent keys stay absent so callers can merge. Fields the kind does not have are rejected.
 */
export function validateTranslationFields(
  kind: ContentKind,
  input: TranslationFieldsInput,
  location = '',
): TranslationFieldsInput {
  const allowed = TRANSLATABLE_FIELDS_BY_KIND[kind];
  const out: TranslationFieldsInput = {};

  for (const field of TRANSLATION_FIELDS) {
    if (!(field in input)) {
      continue;
    }
    const value = blankToNull(input[field]);
    if (value === undefined) {
      continue;
    }
    if (value !== null && !allowed.includes(field)) {
      fail(location, field, `not a field of ${kind} (allowed: ${allowed.join(', ')})`);
    }
    if (value === null) {
      if (allowed.includes(field)) {
        out[field] = null;
      }
      continue;
    }

    const schema =
      field === 'text' ? textSchema : field === 'textFemale' ? textFemaleSchema : shortFieldSchema;
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      fail(location, field, parsed.error.issues[0]?.message ?? 'invalid value');
    }
    out[field] = typeof parsed.data === 'string' ? parsed.data : value;
  }

  return out;
}

/** Drop null/empty fields; return `null` when nothing is left (the translation is cleared). */
export function compactTranslation(
  kind: ContentKind,
  fields: TranslationFieldsInput,
): ContentTranslation | null {
  const out: ContentTranslation = {};
  for (const field of TRANSLATABLE_FIELDS_BY_KIND[kind]) {
    const value = fields[field];
    if (typeof value === 'string' && value.trim().length > 0) {
      out[field] = value;
    }
  }
  if (out.textFemale && !out.text) {
    throw new BadRequestException('textFemale: requires text in the same language');
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Return a new map with `lang` replaced (or removed when `translation` is null). */
export function withTranslation(
  map: ContentTranslations,
  lang: TranslationLanguage,
  translation: ContentTranslation | null,
): ContentTranslations {
  const next: ContentTranslations = { ...map };
  if (translation) {
    next[lang] = translation;
  } else {
    delete next[lang];
  }
  return next;
}

/** Serialize for the `translations_json` column (`null` when there are no translations). */
export function serializeTranslations(map: ContentTranslations): string | null {
  const entries = TRANSLATION_LANGUAGES.filter((lang) => map[lang]).map(
    (lang) => [lang, map[lang]] as const,
  );
  return entries.length > 0 ? JSON.stringify(Object.fromEntries(entries)) : null;
}

export function sameTranslation(
  a: ContentTranslation | null | undefined,
  b: ContentTranslation | null | undefined,
): boolean {
  return TRANSLATION_FIELDS.every((field) => (a?.[field] ?? null) === (b?.[field] ?? null));
}

/** The Arabic base fields of an item, used to decide which translated fields are missing. */
export interface ArabicSourceFields {
  readonly title?: string | null;
  readonly text: string;
  readonly textFemale?: string | null;
  readonly ref?: string | null;
  readonly verseRef?: string | null;
}

/**
 * Fields that have Arabic content but no translation in `lang`. An item is "missing" for a
 * language when this list is non-empty (`text` missing means it is not translated at all).
 * `textFemale` is optional in languages without `femaleTextRequired` (see `LANGUAGE_META`).
 */
export function missingTranslationFields(
  kind: ContentKind,
  source: ArabicSourceFields,
  translation: ContentTranslation | null | undefined,
  lang: TranslationLanguage,
): TranslationField[] {
  return TRANSLATABLE_FIELDS_BY_KIND[kind].filter((field) => {
    if (field === 'textFemale' && !LANGUAGE_META[lang].femaleTextRequired) {
      return false;
    }
    const arabic = source[field];
    if (typeof arabic !== 'string' || arabic.trim().length === 0) {
      return false;
    }
    const translated = translation?.[field];
    return typeof translated !== 'string' || translated.trim().length === 0;
  });
}
