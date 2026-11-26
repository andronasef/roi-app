import { toArabicDigits } from '@roi/shared';

const API_URL = 'https://api.biblesupersearch.com/api';
const MODULE = 'svd';
const MAX_RESULTS = 20;
const TIMEOUT_MS = 10_000;

export interface BibleSearchResult {
  /** e.g. «مزمور ٢٣: ١» */
  ref: string;
  text: string;
}

interface RawVerse {
  chapter: number;
  verse: number;
  text: string;
}

/** Flatten the biblesupersearch `passage` response into plain ref/text pairs. */
export function parseBibleSearch(json: unknown): BibleSearchResult[] {
  const results = (json as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: BibleSearchResult[] = [];
  for (const r of results) {
    const book = String(r?.book_name ?? '').trim();
    const chapters = r?.verses?.[MODULE] as
      | Record<string, Record<string, RawVerse>>
      | undefined;
    if (!book || !chapters) continue;
    for (const chapter of Object.values(chapters)) {
      for (const v of Object.values(chapter)) {
        const text = String(v?.text ?? '').replace(/<[^>]*>/g, '').trim();
        if (!text) continue;
        out.push({
          ref: `${book} ${toArabicDigits(v.chapter)}: ${toArabicDigits(v.verse)}`,
          text,
        });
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
): Promise<BibleSearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const url = `${API_URL}?bible=${MODULE}&search=${encodeURIComponent(query)}&data_format=passage`;
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`bible search failed: ${res.status}`);
    return parseBibleSearch(await res.json());
  } finally {
    clearTimeout(timer);
  }
}
