import { toArabicDigits, type AppLanguage } from '@roi/shared';

import { currentLanguage } from '../../lib/i18n/language';

const API_URL = 'https://api.biblesupersearch.com/api';
const MAX_RESULTS = 20;
const TIMEOUT_MS = 10_000;

/**
 * biblesupersearch module per app language: Arabic Van Dyck (Smith & Van Dyck,
 * «svd») in Arabic, King James Version in English.
 */
export type BibleSearchModule = 'svd' | 'kjv';

export function bibleModuleFor(lang: AppLanguage = currentLanguage()): BibleSearchModule {
  return lang === 'ar' ? 'svd' : 'kjv';
}

/** «مزمور ٢٣: ١» (Arabic-Indic digits) for svd, "Psalms 23:1" for other modules. */
function formatRef(book: string, chapter: number, verse: number, module: BibleSearchModule): string {
  return module === 'svd'
    ? `${book} ${toArabicDigits(chapter)}: ${toArabicDigits(verse)}`
    : `${book} ${chapter}:${verse}`;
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

/** Flatten the biblesupersearch `passage` response into plain ref/text pairs. */
export function parseBibleSearch(
  json: unknown,
  module: BibleSearchModule = bibleModuleFor(),
): BibleSearchResult[] {
  const results = (json as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: BibleSearchResult[] = [];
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
        out.push({ ref: formatRef(book, v.chapter, v.verse, module), text });
      }
    }
  }
  return out.slice(0, MAX_RESULTS);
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
