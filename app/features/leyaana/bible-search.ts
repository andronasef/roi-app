import {
  type AppLanguage,
  digitsFor,
  LANGUAGE_META,
  SUPPORTED_LANGUAGES,
} from '@roi/shared';

import { currentLanguage } from '../../lib/i18n/language';

const API_URL = 'https://api.biblesupersearch.com/api';
const MAX_RESULTS = 20;
const TIMEOUT_MS = 10_000;

/**
 * biblesupersearch module per app language, from `LANGUAGE_META[lang].bibleModule`
 * (svd = Smith & Van Dyck Arabic, kjv = King James).
 */
export type BibleSearchModule = string;

export function bibleModuleFor(lang: AppLanguage = currentLanguage()): BibleSearchModule {
  return LANGUAGE_META[lang].bibleModule;
}

/** The language whose Bible a module is (results come back in that language). */
function languageOfModule(module: BibleSearchModule): AppLanguage {
  return SUPPORTED_LANGUAGES.find((l) => LANGUAGE_META[l].bibleModule === module) ?? 'en';
}

/** «مزمور ٢٣: ١» in RTL languages, "Psalms 23:1" otherwise; digits per language. */
function formatRef(book: string, chapter: number, verse: number, module: BibleSearchModule): string {
  const lang = languageOfModule(module);
  const c = digitsFor(lang, chapter);
  const v = digitsFor(lang, verse);
  return LANGUAGE_META[lang].dir === 'rtl' ? `${book} ${c}: ${v}` : `${book} ${c}:${v}`;
}

export interface BibleSearchResult {
  /** e.g. «مزمور ٢٣: ١» / "Psalms 23:1" */
  ref: string;
  text: string;
}

interface RawVerse {
  chapter: number;
  verse: number;
  text: string;
}

/** Every verse of a biblesupersearch `passage` response, in order, tags stripped. */
function flattenPassage(
  json: unknown,
  module: BibleSearchModule,
): { book: string; chapter: number; verse: number; text: string }[] {
  const results = (json as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: { book: string; chapter: number; verse: number; text: string }[] = [];
  for (const r of results) {
    const book = String(r?.book_name ?? '').trim();
    const chapters = r?.verses?.[module] as
      | Record<string, Record<string, RawVerse>>
      | undefined;
    if (!book || !chapters) continue;
    for (const chapter of Object.values(chapters)) {
      for (const v of Object.values(chapter)) {
        const text = String(v?.text ?? '').replace(/<[^>]*>/g, '').trim();
        if (!text) continue;
        out.push({ book, chapter: Number(v.chapter), verse: Number(v.verse), text });
      }
    }
  }
  return out;
}

/** Flatten the biblesupersearch `passage` response into plain ref/text pairs. */
export function parseBibleSearch(
  json: unknown,
  module: BibleSearchModule = bibleModuleFor(),
): BibleSearchResult[] {
  return flattenPassage(json, module)
    .slice(0, MAX_RESULTS)
    .map((v) => ({ ref: formatRef(v.book, v.chapter, v.verse, module), text: v.text }));
}

export interface ChapterVerse {
  verse: number;
  text: string;
}

/** Verses of one chapter from a `passage` response (no result cap). */
export function parseBibleChapter(
  json: unknown,
  module: BibleSearchModule = bibleModuleFor(),
): ChapterVerse[] {
  return flattenPassage(json, module).map(({ verse, text }) => ({ verse, text }));
}

/**
 * One whole chapter for خطة القراية's reader. User-initiated only; sends nothing but
 * the reference (English book name + chapter, e.g. "John 3") to the same third party
 * as the verse search. No identifiers.
 */
export async function fetchBibleChapter(
  englishBook: string,
  chapter: number,
  fetchImpl: typeof fetch = fetch,
  module: BibleSearchModule = bibleModuleFor(),
): Promise<ChapterVerse[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const reference = encodeURIComponent(`${englishBook} ${chapter}`);
    const url = `${API_URL}?bible=${module}&reference=${reference}&data_format=passage`;
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`bible chapter failed: ${res.status}`);
    const verses = parseBibleChapter(await res.json(), module);
    if (verses.length === 0) throw new Error('bible chapter empty');
    return verses;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * User-initiated only. Sends nothing but the typed query to a third party
 * (see privacy policy); no identifiers.
 */
export async function searchBible(
  query: string,
  fetchImpl: typeof fetch = fetch,
  module: BibleSearchModule = bibleModuleFor(),
): Promise<BibleSearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const url = `${API_URL}?bible=${module}&search=${encodeURIComponent(query)}&data_format=passage`;
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`bible search failed: ${res.status}`);
    return parseBibleSearch(await res.json(), module);
  } finally {
    clearTimeout(timer);
  }
}
