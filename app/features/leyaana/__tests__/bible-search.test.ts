import { describe, expect, it } from 'vitest';

import { setCurrentLanguage } from '../../../lib/i18n/language';
import {
  bibleModuleFor,
  fetchBibleChapter,
  parseBibleChapter,
  parseBibleSearch,
  searchBible,
} from '../bible-search';

describe('parseBibleSearch', () => {
  it('flattens verses, trims the book name, strips HTML and uses Arabic digits', () => {
    const json = {
      results: [
        {
          book_name: 'مزمور ',
          verses: { svd: { '23': { '1': { chapter: 23, verse: 1, text: 'الرب <i>راعي</i>' } } } },
        },
        { book_name: 'x', verses: {} },
      ],
    };
    expect(parseBibleSearch(json)).toEqual([{ ref: 'مزمور ٢٣: ١', text: 'الرب راعي' }]);
  });

  it('uses the KJV module and Western digits for English', () => {
    const json = {
      results: [
        {
          book_name: 'Psalms',
          verses: { kjv: { '23': { '1': { chapter: 23, verse: 1, text: 'The LORD is my shepherd' } } } },
        },
      ],
    };
    expect(parseBibleSearch(json, 'kjv')).toEqual([
      { ref: 'Psalms 23:1', text: 'The LORD is my shepherd' },
    ]);
    expect(bibleModuleFor('en')).toBe('kjv');
    expect(bibleModuleFor('ar')).toBe('svd');
  });

  it('requests the module for the app language', async () => {
    const urls: string[] = [];
    const fakeFetch = (async (url: string) => {
      urls.push(url);
      return { ok: true, json: async () => ({ results: [] }) };
    }) as unknown as typeof fetch;
    await searchBible('love', fakeFetch);
    setCurrentLanguage('en');
    try {
      await searchBible('love', fakeFetch);
    } finally {
      setCurrentLanguage('ar');
    }
    expect(urls[0]).toContain('bible=svd&');
    expect(urls[1]).toContain('bible=kjv&');
  });

  it('returns [] for malformed input', () => {
    expect(parseBibleSearch(null)).toEqual([]);
    expect(parseBibleSearch({})).toEqual([]);
  });
});

describe('fetchBibleChapter (reading plan reader)', () => {
  const chapter = (n: number) => ({
    results: [
      {
        book_name: 'يونان',
        verses: {
          svd: {
            '2': Object.fromEntries(
              Array.from({ length: n }, (_, i) => [
                String(i + 1),
                { chapter: 2, verse: i + 1, text: `آية <b>${i + 1}</b>` },
              ]),
            ),
          },
        },
      },
    ],
  });

  it('returns every verse of the chapter (no 20-result cap)', () => {
    const verses = parseBibleChapter(chapter(30), 'svd');
    expect(verses).toHaveLength(30);
    expect(verses[0]).toEqual({ verse: 1, text: 'آية 1' });
  });

  it('sends only the English reference and the module for the language', async () => {
    const urls: string[] = [];
    const fakeFetch = (async (url: string) => {
      urls.push(url);
      return { ok: true, json: async () => chapter(10) };
    }) as unknown as typeof fetch;
    const verses = await fetchBibleChapter('Jonah', 2, fakeFetch, 'svd');
    expect(verses).toHaveLength(10);
    expect(urls[0]).toBe(
      'https://api.biblesupersearch.com/api?bible=svd&reference=Jonah%202&data_format=passage',
    );
  });

  it('fails on HTTP errors and empty results so the reader can offer a retry', async () => {
    const bad = (async () => ({ ok: false, status: 500 })) as unknown as typeof fetch;
    await expect(fetchBibleChapter('Jonah', 2, bad, 'kjv')).rejects.toThrow();
    const empty = (async () => ({ ok: true, json: async () => ({ results: [] }) })) as unknown as typeof fetch;
    await expect(fetchBibleChapter('Jonah', 2, empty, 'kjv')).rejects.toThrow();
  });
});
